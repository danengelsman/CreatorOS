import { animatePhoto, type PhotoRequest } from '../services/photoMotion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { generateVideo, getOperationStatus, fetchVideoDownloadResponse } from '../services/gemini';
import { uploadSceneClip } from '../services/sceneClipStorage';
import { auth } from '../firebase';
import type { ApiRequestOwner } from '../lib/apiClient';
import { getFriendlyError } from '../lib/friendlyError';
import {
  updateSceneClip,
  type Storyboard,
  type StoryboardScene,
} from '../components/studio/storyboard';

/** Live, session-only progress for one in-flight scene render. */
export interface SceneClipProgress {
  percent: number;
  elapsedSeconds: number;
}

export interface UseSceneClipGenerationProps {
  storyboard: Storyboard | null;
  /** Stage 2 save path: every clip-state change flows through here. */
  onStoryboardChange?: (storyboard: Storyboard) => void;
  user: any;
  projectId?: string | null;
  isCurrentOwner?: () => boolean;
  showToast: (msg: string) => void;
}

// Polling parameters mirror the legacy single-video hook
// (src/hooks/useVideoGeneration.ts) so both flows behave alike: poll every
// 5s, tolerate 3 consecutive failed polls, give up after 8 minutes.
const POLL_INTERVAL_MS = 5000;
const MAX_POLL_FAILURES = 3;
const MAX_TOTAL_WAIT_MS = 8 * 60_000;
const TIMEOUT_MSG =
  'Video render timed out after 8 minutes. Try again in a bit, or shorten the scene.';

// Same billing-wall detection as the legacy hook: renders run on a paid
// provider (Replicate in production), so a credit wall fails fast and
// permanently instead of polling for 8 minutes.
const TIER_LIMIT_RE =
  /rate limit.*free tier|credits are depleted|insufficient credit|billing settings|quota exceeded/i;
const TIER_LIMIT_MSG =
  'Video generation needs credit on the render account. Add credit at replicate.com/account/billing to unlock it — the writing and coaching features are unaffected.';

/**
 * Video Studio Stage 3 — per-scene clip generation.
 *
 * Each scene generates independently: the user can start several scenes and
 * each card carries its own state. Clip-state transitions are written onto
 * the storyboard through the Stage 2 save path (onStoryboardChange), so a
 * finished clip — uploaded to Firebase Storage, with its path/URL recorded
 * on the scene — persists with the project. Any failure (including the
 * server's 3-generations-per-minute rate limit) lands on that one scene as
 * a failed state with the plain reason; nothing here throws globally.
 */
export function useSceneClipGeneration({
  storyboard,
  onStoryboardChange,
  user,
  projectId,
  isCurrentOwner,
  showToast,
}: UseSceneClipGenerationProps) {
  const [progress, setProgress] = useState<Record<string, SceneClipProgress>>({});
  const inFlightRef = useRef<Set<string>>(new Set());

  // Always patch against the newest storyboard. The ref is synced from the
  // prop on every render AND updated synchronously inside applyClipPatch,
  // so two scenes finishing back-to-back build on each other's results
  // instead of the second write clobbering the first.
  const epoch = useRef(0);
  useEffect(
    () => () => {
      epoch.current++;
    },
    [user?.uid, projectId],
  );
  const latestStoryboardRef = useRef<Storyboard | null>(storyboard);
  useEffect(() => {
    latestStoryboardRef.current = storyboard;
  }, [storyboard]);

  const applyClipPatch = useCallback(
    (sceneId: string, patch: Parameters<typeof updateSceneClip>[2]) => {
      const current = latestStoryboardRef.current;
      if (!current || !onStoryboardChange) return;
      const next = updateSceneClip(current, sceneId, patch);
      if (next === current) return;
      latestStoryboardRef.current = next;
      onStoryboardChange(next);
    },
    [onStoryboardChange],
  );

  const generateSceneClip = useCallback(
    async (scene: StoryboardScene, photo?: PhotoRequest) => {
      const uid = user?.uid as string | undefined;
      if (!uid || !projectId || !onStoryboardChange) {
        showToast('Open a saved project to generate clips.');
        return;
      }
      if (inFlightRef.current.has(scene.id)) return;
      const replacing = scene.clipStatus === 'ready' && !!scene.clipUrl;
      if (!photo && !scene.videoPrompt.trim()) {
        if (replacing) {
          showToast('Add a video prompt first. Your previous clip is unchanged.');
          return;
        }
        applyClipPatch(scene.id, {
          clipStatus: 'failed',
          clipError: 'This scene has no video prompt yet — add one above, then generate.',
        });
        return;
      }

      const startedEpoch = epoch.current;
      const owner: ApiRequestOwner = {
        uid,
        isCurrent: () =>
          startedEpoch === epoch.current &&
          !!user?.uid &&
          auth.currentUser?.uid === user.uid &&
          (isCurrentOwner?.() ?? false),
      };
      const aspectRatio: '16:9' | '9:16' =
        latestStoryboardRef.current?.aspectRatio === '9:16' ? '9:16' : '16:9';

      if (!owner.isCurrent() || (photo && photo.aspectRatio !== aspectRatio)) return;
      let expectedVersion = scene.clipUpdatedAt;
      const stillCurrent = () => {
        const board = latestStoryboardRef.current;
        const now = board?.scenes.find((s) => s.id === scene.id);
        return (
          owner.isCurrent() &&
          !!now &&
          now.clipUpdatedAt === expectedVersion &&
          now.clipStoragePath === scene.clipStoragePath &&
          now.clipUrl === scene.clipUrl &&
          now.videoPrompt === scene.videoPrompt &&
          now.narration === scene.narration &&
          now.seconds === scene.seconds &&
          board?.aspectRatio === aspectRatio
        );
      };
      if (!stillCurrent()) return;
      inFlightRef.current.add(scene.id);
      if (!replacing) {
        applyClipPatch(scene.id, { clipStatus: 'generating', clipError: '' });
        expectedVersion =
          latestStoryboardRef.current?.scenes.find((s) => s.id === scene.id)?.clipUpdatedAt ??
          expectedVersion;
      }
      const startedAt = Date.now();
      setProgress((prev) => ({
        ...prev,
        [scene.id]: { percent: 2, elapsedSeconds: 0 },
      }));
      const elapsedTimer = setInterval(() => {
        setProgress((prev) =>
          prev[scene.id]
            ? {
                ...prev,
                [scene.id]: {
                  ...prev[scene.id],
                  elapsedSeconds: Math.round((Date.now() - startedAt) / 1000),
                },
              }
            : prev,
        );
      }, 1000);

      // Time-based progress curve, same shape as the legacy hook: ease-out
      // toward a per-scene render budget, never claiming 100 until the clip
      // actually exists. A real percent from the status poll wins when sent.
      const renderBudgetMs = (photo?.durationSeconds ?? scene.seconds) * 60_000;
      const curvePct = () => {
        const elapsed = Date.now() - startedAt;
        const frac = 1 - Math.exp(-elapsed / (renderBudgetMs * 0.45));
        return Math.min(95, 2 + Math.round(frac * 93));
      };
      const noteProgress = (realPct?: number | null) => {
        const pct = typeof realPct === 'number' ? realPct : curvePct();
        setProgress((prev) =>
          prev[scene.id] ? { ...prev, [scene.id]: { ...prev[scene.id], percent: pct } } : prev,
        );
      };

      try {
        let operation;
        try {
          operation = photo
            ? await animatePhoto(photo, owner)
            : await generateVideo(scene.videoPrompt, aspectRatio, scene.seconds, owner);
        } catch (createErr: any) {
          if (TIER_LIMIT_RE.test(String(createErr?.message || createErr))) {
            throw new Error(TIER_LIMIT_MSG);
          }
          throw createErr;
        }

        let status = operation;
        let pollFailures = 0;
        while (!status.done) {
          noteProgress();
          await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
          try {
            status = await getOperationStatus(operation, owner);
            pollFailures = 0;
            if (typeof (status as any)?.progressPercentage === 'number') {
              noteProgress((status as any).progressPercentage);
            }
          } catch (pollErr: any) {
            pollFailures++;
            const msg = String(pollErr?.message || pollErr);
            if (TIER_LIMIT_RE.test(msg)) throw new Error(TIER_LIMIT_MSG);
            if (Date.now() - startedAt > MAX_TOTAL_WAIT_MS) throw new Error(TIMEOUT_MSG);
            if (pollFailures >= MAX_POLL_FAILURES) {
              throw new Error(
                'Lost contact with the render job after several retries. Check your connection and try again.',
              );
            }
            continue;
          }
          if (Date.now() - startedAt > MAX_TOTAL_WAIT_MS) throw new Error(TIMEOUT_MSG);
        }

        if (status.error) throw new Error(getFriendlyError(status.error));

        // Resolve the finished bytes the same way the legacy hook does.
        let videoBlob: Blob | undefined;
        if (status.data) {
          if (typeof status.data === 'string' && status.data.startsWith('data:')) {
            const res = await fetch(status.data);
            videoBlob = await res.blob();
          } else if (
            typeof status.data === 'string' &&
            (status.data.startsWith('gs://') || status.data.startsWith('http'))
          ) {
            videoBlob = await fetchVideoDownloadResponse(status.data, owner);
          }
        } else if (status.uri) {
          videoBlob = await fetchVideoDownloadResponse(status.uri, owner);
        }
        if (!videoBlob) throw new Error('Render finished but no video data was returned.');

        if (!stillCurrent()) return;
        const { storagePath, url } = await uploadSceneClip(
          uid,
          projectId,
          scene.id,
          videoBlob,
          stillCurrent,
        );
        if (!stillCurrent()) return;
        applyClipPatch(scene.id, {
          ...(photo ? { seconds: photo.durationSeconds } : {}),
          clipStatus: 'ready',
          clipStoragePath: storagePath,
          clipUrl: url,
          clipError: '',
        });
      } catch (error: any) {
        if (!photo) console.error(`Scene clip generation failed (${scene.id}):`, error);
        if (stillCurrent()) {
          if (replacing) {
            showToast(
              'The replacement failed. Your earlier clip is still available. Retrying can use more credits.',
            );
            return;
          }
          applyClipPatch(scene.id, {
            clipStatus: 'failed',
            clipError: photo
              ? 'Animation did not finish. Another attempt may use credits. Select your photo again to retry.'
              : getFriendlyError(error) + ' A new render can use more credits.',
          });
        }
      } finally {
        clearInterval(elapsedTimer);
        inFlightRef.current.delete(scene.id);
        // An edit can make this result obsolete. Only clear this job's own pending state.
        const latest = latestStoryboardRef.current?.scenes.find((s) => s.id === scene.id);
        if (
          !replacing &&
          owner.isCurrent() &&
          latest?.clipStatus === 'generating' &&
          latest.clipUpdatedAt === expectedVersion
        ) {
          applyClipPatch(scene.id, {
            clipStatus: 'failed',
            clipError:
              'This scene changed during rendering. Review it before spending credits on another render.',
          });
        }
        setProgress((prev) => {
          const next = { ...prev };
          delete next[scene.id];
          return next;
        });
      }
    },
    [user, projectId, onStoryboardChange, isCurrentOwner, showToast, applyClipPatch],
  );

  return { generateSceneClip, sceneClipProgress: progress };
}
