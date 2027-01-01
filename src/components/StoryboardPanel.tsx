import { PhotoAnimator } from './PhotoAnimator';
import type { PhotoRequest } from '../services/photoMotion';
import React, { useEffect, useRef, useState } from 'react';
import {
  FilmScript,
  Clock,
  ArrowRight,
  ArrowClockwise,
  CircleNotch,
  VideoCamera,
  WarningCircle,
  FilmReel,
  DownloadSimple,
  SpeakerHigh,
  Stop,
} from '@phosphor-icons/react';
import {
  assembleEligibility,
  finalVideoIsStale,
  storyboardTotalSeconds,
  updateScenePrompt,
  type Storyboard,
  type StoryboardScene,
} from './studio/storyboard';
import type { SceneClipProgress } from '../hooks/useSceneClipGeneration';
import type { FinalAssemblyProgress } from '../hooks/useFinalAssembly';
import type { RenderQuotaSummary } from '../lib/quotaSummary';
import { RenderQuotaBadge } from './VideoStudio';
import { generateSpeechWavBytes } from '../services/gemini';
import { prepareVoiceoverPreviewText } from '../lib/wavAudio';
import { getFriendlyError } from '../lib/friendlyError';

interface StoryboardPanelProps {
  storyboard?: Storyboard | null;
  /** Called with the updated storyboard when a scene prompt is edited. */
  onStoryboardChange?: (storyboard: Storyboard) => void;
  /** Switches the studio to the Scene Planner (empty-state action). */
  onOpenScenePlanner?: () => void;
  /** Stage 3: start (or retry) clip generation for one scene. */
  onGenerateSceneClip?: (scene: StoryboardScene, photo?: PhotoRequest) => void;
  /** Stage 3: live progress for scenes generating in this session. */
  sceneClipProgress?: Record<string, SceneClipProgress>;
  /** Stage 4: start (or retry) stitching the ready clips into the final video. */
  onAssembleFinalVideo?: () => void;
  /** Stage 4: live progress while this session is assembling. */
  assemblyProgress?: FinalAssemblyProgress | null;
  /** Optional daily render quota badge summary. */
  quotaSummary?: RenderQuotaSummary | null;
  /** Optional toast callback for voiceover preview errors. */
  showToast?: (msg: string) => void;
}

export default function StoryboardPanel({
  storyboard,
  onStoryboardChange,
  onOpenScenePlanner,
  onGenerateSceneClip,
  sceneClipProgress,
  onAssembleFinalVideo,
  assemblyProgress,
  quotaSummary,
  showToast,
}: StoryboardPanelProps) {
  const scenes = storyboard?.scenes ?? [];
  const noClips = quotaSummary?.clipsRemaining === 0;
  const noAssemblies = quotaSummary?.assembliesRemaining === 0;
  const [loadingVoiceSceneId, setLoadingVoiceSceneId] = useState<string | null>(null);
  const [sceneVoiceUrls, setSceneVoiceUrls] = useState<Record<string, string>>({});
  const urlsRef = useRef<Record<string, string>>({});

  useEffect(() => {
    urlsRef.current = sceneVoiceUrls;
  }, [sceneVoiceUrls]);

  useEffect(() => {
    return () => {
      Object.values(urlsRef.current).forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      });
    };
  }, []);

  const handlePreviewSceneVoiceover = async (scene: StoryboardScene) => {
    if (!scene.narration?.trim() || loadingVoiceSceneId) return;
    const prepared = prepareVoiceoverPreviewText(scene.narration);
    if (!prepared.text) return;

    setLoadingVoiceSceneId(scene.id);
    try {
      const { bytes, mimeType } = await generateSpeechWavBytes(prepared.text);
      const blob = new Blob([bytes], { type: mimeType });
      const nextUrl = URL.createObjectURL(blob);
      setSceneVoiceUrls((prev) => {
        if (prev[scene.id]) {
          try {
            URL.revokeObjectURL(prev[scene.id]);
          } catch {
            // ignore
          }
        }
        return { ...prev, [scene.id]: nextUrl };
      });
    } catch (err: any) {
      showToast?.(getFriendlyError(err));
    } finally {
      setLoadingVoiceSceneId((curr) => (curr === scene.id ? null : curr));
    }
  };

  const handleClearSceneVoiceover = (sceneId: string) => {
    setSceneVoiceUrls((prev) => {
      const existing = prev[sceneId];
      if (existing) {
        try {
          URL.revokeObjectURL(existing);
        } catch {
          // ignore
        }
      }
      const next = { ...prev };
      delete next[sceneId];
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-4 bg-[var(--bg-tertiary)] p-5 rounded-2xl ios-card">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--separator)] pb-4">
        <div className="flex items-center gap-3">
          <FilmScript size={24} className="text-[var(--accent)]" weight="fill" />
          <h3 className="font-semibold text-[17px]">Storyboard</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {storyboard && scenes.length > 0 && (
            <span className="text-[12px] font-medium text-[var(--label-tertiary)]">
              {scenes.length} {scenes.length === 1 ? 'scene' : 'scenes'} ·{' '}
              {storyboardTotalSeconds(storyboard)}s total
            </span>
          )}
          <RenderQuotaBadge quota={quotaSummary ?? null} />
        </div>
      </div>

      {!storyboard || scenes.length === 0 ? (
        <div className="space-y-3">
          <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
            No storyboard yet. Open the Scene Planner and break your finished script into timed
            scenes — they will be saved here, ready to turn into clips.
          </p>
          {onOpenScenePlanner && (
            <div>
              <button
                onClick={onOpenScenePlanner}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-[#17100b] text-[12px] font-bold shadow-sm hover:opacity-95 transition-opacity"
              >
                <span>Open Scene Planner</span>
                <ArrowRight size={14} weight="bold" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {scenes.map((scene, index) => (
            <div
              key={scene.id}
              className="bg-[var(--bg-secondary)] p-4 rounded-xl border border-[var(--separator)] space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[var(--bg-tertiary)] text-[var(--label-secondary)] border border-[var(--separator)]">
                    Scene {index + 1}
                  </span>
                  {scene.sectionLabel && (
                    <span className="text-[11px] font-semibold text-[var(--label-tertiary)]">
                      {scene.sectionLabel}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {scene.narration?.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        sceneVoiceUrls[scene.id]
                          ? handleClearSceneVoiceover(scene.id)
                          : void handlePreviewSceneVoiceover(scene)
                      }
                      disabled={loadingVoiceSceneId !== null && loadingVoiceSceneId !== scene.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-tertiary)] border border-[var(--separator)] text-[11px] font-semibold text-[var(--label-secondary)] hover:text-[var(--label-primary)] transition-colors disabled:opacity-50"
                      title="Preview spoken narration for this scene"
                    >
                      {loadingVoiceSceneId === scene.id ? (
                        <>
                          <CircleNotch size={11} className="animate-spin text-[var(--accent)]" />
                          <span>Generating voice…</span>
                        </>
                      ) : sceneVoiceUrls[scene.id] ? (
                        <>
                          <Stop size={11} weight="fill" className="text-rose-400" />
                          <span>Close voiceover</span>
                        </>
                      ) : (
                        <>
                          <SpeakerHigh
                            size={12}
                            weight="duotone"
                            className="text-[var(--accent)]"
                          />
                          <span>Preview voiceover</span>
                        </>
                      )}
                    </button>
                  )}
                  <span className="text-[11px] font-semibold text-[var(--label-tertiary)] flex items-center gap-1">
                    <Clock size={12} /> {scene.seconds}s
                  </span>
                </div>
              </div>

              {scene.narration && (
                <p className="text-[13px] font-medium text-[var(--label-primary)] leading-relaxed italic bg-[var(--bg-tertiary)]/50 p-2.5 rounded-lg border border-[var(--separator)]/50">
                  &ldquo;{scene.narration}&rdquo;
                </p>
              )}

              {sceneVoiceUrls[scene.id] && (
                <audio
                  controls
                  autoPlay
                  src={sceneVoiceUrls[scene.id]}
                  aria-label={`Scene ${index + 1} voiceover preview`}
                  className="w-full h-9"
                />
              )}

              <div>
                <label
                  htmlFor={`scene-prompt-${scene.id}`}
                  className="text-[10px] font-bold uppercase tracking-wider text-[var(--label-tertiary)] block mb-1"
                >
                  Video prompt
                </label>
                <AutoGrowTextarea
                  id={`scene-prompt-${scene.id}`}
                  value={scene.videoPrompt}
                  readOnly={!onStoryboardChange}
                  onChange={(e) =>
                    onStoryboardChange?.(updateScenePrompt(storyboard, scene.id, e.target.value))
                  }
                  placeholder="Describe what this scene should look like on screen..."
                  className="w-full bg-[var(--bg-tertiary)] border border-[var(--separator)] rounded-xl p-2.5 text-[13px] font-medium text-[var(--label-primary)] outline-none focus:border-[var(--accent)] resize-none"
                />
              </div>

              {!noClips &&
              onGenerateSceneClip &&
              !sceneClipProgress?.[scene.id] &&
              scene.clipStatus !== 'generating' ? (
                <PhotoAnimator
                  key={storyboard.aspectRatio}
                  aspectRatio={storyboard.aspectRatio === '9:16' ? '9:16' : '16:9'}
                  seconds={scene.seconds}
                  remaining={quotaSummary?.available ? quotaSummary.clipsRemaining : undefined}
                  replacing={!!scene.clipUrl}
                  submit={(request) => onGenerateSceneClip(scene, request)}
                >
                  <SceneClipControls scene={scene} onGenerate={onGenerateSceneClip} />
                </PhotoAnimator>
              ) : (
                <SceneClipControls
                  scene={scene}
                  onGenerate={noClips ? undefined : onGenerateSceneClip}
                  progress={sceneClipProgress?.[scene.id]}
                />
              )}
            </div>
          ))}

          {noAssemblies && (
            <p role="status">No assemblies left today. Existing videos are still available.</p>
          )}
          <FinalVideoSection
            storyboard={storyboard}
            onAssemble={noAssemblies ? undefined : onAssembleFinalVideo}
            progress={assemblyProgress}
          />
        </div>
      )}
    </div>
  );
}

/**
 * Stage 4 — the "Assemble final video" area under the scene list: an
 * assemble button with an honest hint until at least two scenes have
 * clips, live progress while this session stitches, the finished video
 * in a player with a download link once stored, and the plain failure
 * reason plus a retry when assembly fails. Scenes without clips are
 * left out of the stitch — the hint says how many.
 */
const PROMPT_MIN_ROWS = 2;
const PROMPT_MAX_ROWS = 8;

/**
 * Scene prompt field that grows with its content instead of clipping it:
 * a fixed rows={2} box cut longer prompts off mid-line. Height is recomputed
 * from scrollHeight after every render (mount, typing, prompts loaded or
 * regenerated elsewhere), clamped between PROMPT_MIN_ROWS and
 * PROMPT_MAX_ROWS lines — past the cap the field scrolls internally.
 */
function AutoGrowTextarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = React.useRef<HTMLTextAreaElement | null>(null);

  const resize = React.useCallback(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;
    const style = window.getComputedStyle(el);
    const lineHeight = parseFloat(style.lineHeight) || 20;
    const paddingY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const borderY = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    const minHeight = lineHeight * PROMPT_MIN_ROWS + paddingY + borderY;
    const maxHeight = lineHeight * PROMPT_MAX_ROWS + paddingY + borderY;
    el.style.height = 'auto';
    const fullHeight = el.scrollHeight + borderY;
    el.style.height = `${Math.min(Math.max(fullHeight, minHeight), maxHeight)}px`;
    el.style.overflowY = fullHeight > maxHeight ? 'auto' : 'hidden';
  }, []);

  React.useLayoutEffect(resize);
  React.useEffect(() => {
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [resize]);

  return <textarea ref={ref} rows={PROMPT_MIN_ROWS} {...props} />;
}

function FinalVideoSection({
  storyboard,
  onAssemble,
  progress,
}: {
  storyboard: Storyboard;
  onAssemble?: () => void;
  progress?: FinalAssemblyProgress | null;
}) {
  const { readyCount, missingCount, canAssemble } = assembleEligibility(storyboard);
  const status = storyboard.finalClipStatus;

  if (progress || status === 'assembling') {
    return (
      <div className="bg-[var(--bg-secondary)] p-4 rounded-xl border border-[var(--separator)] space-y-2">
        <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--label-secondary)]">
          <CircleNotch size={14} className="animate-spin text-[var(--accent)]" />
          <span>
            Assembling final video…
            {progress ? ` ${progress.elapsedSeconds}s` : ''}
          </span>
          {progress && <span className="ml-auto">{progress.percent}%</span>}
        </div>
        <div className="h-1.5 rounded-full bg-[var(--bg-tertiary)] overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
            style={{ width: `${progress?.percent ?? 2}%` }}
          />
        </div>
        <p className="text-[11px] text-[var(--label-tertiary)] leading-relaxed">
          Stitching {readyCount} clips together in storyboard order. This can take a few minutes —
          you can keep working; the scenes stay as they are.
        </p>
      </div>
    );
  }

  const hint = !canAssemble
    ? readyCount === 0
      ? 'Generate clips for at least 2 scenes to assemble the final video.'
      : '1 scene has a clip — generate at least one more to assemble the final video.'
    : missingCount > 0
      ? `Stitches the ${readyCount} scenes with clips, in order. ${missingCount} ${
          missingCount === 1 ? 'scene still needs' : 'scenes still need'
        } a clip and will be left out.`
      : `Stitches all ${readyCount} scene clips, in order, into one video.`;

  return (
    <div className="bg-[var(--bg-secondary)] p-4 rounded-xl border border-[var(--separator)] space-y-2.5">
      <div className="flex items-center gap-2">
        <FilmReel size={16} className="text-[var(--accent)]" weight="fill" />
        <span className="text-[13px] font-bold text-[var(--label-primary)]">Final video</span>
      </div>

      {status === 'ready' && storyboard.finalVideoUrl && (
        <div className="space-y-2">
          <video
            src={storyboard.finalVideoUrl}
            controls
            playsInline
            preload="metadata"
            className="w-full rounded-xl border border-[var(--separator)] bg-black"
          />
          <p className="text-[11px] text-[var(--label-tertiary)] leading-relaxed">
            Assembled from {storyboard.finalSceneIds.length}{' '}
            {storyboard.finalSceneIds.length === 1 ? 'scene' : 'scenes'}
            {storyboard.finalAssembledAt
              ? ` · ${new Date(storyboard.finalAssembledAt).toLocaleString()}`
              : ''}
          </p>
          {finalVideoIsStale(storyboard) && (
            <p className="flex items-start gap-1.5 text-[12px] font-medium text-[var(--label-secondary)] leading-relaxed">
              <WarningCircle
                size={14}
                className="shrink-0 mt-px text-[var(--accent)]"
                weight="fill"
              />
              <span>
                Scene clips have changed since this was assembled — assemble again for an updated
                final video.
              </span>
            </p>
          )}
        </div>
      )}

      {status === 'failed' && (
        <p className="flex items-start gap-1.5 text-[12px] font-medium text-[#e5534b] leading-relaxed">
          <WarningCircle size={14} className="shrink-0 mt-px" weight="fill" />
          <span>{storyboard.finalVideoError || 'Assembly failed. Please try again.'}</span>
        </p>
      )}

      <p className="text-[12px] text-[var(--label-secondary)] leading-relaxed">{hint}</p>

      <div className="flex flex-wrap items-center gap-2">
        {onAssemble && (
          <button
            onClick={onAssemble}
            disabled={!canAssemble}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-[#17100b] text-[12px] font-bold shadow-sm hover:opacity-95 transition-opacity disabled:opacity-40 disabled:shadow-none"
          >
            <FilmReel size={14} weight="bold" />
            <span>
              {status === 'ready'
                ? 'Reassemble final video'
                : status === 'failed'
                  ? 'Retry assembly'
                  : 'Assemble final video'}
            </span>
          </button>
        )}
        {status === 'ready' && storyboard.finalVideoUrl && (
          <a
            href={storyboard.finalVideoUrl}
            download="final-video.mp4"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-tertiary)] border border-[var(--separator)] text-[12px] font-bold text-[var(--label-secondary)] hover:text-[var(--label-primary)] transition-colors"
          >
            <DownloadSimple size={13} weight="bold" />
            <span>Download</span>
          </a>
        )}
      </div>
    </div>
  );
}

/**
 * Stage 3 — one scene's clip area: a Generate clip button before the first
 * render, live progress while this session is generating it, an inline
 * player once the clip is stored, and the plain failure reason plus a
 * Retry button when a generation fails (rate limits included).
 */
function SceneClipControls({
  scene,
  onGenerate,
  progress,
}: {
  scene: StoryboardScene;
  onGenerate?: (scene: StoryboardScene) => void;
  progress?: SceneClipProgress;
}) {
  if (!onGenerate && scene.clipStatus !== 'ready') return null;

  if (progress || scene.clipStatus === 'generating') {
    return (
      <div className="space-y-2 pt-1">
        <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--label-secondary)]">
          <CircleNotch size={14} className="animate-spin text-[var(--accent)]" />
          <span>
            Generating clip…
            {progress ? ` ${progress.elapsedSeconds}s` : ''}
          </span>
          {progress && <span className="ml-auto">{progress.percent}%</span>}
        </div>
        <div className="h-1.5 rounded-full bg-[var(--bg-tertiary)] overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
            style={{ width: `${progress?.percent ?? 2}%` }}
          />
        </div>
      </div>
    );
  }

  if (scene.clipStatus === 'ready' && scene.clipUrl) {
    return (
      <div className="space-y-2 pt-1">
        <video
          src={scene.clipUrl}
          controls
          playsInline
          preload="metadata"
          className="w-full rounded-xl border border-[var(--separator)] bg-black"
        />
        {onGenerate && (
          <div className="flex justify-end">
            <button
              onClick={() => onGenerate(scene)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-tertiary)] border border-[var(--separator)] text-[12px] font-bold text-[var(--label-secondary)] hover:text-[var(--label-primary)] transition-colors"
            >
              <ArrowClockwise size={13} weight="bold" />
              <span>Regenerate from text</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  if (scene.clipStatus === 'failed') {
    return (
      <div className="space-y-2 pt-1">
        <p className="flex items-start gap-1.5 text-[12px] font-medium text-[#e5534b] leading-relaxed">
          <WarningCircle size={14} className="shrink-0 mt-px" weight="fill" />
          <span>{scene.clipError || 'Clip generation failed. Please try again.'}</span>
        </p>
        {onGenerate && (
          <button
            onClick={() => onGenerate(scene)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-[#17100b] text-[12px] font-bold shadow-sm hover:opacity-95 transition-opacity"
          >
            <ArrowClockwise size={13} weight="bold" />
            <span>Retry from text</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="pt-1">
      <button
        onClick={() => onGenerate?.(scene)}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-[#17100b] text-[12px] font-bold shadow-sm hover:opacity-95 transition-opacity"
      >
        <VideoCamera size={14} weight="bold" />
        <span>Generate clip</span>
      </button>
    </div>
  );
}
