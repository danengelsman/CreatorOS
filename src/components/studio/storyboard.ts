// Storyboard — the saved, per-scene form of a Scene Planner plan.
//
// Stage 2 of the Video Studio redesign: when the Scene Planner generates a
// plan, it is converted once into this flat, ordered scene list and persisted
// on the project document at `data.storyboard`, so the Video Studio tab can
// show it. Stage 3 adds the per-scene clip state (generation status plus the
// Firebase Storage location of the rendered clip) to the same shape. Stage 4
// adds the storyboard-level final-video state (the state of the "Assemble
// final video" stitch of the ready scene clips, plus where the assembled
// MP4 lives) alongside the scenes. This module is pure helpers only — no
// React, no I/O — so it is unit-testable.

/** Lifecycle of one scene's generated clip (Video Studio Stage 3). */
export type SceneClipStatus = 'none' | 'generating' | 'ready' | 'failed';

export interface StoryboardScene {
  /** 'scene-1', 'scene-2', ... assigned by flattened order across sections. */
  id: string;
  sectionType: string;
  sectionLabel: string;
  narration: string;
  /** Estimated clip length, clamped to the render model's real 1–10s range. */
  seconds: number;
  /** Editable prompt for the scene's clip; derived from the beat's visual. */
  videoPrompt: string;
  /** The planner beat's visual type (stock_video, title_card, ai_image, ...). */
  visualType: string;
  /** Kept so the Scene Planner can faithfully re-render a restored plan. */
  stockQuery: string;
  onScreenText: string;
  /**
   * Stage 3 clip state. Always present after normalization; Stage 2
   * storyboards stored without these fields read back as 'none' with empty
   * strings, so no version bump or migration is needed.
   */
  clipStatus: SceneClipStatus;
  /** Firebase Storage path of the rendered clip ('' until ready). */
  clipStoragePath: string;
  /** Download URL for the rendered clip ('' until ready). */
  clipUrl: string;
  /** Plain-language reason the last generation failed ('' unless failed). */
  clipError: string;
  /** ISO timestamp of the last clip-state change ('' until first change). */
  clipUpdatedAt: string;
}

/** The clip fields of a scene that has never been generated. */
export const EMPTY_CLIP_FIELDS = {
  clipStatus: 'none' as SceneClipStatus,
  clipStoragePath: '',
  clipUrl: '',
  clipError: '',
  clipUpdatedAt: '',
};

/** Shown when a stored 'generating' state is read back after the fact. */
export const CLIP_INTERRUPTED_ERROR =
  'Tracking stopped. The render may still finish. Starting again can use more credits.';

const CLIP_STATUSES: readonly SceneClipStatus[] = ['none', 'generating', 'ready', 'failed'];

function isSceneClipStatus(value: unknown): value is SceneClipStatus {
  return typeof value === 'string' && (CLIP_STATUSES as readonly string[]).includes(value);
}

/**
 * Coerce a stored scene's clip fields into a valid clip state. Missing or
 * malformed fields degrade to EMPTY_CLIP_FIELDS (Stage 2 compatibility). A
 * persisted 'generating' can only mean the page went away mid-render — the
 * job is not tracked anywhere — so it reads back as 'failed' with an
 * interruption reason (keeping any stored error text when present).
 */
export function normalizeSceneClip(scene: Record<string, unknown>): {
  clipStatus: SceneClipStatus;
  clipStoragePath: string;
  clipUrl: string;
  clipError: string;
  clipUpdatedAt: string;
} {
  const status = isSceneClipStatus(scene.clipStatus) ? scene.clipStatus : 'none';
  const clipError = typeof scene.clipError === 'string' ? scene.clipError : '';
  if (status === 'generating') {
    return {
      clipStatus: 'failed',
      clipStoragePath: typeof scene.clipStoragePath === 'string' ? scene.clipStoragePath : '',
      clipUrl: typeof scene.clipUrl === 'string' ? scene.clipUrl : '',
      clipError: clipError || CLIP_INTERRUPTED_ERROR,
      clipUpdatedAt: typeof scene.clipUpdatedAt === 'string' ? scene.clipUpdatedAt : '',
    };
  }
  return {
    clipStatus: status,
    clipStoragePath: typeof scene.clipStoragePath === 'string' ? scene.clipStoragePath : '',
    clipUrl: typeof scene.clipUrl === 'string' ? scene.clipUrl : '',
    clipError,
    clipUpdatedAt: typeof scene.clipUpdatedAt === 'string' ? scene.clipUpdatedAt : '',
  };
}

/** Lifecycle of the assembled final video (Video Studio Stage 4). */
export type FinalVideoStatus = 'none' | 'assembling' | 'ready' | 'failed';

export interface Storyboard {
  version: 1;
  /** ISO timestamp of the last conversion or prompt edit. */
  updatedAt: string;
  workingTitle: string;
  aspectRatio: string;
  scenes: StoryboardScene[];
  /**
   * Stage 4 final-video state. Always present after normalization; Stage
   * 2/3 storyboards stored without these fields read back as 'none' with
   * empty values, so no version bump or migration is needed.
   */
  finalClipStatus: FinalVideoStatus;
  /** Firebase Storage path of the assembled video ('' until ready). */
  finalVideoPath: string;
  /** Download URL for the assembled video ('' until ready). */
  finalVideoUrl: string;
  /** Plain-language reason the last assembly failed ('' unless failed). */
  finalVideoError: string;
  /** ISO timestamp of the last successful assembly ('' until ready). */
  finalAssembledAt: string;
  /** Ids of the scenes whose clips went into the assembled video, in order. */
  finalSceneIds: string[];
}

/** The final-video fields of a storyboard that was never assembled. */
export const EMPTY_FINAL_FIELDS = {
  finalClipStatus: 'none' as FinalVideoStatus,
  finalVideoPath: '',
  finalVideoUrl: '',
  finalVideoError: '',
  finalAssembledAt: '',
  finalSceneIds: [] as string[],
};

/** Shown when a stored 'assembling' state is read back after the fact. */
export const FINAL_INTERRUPTED_ERROR =
  'Tracking stopped. The assembly may still finish. Starting again can use more credits.';

const FINAL_STATUSES: readonly FinalVideoStatus[] = ['none', 'assembling', 'ready', 'failed'];

function isFinalVideoStatus(value: unknown): value is FinalVideoStatus {
  return typeof value === 'string' && (FINAL_STATUSES as readonly string[]).includes(value);
}

/**
 * Coerce a stored storyboard's final-video fields into a valid state.
 * Missing or malformed fields degrade to EMPTY_FINAL_FIELDS (Stage 2/3
 * compatibility). A persisted 'assembling' can only mean the page went
 * away mid-assembly — the job is not tracked anywhere — so it reads back
 * as 'failed' with an interruption reason (keeping any stored error text
 * when present), exactly like a scene clip's 'generating'.
 */
export function normalizeStoryboardFinal(raw: Record<string, unknown>): {
  finalClipStatus: FinalVideoStatus;
  finalVideoPath: string;
  finalVideoUrl: string;
  finalVideoError: string;
  finalAssembledAt: string;
  finalSceneIds: string[];
} {
  const status = isFinalVideoStatus(raw.finalClipStatus) ? raw.finalClipStatus : 'none';
  const finalVideoError = typeof raw.finalVideoError === 'string' ? raw.finalVideoError : '';
  const fields = {
    finalVideoPath: typeof raw.finalVideoPath === 'string' ? raw.finalVideoPath : '',
    finalVideoUrl: typeof raw.finalVideoUrl === 'string' ? raw.finalVideoUrl : '',
    finalAssembledAt: typeof raw.finalAssembledAt === 'string' ? raw.finalAssembledAt : '',
    finalSceneIds: Array.isArray(raw.finalSceneIds)
      ? raw.finalSceneIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
      : [],
  };
  if (status === 'assembling') {
    return {
      finalClipStatus: 'failed',
      ...fields,
      finalVideoError: finalVideoError || FINAL_INTERRUPTED_ERROR,
    };
  }
  return { finalClipStatus: status, ...fields, finalVideoError };
}

export const MIN_SCENE_SECONDS = 1;
export const MAX_SCENE_SECONDS = 10;
export const DEFAULT_SCENE_SECONDS = 5;

/** Clamp a planner beat's estimated seconds into the render model's range. */
export function clampSceneSeconds(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_SCENE_SECONDS;
  return Math.min(MAX_SCENE_SECONDS, Math.max(MIN_SCENE_SECONDS, Math.round(value)));
}

function nonEmptyString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Prompt derivation rule for one beat, in order:
 * 1. the beat's `visual.ai_image_prompt` when non-empty — it is already a
 *    descriptive visual prompt, the closest thing to a video prompt;
 * 2. otherwise the beat's `visual.stock_query` when non-empty — a visual
 *    search phrase still describes what should be on screen;
 * 3. otherwise the beat's narration — the spoken line is the last-resort
 *    description of what the scene is about.
 */
export function deriveVideoPrompt(beat: any): string {
  const aiPrompt = nonEmptyString(beat?.visual?.ai_image_prompt);
  if (aiPrompt) return aiPrompt;
  const stockQuery = nonEmptyString(beat?.visual?.stock_query);
  if (stockQuery) return stockQuery;
  return nonEmptyString(beat?.narration);
}

/**
 * Convert an unwrapped Scene Planner `video_plan` object into a Storyboard.
 * Sections are flattened in order; scene ids are assigned by that order.
 * Returns null when the plan has no beats at all (nothing worth saving).
 */
export function storyboardFromScenePlan(plan: any, now: Date = new Date()): Storyboard | null {
  if (!plan || !Array.isArray(plan.sections)) return null;
  const scenes: StoryboardScene[] = [];
  for (const section of plan.sections) {
    if (!section || !Array.isArray(section.beats)) continue;
    for (const beat of section.beats) {
      if (!beat) continue;
      scenes.push({
        id: `scene-${scenes.length + 1}`,
        sectionType: typeof section.section_type === 'string' ? section.section_type : '',
        sectionLabel:
          typeof section.section_label === 'string'
            ? section.section_label
            : typeof section.section_type === 'string'
              ? section.section_type
              : '',
        narration: typeof beat.narration === 'string' ? beat.narration : '',
        seconds: clampSceneSeconds(beat.est_seconds),
        videoPrompt: deriveVideoPrompt(beat),
        visualType: typeof beat.visual?.type === 'string' ? beat.visual.type : '',
        stockQuery: typeof beat.visual?.stock_query === 'string' ? beat.visual.stock_query : '',
        onScreenText: typeof beat.on_screen_text === 'string' ? beat.on_screen_text : '',
        ...EMPTY_CLIP_FIELDS,
      });
    }
  }
  if (scenes.length === 0) return null;
  return {
    version: 1,
    updatedAt: now.toISOString(),
    workingTitle: typeof plan.working_title === 'string' ? plan.working_title : '',
    aspectRatio: typeof plan.aspect_ratio === 'string' ? plan.aspect_ratio : '',
    scenes,
    ...EMPTY_FINAL_FIELDS,
    finalSceneIds: [],
  };
}

/**
 * Validate/coerce a value read back from a project document into a
 * Storyboard. Returns null for anything that is not a recognizable v1
 * storyboard with at least one scene, so corrupt or legacy data degrades to
 * the Video Studio's empty state instead of breaking the tab.
 */
export function normalizeStoryboard(value: unknown): Storyboard | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  if (raw.version !== 1 || !Array.isArray(raw.scenes)) return null;
  const scenes: StoryboardScene[] = [];
  raw.scenes.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') return;
    const scene = entry as Record<string, unknown>;
    scenes.push({
      id: typeof scene.id === 'string' && scene.id ? scene.id : `scene-${index + 1}`,
      sectionType: typeof scene.sectionType === 'string' ? scene.sectionType : '',
      sectionLabel: typeof scene.sectionLabel === 'string' ? scene.sectionLabel : '',
      narration: typeof scene.narration === 'string' ? scene.narration : '',
      seconds: clampSceneSeconds(scene.seconds),
      videoPrompt: typeof scene.videoPrompt === 'string' ? scene.videoPrompt : '',
      visualType: typeof scene.visualType === 'string' ? scene.visualType : '',
      stockQuery: typeof scene.stockQuery === 'string' ? scene.stockQuery : '',
      onScreenText: typeof scene.onScreenText === 'string' ? scene.onScreenText : '',
      ...normalizeSceneClip(scene),
    });
  });
  if (scenes.length === 0) return null;
  return {
    version: 1,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
    workingTitle: typeof raw.workingTitle === 'string' ? raw.workingTitle : '',
    aspectRatio: typeof raw.aspectRatio === 'string' ? raw.aspectRatio : '',
    scenes,
    ...normalizeStoryboardFinal(raw),
  };
}

/** Read a project's saved storyboard (undefined-safe) in normalized form. */
export function storyboardFromProject(project: any): Storyboard | null {
  return normalizeStoryboard(project?.data?.storyboard);
}

/** Structural equality for dirtiness checks; `updatedAt` is ignored. */
export function sameStoryboard(a: Storyboard | null, b: Storyboard | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const strip = (sb: Storyboard) => ({ ...sb, updatedAt: '' });
  return JSON.stringify(strip(a)) === JSON.stringify(strip(b));
}

/**
 * The storyboard a blocked save is holding for its next attempt (the
 * storyboardOverrideRef in ContentStudio) must track later edits: while a
 * value is held, an edit replaces the held copy, so the save that eventually
 * runs stores the edited storyboard rather than the pre-edit one. When
 * nothing is held, an edit leaves it unset so the next save reads live
 * state instead.
 */
export function heldStoryboardAfterEdit(
  held: Storyboard | null | undefined,
  next: Storyboard | null,
): Storyboard | null | undefined {
  return held === undefined ? undefined : next;
}

/** Return a copy of the storyboard with one scene's prompt replaced. */
export function updateScenePrompt(
  storyboard: Storyboard,
  sceneId: string,
  videoPrompt: string,
  now: Date = new Date(),
): Storyboard {
  if (!storyboard.scenes.some((scene) => scene.id === sceneId)) return storyboard;
  return {
    ...storyboard,
    updatedAt: now.toISOString(),
    scenes: storyboard.scenes.map((scene) =>
      scene.id === sceneId ? { ...scene, videoPrompt } : scene,
    ),
  };
}

/** The patch shape accepted by updateSceneClip (clip fields only). */
export type SceneClipPatch = Partial<{
  seconds: number;
  clipStatus: SceneClipStatus;
  clipStoragePath: string;
  clipUrl: string;
  clipError: string;
}>;

/**
 * Return a copy of the storyboard with one scene's clip fields merged with
 * the patch and the clip/storyboard timestamps bumped. Fields absent from
 * the patch keep their current values, so a status-only transition never
 * wipes a stored path/URL. Unknown scene ids return the storyboard as-is.
 */
export function updateSceneClip(
  storyboard: Storyboard,
  sceneId: string,
  patch: SceneClipPatch,
  now: Date = new Date(),
): Storyboard {
  if (!storyboard.scenes.some((scene) => scene.id === sceneId)) return storyboard;
  const iso = now.toISOString();
  return {
    ...storyboard,
    updatedAt: iso,
    scenes: storyboard.scenes.map((scene) =>
      scene.id === sceneId ? { ...scene, ...patch, clipUpdatedAt: iso } : scene,
    ),
  };
}

/**
 * Firebase Storage path for a scene's rendered clip. Clips live under the
 * owner's own folder — `videos/{uid}/{projectId}/{sceneId}.mp4` — which is
 * exactly the path the storage rules grant to that authenticated user.
 */
export function sceneClipStoragePath(uid: string, projectId: string, sceneId: string): string {
  return `videos/${uid}/${projectId}/${sceneId}.mp4`;
}

/**
 * Firebase Storage path for the assembled final video. It sits beside the
 * scene clips under the owner's own folder — `videos/{uid}/{projectId}/
 * final.mp4` — so the same storage rule that grants the clips covers it.
 */
export function finalVideoStoragePath(uid: string, projectId: string): string {
  return `videos/${uid}/${projectId}/final.mp4`;
}

/** Scenes whose clips can go into the final video, in storyboard order. */
export function readyClipScenes(storyboard: Storyboard): StoryboardScene[] {
  return storyboard.scenes.filter((scene) => scene.clipStatus === 'ready' && scene.clipUrl);
}

export interface AssembleEligibility {
  /** Scenes with a finished clip, ready to stitch. */
  readyCount: number;
  /** Scenes without a finished clip; assembly leaves them out. */
  missingCount: number;
  /** Assembly needs at least two clips to be worth stitching. */
  canAssemble: boolean;
}

/** Whether the storyboard can be assembled yet, and what is still missing. */
export function assembleEligibility(storyboard: Storyboard): AssembleEligibility {
  const readyCount = readyClipScenes(storyboard).length;
  return {
    readyCount,
    missingCount: storyboard.scenes.length - readyCount,
    canAssemble: readyCount >= 2,
  };
}

/** The patch shape accepted by updateStoryboardFinal (final-video fields only). */
export type StoryboardFinalPatch = Partial<{
  finalClipStatus: FinalVideoStatus;
  finalVideoPath: string;
  finalVideoUrl: string;
  finalVideoError: string;
  finalAssembledAt: string;
  finalSceneIds: string[];
}>;

/**
 * Return a copy of the storyboard with its final-video fields merged with
 * the patch and the storyboard timestamp bumped. Fields absent from the
 * patch keep their current values, so a status-only transition never wipes
 * a stored path/URL — the same contract as updateSceneClip.
 */
export function updateStoryboardFinal(
  storyboard: Storyboard,
  patch: StoryboardFinalPatch,
  now: Date = new Date(),
): Storyboard {
  return { ...storyboard, ...patch, updatedAt: now.toISOString() };
}

/**
 * Whether the stored final video no longer matches the scene clips it was
 * assembled from: an included scene was regenerated (or lost its ready
 * clip) after the assembly, or the set of ready scenes changed. The panel
 * uses this to suggest re-assembling; the stored video itself is left
 * untouched until the user does.
 */
export function finalVideoIsStale(storyboard: Storyboard): boolean {
  if (storyboard.finalClipStatus !== 'ready') return false;
  const ready = readyClipScenes(storyboard);
  const readyIds = ready.map((scene) => scene.id);
  if (
    readyIds.length !== storyboard.finalSceneIds.length ||
    readyIds.some((id, index) => id !== storyboard.finalSceneIds[index])
  ) {
    return true;
  }
  return ready.some(
    (scene) => scene.clipUpdatedAt && scene.clipUpdatedAt > storyboard.finalAssembledAt,
  );
}

export function storyboardTotalSeconds(storyboard: Storyboard): number {
  return storyboard.scenes.reduce((total, scene) => total + scene.seconds, 0);
}

/**
 * Rebuild a Scene-Planner-shaped plan from a saved storyboard so the
 * planner can display a restored storyboard with its existing beat cards.
 * Scenes are regrouped into sections by consecutive section runs. The
 * scene's (possibly user-edited) videoPrompt is presented as the beat's AI
 * image prompt, which is the field the planner's cards surface as the
 * visual prompt.
 */
export function scenePlanFromStoryboard(storyboard: Storyboard): any {
  const sections: any[] = [];
  for (const scene of storyboard.scenes) {
    const last = sections[sections.length - 1];
    if (
      !last ||
      last.section_type !== scene.sectionType ||
      last.section_label !== scene.sectionLabel
    ) {
      sections.push({
        section_id: `section-${sections.length + 1}`,
        section_type: scene.sectionType,
        section_label: scene.sectionLabel,
        beats: [],
      });
    }
    const beats = sections[sections.length - 1].beats;
    beats.push({
      beat_id: scene.id.replace('scene-', ''),
      narration: scene.narration,
      est_seconds: scene.seconds,
      visual: {
        type: scene.visualType,
        stock_query: scene.stockQuery,
        ai_image_prompt: scene.videoPrompt,
      },
      ...(scene.onScreenText ? { on_screen_text: scene.onScreenText } : {}),
    });
  }
  return {
    working_title: storyboard.workingTitle,
    aspect_ratio: storyboard.aspectRatio,
    target_length_seconds_estimate: storyboardTotalSeconds(storyboard),
    sections,
  };
}
