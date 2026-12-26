import { planName } from '../lib/brand';
import React, { useState, useRef } from 'react';
import {
  UserCircle as User,
  Envelope as Mail,
  Shield,
  ArrowSquareOut as ExternalLink,
  ShareNetwork as Share2,
  Medal as Award,
  Lightning as Zap,
  TrendUp as TrendingUp,
  Globe,
  Camera,
  CircleNotch as Loader2,
  SignOut as LogOut,
  Sparkle,
  Clock,
} from '@phosphor-icons/react';
import { AnimatePresence } from 'motion/react';
import { auth, db, handleFirestoreError, OperationType, compressBase64Image } from '../firebase';
import { doc, updateDoc } from 'firebase/firestore';
import AvatarGenerator from './AvatarGenerator';
import Integrations from './Integrations';
import { authorizedFetch } from '../firebase';
import { revokeAllSessions, type ApiRequestOwner } from '../lib/apiClient';
import { useBoundRequestOwner } from '../hooks/useBoundRequestOwner';
import { fetchDailyGoalsFromCloud, getLocalDailyGoals } from '../services/dailyGoals';

import { updateProfile, type User as FirebaseUser } from 'firebase/auth';

export default function Profile({
  user,
  userData,
  brand,
  projects = [],
  owner: inputOwner,
}: {
  user: FirebaseUser;
  userData: any;
  brand: any;
  projects?: any[];
  owner?: ApiRequestOwner;
}) {
  const owner = useBoundRequestOwner(inputOwner);
  const [isUploading, setIsUploading] = useState(false);
  const [showAvatarGenerator, setShowAvatarGenerator] = useState(false);
  const [isEditingAccount, setIsEditingAccount] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState(
    userData?.displayName || user?.displayName || '',
  );
  const [isSavingAccount, setIsSavingAccount] = useState(false);
  const [accountSaveError, setAccountSaveError] = useState('');
  const [stats, setStats] = useState({ reach: '---', score: '0', streak: '0' });
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Phase A — "Sign out of all devices" (revokes every refresh token).
  const [isRevokingAll, setIsRevokingAll] = useState(false);
  const [revokeError, setRevokeError] = useState('');
  const [revokeSucceeded, setRevokeSucceeded] = useState(false);
  const revokingRef = useRef(false);

  const handleRevokeAllSessions = async () => {
    if (revokingRef.current || !owner || auth.currentUser?.uid !== owner.uid || !owner.isCurrent())
      return;
    revokingRef.current = true;
    setIsRevokingAll(true);
    setRevokeError('');
    setRevokeSucceeded(false);
    try {
      // Server revokes every refresh token for this user. The owned request
      // ignores cookie writes so a late response cannot clear another session.
      await revokeAllSessions(owner);
      if (auth.currentUser?.uid !== owner.uid || !owner.isCurrent()) return;
      setRevokeSucceeded(true);
    } catch (error: any) {
      if (auth.currentUser?.uid !== owner.uid || !owner.isCurrent()) return;
      console.error('Sign out of all devices failed:', error);
      setRevokeError(error?.message || "Couldn't revoke sessions. Please try again.");
    } finally {
      revokingRef.current = false;
      if (auth.currentUser?.uid === owner.uid && owner.isCurrent()) setIsRevokingAll(false);
    }
  };

  React.useEffect(() => {
    const fetchStats = async () => {
      try {
        // F3.2 (D4-A): TikTok analytics are unavailable (TikTok requires audit
        // approval for data access), so reach reflects YouTube only — no
        // fabricated platform stats.
        const yt = await authorizedFetch('/api/analytics/youtube').catch(() => null);

        let totalViews = 0;
        if (yt?.views) totalViews += yt.views;

        const formattedReach =
          totalViews > 1000 ? `${(totalViews / 1000).toFixed(1)}K` : totalViews.toString();

        // Real data: writing streak from the daily-goals store (no hardcoded
        // zeros presented as live stats).
        const cloud = user?.uid ? await fetchDailyGoalsFromCloud(user.uid).catch(() => null) : null;
        const goals = cloud ?? getLocalDailyGoals();

        setStats((prev) => ({
          ...prev,
          reach: totalViews > 0 ? formattedReach : '---',
          streak: String(goals.streak ?? 0),
        }));
      } catch (error) {
        console.error('Error fetching profile stats:', error);
      }
    };
    fetchStats();
  }, [user?.uid]);

  // Content Score: average of the real scores stored on the user's own
  // projects. 0 when none exist — never a fabricated number.
  const contentScore = React.useMemo(() => {
    if (!projects || projects.length === 0) return 0;
    const scored = projects.filter((p) => typeof p?.data?.contentScore === 'number');
    if (scored.length === 0) return 0;
    return Math.round(
      scored.reduce((sum: number, p: any) => sum + p.data.contentScore, 0) / scored.length,
    );
  }, [projects]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !auth.currentUser) return;

    setIsUploading(true);
    try {
      // Convert to base64 for storage since we don't have Firebase Storage set up
      const reader = new FileReader();
      reader.onloadend = async () => {
        const rawBase64 = reader.result as string;

        try {
          const compressedBase64 = await compressBase64Image(rawBase64);

          // 1. Update Firestore User Document
          const userRef = doc(db, 'users', auth.currentUser!.uid);
          await updateDoc(userRef, {
            photoURL: compressedBase64,
            avatarType: 'uploaded',
            updatedAt: new Date().toISOString(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${auth.currentUser?.uid}`);
        }
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error('Error uploading photo:', error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleOpenEditAccount = () => {
    setEditDisplayName(userData?.displayName || user?.displayName || '');
    setAccountSaveError('');
    setIsEditingAccount(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = editDisplayName.trim();
    if (!trimmed) {
      setAccountSaveError('Please enter a display name.');
      return;
    }
    if (trimmed.length > 80) {
      setAccountSaveError('Display name must be 80 characters or fewer.');
      return;
    }
    if (!auth.currentUser) return;

    setIsSavingAccount(true);
    setAccountSaveError('');
    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      await updateDoc(userRef, {
        displayName: trimmed,
        updatedAt: new Date().toISOString(),
      });
      await updateProfile(auth.currentUser, { displayName: trimmed }).catch(() => undefined);
      setIsEditingAccount(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${auth.currentUser?.uid}`);
      setAccountSaveError('Could not update your display name. Please try again.');
    } finally {
      setIsSavingAccount(false);
    }
  };

  return (
    <div className="flex flex-col gap-10">
      <AnimatePresence>
        {showAvatarGenerator && (
          <AvatarGenerator onClose={() => setShowAvatarGenerator(false)} onAvatarSet={() => {}} />
        )}
      </AnimatePresence>

      <section className="ios-card bg-[var(--bg-secondary)] p-8 ios-elevated relative overflow-hidden border-t border-white/5">
        <div className="relative z-10 flex flex-col md:flex-row items-center gap-8">
          <div className="relative shrink-0">
            <div className="relative w-32 h-32 rounded-3xl overflow-hidden ios-elevated border-4 border-white/10 flex items-center justify-center bg-[var(--bg-tertiary)]">
              {userData?.photoURL || user?.photoURL ? (
                <img
                  src={userData?.photoURL || user?.photoURL || undefined}
                  alt={userData?.displayName || user?.displayName || 'User'}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <User size={64} weight="duotone" className="text-[var(--label-tertiary)]" />
              )}
              {isUploading && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-sm">
                  <Loader2 size={32} strokeWidth={1.5} className="text-white animate-spin" />
                </div>
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="ios-button ios-button-gray p-3"
                >
                  <Camera size={24} strokeWidth={1.5} className="text-white" />
                </button>
              </div>
            </div>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handlePhotoUpload}
              accept="image/*"
              className="hidden"
            />
          </div>

          <div className="flex-1 text-center md:text-left space-y-4">
            <div>
              <div className="flex flex-col sm:flex-row items-center md:items-start md:justify-start gap-2 mb-2">
                <h1 className="font-serif text-[36px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
                  {userData?.displayName || user?.displayName || 'Creator'}
                </h1>
                <div className="flex gap-2 items-center">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium text-[var(--label-secondary)] bg-[var(--bg-secondary)] border border-[var(--separator)]">
                    {planName(userData?.subscriptionTier)}
                  </span>
                </div>
              </div>
              <p className="text-[17px] text-[var(--label-secondary)] font-medium flex items-center justify-center md:justify-start gap-2">
                <Mail size={16} strokeWidth={1.5} />
                {user?.email}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <span className="px-3 py-1 bg-[var(--bg-tertiary)] rounded-full text-[13px] font-semibold text-[var(--label-secondary)] border border-[var(--separator)]">
                {brand?.archetype || 'Visionary'}
              </span>
              <span className="px-3 py-1 bg-[var(--bg-tertiary)] rounded-full text-[13px] font-semibold text-[var(--label-secondary)] border border-[var(--separator)]">
                Joined{' '}
                {new Date(user?.metadata.creationTime || Date.now()).toLocaleDateString('en-US', {
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-3 min-w-[200px]">
            <button
              onClick={() => setShowAvatarGenerator(true)}
              className="ios-button ios-button-tinted w-full"
            >
              <Sparkle size={18} weight="duotone" className="mr-2" />
              AI Avatar Generator
            </button>
            <button
              type="button"
              onClick={handleOpenEditAccount}
              className="ios-button ios-button-gray w-full"
            >
              Edit Account
            </button>
          </div>
        </div>

        {isEditingAccount && (
          <form
            onSubmit={handleSaveAccount}
            className="relative z-10 mt-6 pt-6 border-t border-[var(--separator)] flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
          >
            <div className="flex-1 space-y-1">
              <label
                htmlFor="profile-display-name"
                className="text-[12px] font-semibold text-[var(--label-secondary)]"
              >
                Display name
              </label>
              <input
                id="profile-display-name"
                type="text"
                value={editDisplayName}
                onChange={(e) => setEditDisplayName(e.target.value)}
                maxLength={80}
                placeholder="Your creator name"
                className="w-full bg-[var(--bg-tertiary)] border border-[var(--separator)] rounded-xl px-3.5 py-2.5 text-[14px] text-[var(--label-primary)] outline-none focus:border-[var(--accent)]"
              />
              {accountSaveError && <p className="text-[12px] text-rose-500">{accountSaveError}</p>}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={isSavingAccount}
                className="ios-button ios-button-filled"
              >
                {isSavingAccount ? 'Saving…' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEditingAccount(false);
                  setAccountSaveError('');
                }}
                disabled={isSavingAccount}
                className="ios-button ios-button-gray"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-[var(--accent)]/5 rounded-full blur-[100px] -mr-20 -mt-20" />
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            label: 'Total Reach',
            value: stats.reach,
            icon: TrendingUp,
            color: 'text-[var(--accent)]',
          },
          {
            label: 'Content Score',
            value: String(contentScore),
            icon: Award,
            color: 'text-[var(--accent)]',
          },
          {
            label: 'Streak Days',
            value: stats.streak,
            icon: Zap,
            color: 'text-[var(--system-green)]',
          },
        ].map((stat, i) => (
          <div key={i} className="ios-card bg-[var(--bg-secondary)] p-6 flex flex-col gap-1">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-[var(--label-secondary)] uppercase tracking-[0.2em]">
                {stat.label}
              </span>
              <stat.icon size={18} strokeWidth={1.5} className={stat.color} />
            </div>
            <p className="text-[28px] font-bold tracking-tight">{stat.value}</p>
          </div>
        ))}
      </div>

      <section className="bg-[var(--bg-secondary)] ios-card p-8">
        <Integrations />
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <section>
          <h4 className="ios-label">Profile Settings</h4>
          <div className="ios-card bg-[var(--bg-tertiary)] overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-[var(--separator)]">
              <div className="flex items-center gap-3">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{
                    background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
                    color: 'var(--accent)',
                  }}
                >
                  <Globe size={18} strokeWidth={1.5} />
                </div>
                <span className="text-[17px] font-medium">Public Portfolio</span>
              </div>
              <ExternalLink size={16} strokeWidth={1.5} className="text-[var(--label-tertiary)]" />
            </div>
            <div className="p-4 bg-[var(--bg-secondary)]/50">
              <div className="p-3 bg-[var(--bg-tertiary)] rounded-xl border border-[var(--separator)] mb-4 flex items-center gap-3">
                <Clock size={16} className="text-[var(--label-secondary)] flex-shrink-0" />
                <p className="text-[13px] font-medium text-[var(--label-secondary)]">
                  Public portfolios are not available yet.
                </p>
              </div>
              <p className="text-[14px] text-[var(--label-secondary)] leading-relaxed mb-4">
                Your work stays private to your account. A shareable portfolio page is planned, not
                live.
              </p>
              <button className="ios-button ios-button-tinted w-full mt-4" disabled>
                Coming Soon
              </button>
            </div>
          </div>
        </section>

        <section>
          <h4 className="ios-label">Subscription & Account</h4>
          <div className="ios-card bg-[var(--bg-tertiary)] divide-y divide-[var(--separator)]">
            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{
                    background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
                    color: 'var(--accent)',
                  }}
                >
                  <Award size={18} strokeWidth={1.5} />
                </div>
                <span className="text-[17px] font-medium">Current Plan</span>
              </div>
              <span className="text-[17px] font-serif italic text-[var(--label-primary)]">
                {planName(userData?.subscriptionTier)}
              </span>
            </div>
            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{
                    background: 'color-mix(in srgb, var(--system-green) 12%, transparent)',
                    color: 'var(--system-green)',
                  }}
                >
                  <Shield size={18} strokeWidth={1.5} />
                </div>
                <span className="text-[17px] font-medium">Status</span>
              </div>
              <span className="text-[17px] font-serif italic text-[var(--system-green)]">
                Active
              </span>
            </div>
            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{
                    background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
                    color: 'var(--accent)',
                  }}
                >
                  <Share2 size={18} strokeWidth={1.5} />
                </div>
                <span className="text-[17px] font-medium">Auto-Publish</span>
              </div>
              {/* Honesty sweep: this was a static toggle rendered in the ON
                  position with no state or handler behind it — it implied
                  auto-publishing that does not exist. Now labeled as planned. */}
              <span className="text-[13px] font-medium text-[var(--label-secondary)]">Planned</span>
            </div>
          </div>
          <div className="mt-8">
            <button
              onClick={handleRevokeAllSessions}
              disabled={isRevokingAll}
              className="ios-button ios-button-tinted w-full mt-3"
              style={{
                color: 'var(--system-red)',
                background: 'color-mix(in srgb, var(--system-red) 8%, transparent)',
                opacity: isRevokingAll ? 0.6 : 1,
              }}
              data-testid="sign-out-all-devices"
            >
              {isRevokingAll ? (
                <Loader2 size={17} strokeWidth={1.5} className="mr-2 animate-spin" />
              ) : (
                <LogOut size={17} strokeWidth={1.5} className="mr-2" />
              )}
              Revoke sessions on all devices
            </button>
            {revokeError && (
              <p className="mt-2 text-[13px] text-[var(--system-red)] font-medium">{revokeError}</p>
            )}
            {revokeSucceeded && (
              <p role="status" className="mt-2 text-[13px] text-[var(--system-green)] font-medium">
                Refresh tokens revoked. This action did not explicitly sign out this browser.
              </p>
            )}
            <p className="mt-2 text-[12px] text-[var(--label-tertiary)] leading-relaxed">
              Revokes refresh tokens for this account, including this browser and other devices. An
              already issued ID token can remain usable for up to an hour. A session cookie
              authenticated in the same second as revocation may remain usable until expiration (up
              to 14 days). Cookies remain in this browser until expiration or replacement. Firebase
              may sign this browser out when a revoked refresh fails. Logout in the navigation signs
              out of Firebase on this browser, but does not remove or invalidate an existing server
              cookie. Avoid switching accounts during revocation, token refresh or sign-out:
              Firebase does not scope sign-out to one account.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
