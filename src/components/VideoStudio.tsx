import React, { useCallback, useEffect, useState, useRef } from 'react';
import { CircleNotch as Loader2, VideoCamera, Faders, Gauge } from '@phosphor-icons/react';
import { cn } from '../lib/utils';
import { authorizedFetch } from '../firebase';
import {
  computeRenderQuotaSummary,
  isQuotaTodayPayload,
  type RenderQuotaSummary,
} from '../lib/quotaSummary';
import { useVideoGeneration } from '../hooks/useVideoGeneration';
import { useSceneClipGeneration } from '../hooks/useSceneClipGeneration';
import { useFinalAssembly } from '../hooks/useFinalAssembly';
import VideoScriptEditor from './VideoScriptEditor';
import VideoGenerationPlayer from './VideoGenerationPlayer';
import StoryboardPanel from './StoryboardPanel';
import PhoneLibrary from './PhoneLibrary';
import type { Storyboard } from './studio/storyboard';

interface VideoStudioProps {
  body: string;
  title: string;
  platform: string;
  brand: any;
  showToast: (msg: string) => void;
  user?: any;
  onVideoSaved?: () => void;
  isCurrentOwner?: () => boolean;
  /** The project's saved storyboard (Stage 2), shown above the generator. */
  storyboard?: Storyboard | null;
  onStoryboardChange?: (storyboard: Storyboard) => void;
  onOpenScenePlanner?: () => void;
  /** Stage 3: the open project's id — scene clips are stored per project. */
  projectId?: string | null;
}

export function RenderQuotaBadge({ quota }: { quota: RenderQuotaSummary | null }) {
  if (!quota) return null;
  const toneClass =
    quota.status === 'exhausted'
      ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
      : quota.status === 'low'
        ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
        : 'bg-[var(--bg-secondary)] text-[var(--label-secondary)] border-[var(--separator)]';

  const clipsText =
    quota.clipsRemaining === 0
      ? '0 clip renders left today'
      : `${quota.clipsRemaining} ${quota.clipsRemaining === 1 ? 'clip render' : 'clip renders'} left today`;

  return (
    <div
      data-testid="daily-render-quota"
      title={`Daily AI allowance: ${quota.usedToday.toLocaleString()} / ${quota.dailyBudget.toLocaleString()} units used (${quota.assembliesRemaining} assemblies remaining). ${quota.resetHint}.`}
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold',
        toneClass,
      )}
    >
      <Gauge size={13} weight="bold" />
      <span>
        {clipsText} · {quota.resetHint}
      </span>
    </div>
  );
}

export default function VideoStudio({
  body,
  title,
  platform,
  brand,
  showToast,
  user,
  onVideoSaved,
  isCurrentOwner,
  storyboard,
  onStoryboardChange,
  onOpenScenePlanner,
  projectId,
}: VideoStudioProps) {
  const [showSettings, setShowSettings] = useState(false);
  const [quotaSummary, setQuotaSummary] = useState<RenderQuotaSummary | null>(null);

  const latestQuota = useRef(0);
  const refreshQuota = useCallback(async () => {
    const ticket = ++latestQuota.current;
    if (!user?.uid) return;
    try {
      const payload = await authorizedFetch('/api/quota/today');
      if (ticket === latestQuota.current && isQuotaTodayPayload(payload)) {
        setQuotaSummary(computeRenderQuotaSummary(payload));
      }
    } catch {
      // Non-blocking UI hint: never interrupt studio work if quota check fails.
    }
  }, [user?.uid]);

  const videoGen = useVideoGeneration({
    body,
    title,
    platform,
    brand,
    user,
    showToast,
    onVideoSaved,
    isCurrentOwner,
  });

  const sceneClips = useSceneClipGeneration({
    storyboard: storyboard ?? null,
    onStoryboardChange,
    user,
    projectId,
    isCurrentOwner,
    showToast,
  });

  const finalAssembly = useFinalAssembly({
    storyboard: storyboard ?? null,
    onStoryboardChange,
    user,
    projectId,
    isCurrentOwner,
    showToast,
  });

  const activeSceneJobs = Object.keys(sceneClips.sceneClipProgress || {}).length;
  const isAssembling = Boolean(finalAssembly.assemblyProgress);

  useEffect(() => {
    setQuotaSummary(null);
    const refresh = () => void refreshQuota();
    window.addEventListener('focus', refresh);
    return () => {
      latestQuota.current++;
      window.removeEventListener('focus', refresh);
    };
  }, [refreshQuota]);
  useEffect(() => {
    void refreshQuota();
  }, [refreshQuota, videoGen.isVideoGenerating, activeSceneJobs, isAssembling]);

  return (
    <div className="space-y-4 w-full">
      {user?.uid && <PhoneLibrary key={user.uid} uid={user.uid} current={isCurrentOwner} />}
      <StoryboardPanel
        key={JSON.stringify([user?.uid, projectId])}
        storyboard={storyboard}
        onStoryboardChange={onStoryboardChange}
        onOpenScenePlanner={onOpenScenePlanner}
        onGenerateSceneClip={user?.uid && projectId ? sceneClips.generateSceneClip : undefined}
        sceneClipProgress={sceneClips.sceneClipProgress}
        onAssembleFinalVideo={user?.uid && projectId ? finalAssembly.assembleFinalVideo : undefined}
        assemblyProgress={finalAssembly.assemblyProgress}
        quotaSummary={quotaSummary}
        showToast={showToast}
      />

      <div className="flex flex-col gap-4 bg-[var(--bg-tertiary)] p-5 rounded-2xl ios-card">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--separator)] pb-4">
          <div className="flex items-center gap-3">
            <VideoCamera size={24} className="text-[var(--accent)]" weight="fill" />
            <h3 className="font-semibold text-[17px]">Video Studio</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <RenderQuotaBadge quota={quotaSummary} />
            <button
              onClick={() => setShowSettings(!showSettings)}
              className={cn(
                'p-2 rounded-full transition-colors',
                showSettings
                  ? 'bg-[var(--accent)] text-[var(--brand-on-accent)]'
                  : 'bg-[var(--bg-secondary)] text-[var(--label-secondary)] hover:text-[var(--label-primary)]',
              )}
              title="Advanced Settings"
            >
              <Faders size={18} weight="bold" />
            </button>
          </div>
        </div>

        <VideoScriptEditor
          showSettings={showSettings}
          videoStyle={videoGen.videoStyle}
          setVideoStyle={videoGen.setVideoStyle}
          videoAspect={videoGen.videoAspect}
          setVideoAspect={videoGen.setVideoAspect}
          videoLength={videoGen.videoLength}
          setVideoLength={videoGen.setVideoLength}
          avatarGender={videoGen.avatarGender}
          setAvatarGender={videoGen.setAvatarGender}
          avatarClothing={videoGen.avatarClothing}
          setAvatarClothing={videoGen.setAvatarClothing}
          avatarStyle={videoGen.avatarStyle}
          setAvatarStyle={videoGen.setAvatarStyle}
          backgroundStyle={videoGen.backgroundStyle}
          setBackgroundStyle={videoGen.setBackgroundStyle}
          textOverlay={videoGen.textOverlay}
          setTextOverlay={videoGen.setTextOverlay}
          ttsScript={videoGen.ttsScript}
          setTtsScript={videoGen.setTtsScript}
          editedPrompt={videoGen.editedPrompt}
          setEditedPrompt={videoGen.setEditedPrompt}
          isPromptCustomized={videoGen.isPromptCustomized}
          setIsPromptCustomized={videoGen.setIsPromptCustomized}
        />

        <div className="flex justify-end pt-2">
          <input
            type="file"
            ref={videoGen.fileInputRef}
            onChange={videoGen.handleFileUpload}
            accept="video/*"
            className="hidden"
          />
          <button
            onClick={videoGen.handleGenerateVideo}
            disabled={
              videoGen.isVideoGenerating ||
              (videoGen.videoStyle !== 'upload' && quotaSummary?.clipsRemaining === 0)
            }
            className="ios-button ios-button-tinted w-full md:w-auto"
          >
            {videoGen.isVideoGenerating ? (
              <Loader2 size={17} className="animate-spin mr-2 inline-block" />
            ) : (
              <VideoCamera size={17} strokeWidth={1.5} className="mr-2 inline-block" />
            )}
            <span>{videoGen.videoStyle === 'upload' ? 'Upload Video' : 'Generate video'}</span>
          </button>
        </div>
      </div>

      <VideoGenerationPlayer
        videoUrl={videoGen.videoUrl}
        isVideoGenerating={videoGen.isVideoGenerating}
        videoAspect={videoGen.videoAspect}
        videoGenerationProgress={videoGen.videoGenerationProgress}
        videoProgressPercent={videoGen.videoProgressPercent}
        videoElapsedSeconds={videoGen.videoElapsedSeconds}
      />
    </div>
  );
}
