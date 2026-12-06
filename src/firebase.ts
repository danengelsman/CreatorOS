import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  verifyPasswordResetCode,
  confirmPasswordReset,
  signOut,
  onAuthStateChanged,
  updateProfile,
  connectAuthEmulator,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  serverTimestamp,
  getDocFromServer,
  connectFirestoreEmulator,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

// Ensure the authDomain matches the active runtime host:
// In Vercel deployments, use the configured Vercel domain with its /__/auth rewrites.
// In dev preview/localhost, use the official Firebase domain to prevent iframe cross-origin locks.
const resolvedAuthDomain =
  typeof window !== 'undefined' &&
  (window.location.hostname.includes('vercel.app') ||
    window.location.hostname === firebaseConfig.authDomain)
    ? firebaseConfig.authDomain || `${firebaseConfig.projectId}.firebaseapp.com`
    : `${firebaseConfig.projectId}.firebaseapp.com`;

// F4.5: Firebase Emulator Suite detection. vite.config.ts inlines the two
// emulator host env vars at dev/build time (see its `define` block), so this
// check is static in the browser bundle and needs no runtime `process` object.
// When the vars are unset — local dev without emulators and every production
// deployment — both are '' and the app talks to real Firebase exactly as before.
const authEmulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const firestoreEmulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
const isEmulatorMode = Boolean(authEmulatorHost || firestoreEmulatorHost);
// `demo-` prefix projects only ever exist inside the emulator suite.
const EMULATOR_PROJECT_ID = 'demo-creatoros';

const app = initializeApp({
  ...firebaseConfig,
  authDomain: resolvedAuthDomain,
  ...(isEmulatorMode ? { projectId: EMULATOR_PROJECT_ID } : {}),
});
export const auth = getAuth(app);
export const db = isEmulatorMode
  ? getFirestore(app) // the emulator only serves the (default) database
  : getFirestore(app, firebaseConfig.firestoreDatabaseId);
// Video Studio Stage 3: scene clips are uploaded to the project's configured
// storage bucket (firebase-applet-config.json `storageBucket`). Access is
// governed by storage.rules — owners only, under videos/{uid}/...
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

if (authEmulatorHost) {
  connectAuthEmulator(auth, `http://${authEmulatorHost}`, { disableWarnings: true });
}
if (firestoreEmulatorHost) {
  const [fsHost, fsPort] = firestoreEmulatorHost.split(':');
  connectFirestoreEmulator(db, fsHost, Number(fsPort) || 8080);
}

/**
 * Google sign-in (all platforms, including mobile):
 * - Popup-first everywhere. The authDomain is this app's own domain
 *   (creator-os-delta-lilac.vercel.app, with /__/auth/* proxied to the Firebase
 *   handler), so the popup is same-domain and its postMessage result survives
 *   iOS Safari's ITP — the old INVALID_IDP_RESPONSE concern predates that setup.
 * - The full-page redirect flow is kept as the fallback when the popup is
 *   blocked, cancelled, closed, or returns an invalid credential. On iOS the
 *   redirect return itself proved unreliable (auth/invalid-credential surfaced
 *   from completeGoogleRedirect after an otherwise successful Google consent),
 *   which is why redirect is no longer the first choice on mobile.
 */
export const loginWithGoogle = async () => {
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (error: any) {
    if (
      error?.code === 'auth/popup-blocked' ||
      error?.code === 'auth/cancelled-popup-request' ||
      error?.code === 'auth/popup-closed-by-user' ||
      error?.code === 'auth/invalid-credential'
    ) {
      if (typeof window !== 'undefined' && window.location.pathname !== '/dashboard') {
        window.history.replaceState(window.history.state, '', '/dashboard');
      }
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    console.error('Google Auth failed:', error);
    throw error;
  }
};
/** Completes a pending full-page Google redirect after the app reloads with timeout safety.
 * Resolves with the redirect result (or null when no redirect happened). Rejects when the
 * redirect itself failed — callers must surface the error, because a silent null strands the
 * user on the login screen with no explanation (notably on iOS, where the redirect is
 * the fallback when the popup flow fails). */
export const completeGoogleRedirect = async () => {
  try {
    const redirectPromise = getRedirectResult(auth);
    const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 12000));
    const result = await Promise.race([redirectPromise, timeoutPromise]);
    if (result?.user) {
      console.log('Google redirect sign-in successful for:', result.user.email);
    }
    return result;
  } catch (error) {
    console.error('Redirect sign-in error:', error);
    throw error;
  }
};

export const loginWithEmail = (email: string, pass: string) =>
  signInWithEmailAndPassword(auth, email, pass);
export const registerWithEmail = (email: string, pass: string) =>
  createUserWithEmailAndPassword(auth, email, pass);
export const logout = () => signOut(auth);

/**
 * Phase A — email-verification nudge (soft, never a hard block). Sent right
 * after email/password signup and re-sendable from the in-app banner.
 */
export const sendVerificationEmail = (user: FirebaseUser) => sendEmailVerification(user);

/**
 * Phase A — password reset. Firebase returns a generic success even for
 * unknown emails (anti-enumeration); callers must still catch
 * auth/user-not-found (older configs) and show the SAME generic copy either
 * way. See Login.tsx.
 */
export const sendResetEmail = async (email: string) => {
  try {
    if (typeof window !== 'undefined' && window.location.origin) {
      return await sendPasswordResetEmail(auth, email, {
        url: `${window.location.origin}/reset-password`,
        handleCodeInApp: true,
      });
    }
  } catch (err: any) {
    if (err?.code === 'auth/unauthorized-continue-uri') {
      return await sendPasswordResetEmail(auth, email);
    }
    throw err;
  }
  return await sendPasswordResetEmail(auth, email);
};

export const verifyResetCode = (code: string) => verifyPasswordResetCode(auth, code);
export const confirmResetPassword = (code: string, newPass: string) =>
  confirmPasswordReset(auth, code, newPass);

/**
 * Compresses a base64 image string to ensure it fits within Firestore's 1MB limit.
 */
export async function compressBase64Image(
  base64Str: string,
  maxWidth = 800,
  quality = 0.8,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to get canvas context'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = (err) => reject(err);
  });
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection() {
  try {
    // Only perform diagnostic check if auth state confirms user is present
    if (auth.currentUser) {
      await getDocFromServer(doc(db, 'test', 'connection'));
      console.log('Firestore connection established successfully.');
    }
  } catch (error) {
    if (error instanceof Error) {
      if (
        error.message.includes('the client is offline') ||
        error.message.includes('unavailable')
      ) {
        // Log info rather than error to avoid false positive error triggers when client is offline/reconnecting
        console.info('Firestore operating in offline cache mode.');
      } else if (
        error.message.toLowerCase().includes('permission') ||
        (error as any).code === 'permission-denied'
      ) {
        console.log('Firestore connection established (Permission Denied as expected).');
      } else {
        console.warn('Firestore connection check notice:', error.message);
      }
    }
  }
}

/**
 * F1.7: Both helpers are now thin compatibility wrappers over the unified
 * authenticated client in src/lib/apiClient.ts (Bearer token, single 401
 * force-refresh retry, auth-expired event, typed 429 RateLimitError).
 * Existing import sites keep working unchanged.
 */
export { apiFetch, AuthExpiredError, RateLimitError, AUTH_EXPIRED_EVENT } from './lib/apiClient';
import { apiFetch as unifiedApiFetch } from './lib/apiClient';

/** Legacy helper: authenticated fetch that parses JSON (throws on non-OK, including 401/429). */
export async function authorizedFetch(
  url: string,
  options: RequestInit = {},
  owner?: import('./lib/apiClient').ApiRequestOwner,
) {
  const response = await unifiedApiFetch(url, options, owner);
  return response.json();
}

export { onAuthStateChanged, serverTimestamp, updateProfile };
export type { FirebaseUser };
