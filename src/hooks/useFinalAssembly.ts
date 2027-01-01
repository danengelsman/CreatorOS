import { useCallback, useEffect, useRef, useState } from 'react';
import {
  assembleVideoClips,
  getOperationStatus,
  fetchVideoDownloadResponse,
} from '../services/gemini';
import { uploadFinalVideo } from '../services/sceneClipStorage';
import { auth } from '../firebase';
import type { ApiRequestOwner } from '../lib/apiClient';
import { getFriendlyError } from '../lib/friendlyError';
import {
  assembleEligibility,
  readyClipScenes,
  updateStoryboardFinal,
  type Storyboard,
} from '../components/studio/storyboard';

/** Live, session-only progress for an in-flight assembly. */
export interface FinalAssemblyProgress {
  percent: number;
  elapsedSeconds: number;
}

export interface UseFinalAssemblyProps {
  storyboard: Storyboard | null;
  /** Stage 2 save path: every final-video state change flows through here. */
  onStoryboardChange?: (storyboard: Storyboard) => void;
  user: any;
  projectId?: string | null;
  isCurrentOwner?: () => boolean;
  showToast: (msg: string) => void;
}

// Polling mirrors the Stage 3 scene hook (poll every 5s, tolerate 3
// consecutive failed polls) with a longer ceiling: assembly re-encodes
// the whole runtime on the provider and its command loop may retry, so
// 12 minutes replaces the single-clip 8.
const POLL_INTERVAL_MS = 5000;
const MAX_POLL_FAILURES = 3;
const MAX_TOTAL_WAIT_MS = 12 * 60_000;
const TIMEOUT_MSG =
  'Assembly timed out after 12 minutes. The clips are safe — try assembling again in a bit.';
const RENDER_BUDGET_MS = 4 * 60_000;

// Same billing-wall detection as the other video hooks: assembly runs on
// the same paid provider account (Replicate in production), so a credit
// wall fails fast and permanently instead of polling for 12 minutes.
const TIER_LIMIT_RE =
  /rate limit.*free tier|credits are depleted|insufficient credit|billing settings|quota exceeded/i;
const TIER_LIMIT_MSG =
  'Assembling needs credit on the render account. Add credit at replicate.com/account/billing to unlock it — the writing and coaching features are unaffected.';

/**
 * Video Studio Stage 4 — "Assemble final video".
 *
 * Sends the ready scenes' clip URLs (storyboard order) to the server's
 * assembly route, polls the job like a scene render, then downloads the
 * stitched MP4 and re-hosts it in Firebase Storage next to the clips.
 * Every state transition is written onto the storyboard through the
 * Stage 2 save path (onStoryboardChange), so the finished video — path,
 * URL, timestamp, and the scene ids that went in — persists with the
 * project. Any failure lands on the panel as a failed state with the
 * plain reason; nothing here throws globally.
 */
export function useFinalAssembly({
  storyboard,
  onStoryboardChange,
  user,
  projectId,
  isCurrentOwner,
  showToast,
}: UseFinalAssemblyProps) {
  const [progress, setProgress] = useState<FinalAssemblyProgress | null>(null);
  const inFlightRef = useRef(false);

  // Patch against the newest storyboard, synced from the prop on every
  // render AND updated synchronously inside applyFinalPatch — the same
  // pattern as the scene-clip hook, so an assembly finishing alongside a
  // scene edit never builds on a stale copy.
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

  const applyFinalPatch = useCallback(
    (patch: Parameters<typeof updateStoryboardFinal>[1]) => {
      const current = latestStoryboardRef.current;
      if (!current || !onStoryboardChange) return;
      const next = updateStoryboardFinal(current, patch);
      latestStoryboardRef.current = next;
      onStoryboardChange(next);
    },
    [onStoryboardChange],
  );

  const assembleFinalVideo = useCallback(async () => {
    const uid = user?.uid as string | undefined;
    const current = latestStoryboardRef.current;
    if (!uid || !projectId || !onStoryboardChange || !current) {
      showToast('Open a saved project to assemble the final video.');
      return;
    }
    if (inFlightRef.current) return;
    const ready = readyClipScenes(current);
    if (!assembleEligibility(current).canAssemble) {
      showToast('Generate clips for at least 2 scenes first — then I can stitch them together.');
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
    const sceneIds = ready.map((scene) => scene.id);
    const clipUrls = ready.map((scene) => scene.clipUrl);

    if (!owner.isCurrent()) return;
    const replacing = current.finalClipStatus === 'ready' && !!current.finalVideoUrl;
    const stillCurrent = () => {
      const latest = latestStoryboardRef.current;
      if (
        !owner.isCurrent() ||
        !latest ||
        latest.finalVideoPath !== current.finalVideoPath ||
        latest.finalVideoUrl !== current.finalVideoUrl
      )
        return false;
      const clips = readyClipScenes(latest);
      return (
        clips.length === ready.length &&
        clips.every((scene, i) => scene.id === sceneIds[i] && scene.clipUrl === clipUrls[i])
      );
    };
    inFlightRef.current = true;
    if (!replacing) applyFinalPatch({ finalClipStatus: 'assembling', finalVideoError: '' });
    const startedAt = Date.now();
    setProgress({ percent: 2, elapsedSeconds: 0 });
    const elapsedTimer = setInterval(() => {
      setProgress((prev) =>
        prev ? { ...prev, elapsedSeconds: Math.round((Date.now() - startedAt) / 1000) } : prev,
      );
    }, 1000);

    // Time-based progress curve, same shape as the scene hook: ease-out
    // toward a whole-video assembly budget, never claiming 100 until the
    // stitched file actually exists. A real percent from the status poll
    // wins when the provider sends one.
    const curvePct = () => {
      const elapsed = Date.now() - startedAt;
      const frac = 1 - Math.exp(-elapsed / (RENDER_BUDGET_MS * 0.45));
      return Math.min(95, 2 + Math.round(frac * 93));
    };
    const noteProgress = (realPct?: number | null) => {
      const pct = typeof realPct === 'number' ? realPct : curvePct();
      setProgress((prev) => (prev ? { ...prev, percent: pct } : prev));
    };

    try {
      let operation;
      try {
        operation = await assembleVideoClips(clipUrls, owner);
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
              'Lost contact with the assembly job after several retries. Check your connection and try again.',
            );
          }
          continue;
        }
        if (Date.now() - startedAt > MAX_TOTAL_WAIT_MS) throw new Error(TIMEOUT_MSG);
      }

      if (status.error) throw new Error(getFriendlyError(status.error));

      // Resolve the finished bytes the same way the scene hook does.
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
      if (!videoBlob) throw new Error('Assembly finished but no video data was returned.');

      if (!stillCurrent())
        throw new Error('Your scene clips changed. Assemble the current version.');
      const { storagePath, url } = await uploadFinalVideo(uid, projectId, videoBlob, stillCurrent);
      if (!stillCurrent())
        throw new Error('Your scene clips changed. Assemble the current version.');
      applyFinalPatch({
        finalClipStatus: 'ready',
        finalVideoPath: storagePath,
        finalVideoUrl: url,
        finalVideoError: '',
        finalAssembledAt: new Date().toISOString(),
        finalSceneIds: sceneIds,
      });
    } catch (error: any) {
      console.error('Final video assembly failed:', error);
      if (owner.isCurrent()) {
        if (replacing || current.finalVideoPath !== latestStoryboardRef.current?.finalVideoPath) {
          showToast(
            'The new cut was not saved. Your earlier video is still available. Retrying can use more credits.',
          );
          return;
        }
        applyFinalPatch({
          finalClipStatus: 'failed',
          finalVideoError: getFriendlyError(error) + ' A new assembly can use more credits.',
        });
      }
    } finally {
      clearInterval(elapsedTimer);
      inFlightRef.current = false;
      setProgress(null);
    }
  }, [user, projectId, onStoryboardChange, isCurrentOwner, showToast, applyFinalPatch]);

  return { assembleFinalVideo, assemblyProgress: progress };
}
