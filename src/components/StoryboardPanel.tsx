import React from 'react';
import { FilmScript, Clock, ArrowRight } from '@phosphor-icons/react';
import { storyboardTotalSeconds, updateScenePrompt, type Storyboard } from './studio/storyboard';

interface StoryboardPanelProps {
  storyboard?: Storyboard | null;
  /** Called with the updated storyboard when a scene prompt is edited. */
  onStoryboardChange?: (storyboard: Storyboard) => void;
  /** Switches the studio to the Scene Planner (empty-state action). */
  onOpenScenePlanner?: () => void;
}

export default function StoryboardPanel({
  storyboard,
  onStoryboardChange,
  onOpenScenePlanner,
}: StoryboardPanelProps) {
  const scenes = storyboard?.scenes ?? [];

  return (
    <div className="flex flex-col gap-4 bg-[var(--bg-tertiary)] p-5 rounded-2xl ios-card">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--separator)] pb-4">
        <div className="flex items-center gap-3">
          <FilmScript size={24} className="text-[var(--accent)]" weight="fill" />
          <h3 className="font-semibold text-[17px]">Storyboard</h3>
        </div>
        {storyboard && scenes.length > 0 && (
          <span className="text-[12px] font-medium text-[var(--label-tertiary)]">
            {scenes.length} {scenes.length === 1 ? 'scene' : 'scenes'} ·{' '}
            {storyboardTotalSeconds(storyboard)}s total
          </span>
        )}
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
                <span className="text-[11px] font-semibold text-[var(--label-tertiary)] flex items-center gap-1">
                  <Clock size={12} /> {scene.seconds}s
                </span>
              </div>

              {scene.narration && (
                <p className="text-[13px] font-medium text-[var(--label-primary)] leading-relaxed italic bg-[var(--bg-tertiary)]/50 p-2.5 rounded-lg border border-[var(--separator)]/50">
                  "{scene.narration}"
                </p>
              )}

              <div>
                <label
                  htmlFor={`scene-prompt-${scene.id}`}
                  className="text-[10px] font-bold uppercase tracking-wider text-[var(--label-tertiary)] block mb-1"
                >
                  Video prompt
                </label>
                <textarea
                  id={`scene-prompt-${scene.id}`}
                  value={scene.videoPrompt}
                  readOnly={!onStoryboardChange}
                  onChange={(e) =>
                    onStoryboardChange?.(updateScenePrompt(storyboard, scene.id, e.target.value))
                  }
                  rows={2}
                  placeholder="Describe what this scene should look like on screen..."
                  className="w-full bg-[var(--bg-tertiary)] border border-[var(--separator)] rounded-xl p-2.5 text-[13px] font-medium text-[var(--label-primary)] outline-none focus:border-[var(--accent)] resize-none"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
