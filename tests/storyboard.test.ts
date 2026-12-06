import { describe, expect, it } from 'vitest';
import {
  CLIP_INTERRUPTED_ERROR,
  FINAL_INTERRUPTED_ERROR,
  assembleEligibility,
  clampSceneSeconds,
  deriveVideoPrompt,
  finalVideoIsStale,
  finalVideoStoragePath,
  heldStoryboardAfterEdit,
  normalizeSceneClip,
  normalizeStoryboard,
  readyClipScenes,
  sameStoryboard,
  sceneClipStoragePath,
  scenePlanFromStoryboard,
  storyboardFromProject,
  storyboardFromScenePlan,
  storyboardTotalSeconds,
  updateSceneClip,
  updateScenePrompt,
  updateStoryboardFinal,
  type Storyboard,
} from '../src/components/studio/storyboard';

const NOW = new Date('2026-12-05T12:00:00.000Z');

function samplePlan() {
  return {
    working_title: 'My Video',
    aspect_ratio: '16:9',
    target_length_seconds_estimate: 21,
    length_flag: 'ok',
    sections: [
      {
        section_id: 's1',
        section_type: 'hook',
        section_label: 'The Hook',
        beats: [
          {
            beat_id: '1',
            narration: 'You will not believe this opener.',
            est_seconds: 6,
            visual: {
              type: 'ai_image',
              stock_query: 'surprised creator at desk',
              ai_image_prompt: 'A creator gasping at a glowing monitor, cinematic light',
            },
          },
          {
            beat_id: '2',
            narration: 'Here is the problem nobody talks about.',
            est_seconds: 25,
            visual: {
              type: 'stock_video',
              stock_query: 'cluttered desk overhead',
              ai_image_prompt: '',
            },
          },
        ],
      },
      {
        section_id: 's2',
        section_type: 'outro',
        section_label: 'Wrap Up',
        beats: [
          {
            beat_id: '3',
            narration: 'Subscribe for the next one.',
            est_seconds: 0,
            visual: { type: 'title_card', stock_query: '', ai_image_prompt: '   ' },
            on_screen_text: 'Subscribe!',
          },
        ],
      },
    ],
  };
}

describe('clampSceneSeconds', () => {
  it('keeps in-range values and rounds fractions', () => {
    expect(clampSceneSeconds(5)).toBe(5);
    expect(clampSceneSeconds(7.6)).toBe(8);
    expect(clampSceneSeconds(1)).toBe(1);
    expect(clampSceneSeconds(10)).toBe(10);
  });

  it('clamps into the render model range of 1-10 seconds', () => {
    expect(clampSceneSeconds(0)).toBe(1);
    expect(clampSceneSeconds(-4)).toBe(1);
    expect(clampSceneSeconds(25)).toBe(10);
  });

  it('defaults missing or non-numeric values to 5 seconds', () => {
    expect(clampSceneSeconds(undefined)).toBe(5);
    expect(clampSceneSeconds(null)).toBe(5);
    expect(clampSceneSeconds('8')).toBe(5);
    expect(clampSceneSeconds(Number.NaN)).toBe(5);
  });
});

describe('deriveVideoPrompt', () => {
  it('prefers the AI image prompt when present', () => {
    expect(
      deriveVideoPrompt({
        narration: 'Narration text',
        visual: { ai_image_prompt: 'AI prompt', stock_query: 'stock query' },
      }),
    ).toBe('AI prompt');
  });

  it('falls back to the stock query when the AI prompt is blank', () => {
    expect(
      deriveVideoPrompt({
        narration: 'Narration text',
        visual: { ai_image_prompt: '   ', stock_query: 'stock query' },
      }),
    ).toBe('stock query');
  });

  it('falls back to the narration when both visual prompts are blank', () => {
    expect(
      deriveVideoPrompt({
        narration: 'Narration text',
        visual: { ai_image_prompt: '', stock_query: '' },
      }),
    ).toBe('Narration text');
  });

  it('tolerates a missing visual object entirely', () => {
    expect(deriveVideoPrompt({ narration: 'Narration text' })).toBe('Narration text');
    expect(deriveVideoPrompt(null)).toBe('');
    expect(deriveVideoPrompt(undefined)).toBe('');
  });
});

describe('storyboardFromScenePlan', () => {
  it('flattens sections into scenes in order with sequential ids', () => {
    const sb = storyboardFromScenePlan(samplePlan(), NOW);
    expect(sb).not.toBeNull();
    expect(sb!.version).toBe(1);
    expect(sb!.updatedAt).toBe(NOW.toISOString());
    expect(sb!.workingTitle).toBe('My Video');
    expect(sb!.aspectRatio).toBe('16:9');
    expect(sb!.scenes.map((s) => s.id)).toEqual(['scene-1', 'scene-2', 'scene-3']);
    expect(sb!.scenes.map((s) => s.narration)).toEqual([
      'You will not believe this opener.',
      'Here is the problem nobody talks about.',
      'Subscribe for the next one.',
    ]);
    expect(sb!.scenes[0].sectionLabel).toBe('The Hook');
    expect(sb!.scenes[2].sectionType).toBe('outro');
  });

  it('derives each scene prompt and clamps its seconds', () => {
    const sb = storyboardFromScenePlan(samplePlan(), NOW)!;
    expect(sb.scenes[0].videoPrompt).toBe(
      'A creator gasping at a glowing monitor, cinematic light',
    );
    expect(sb.scenes[0].seconds).toBe(6);
    expect(sb.scenes[1].videoPrompt).toBe('cluttered desk overhead');
    expect(sb.scenes[1].seconds).toBe(10);
    expect(sb.scenes[2].videoPrompt).toBe('Subscribe for the next one.');
    expect(sb.scenes[2].seconds).toBe(1);
    expect(sb.scenes[2].onScreenText).toBe('Subscribe!');
    expect(storyboardTotalSeconds(sb)).toBe(17);
  });

  it('returns null for plans without any beats', () => {
    expect(storyboardFromScenePlan(null, NOW)).toBeNull();
    expect(storyboardFromScenePlan({}, NOW)).toBeNull();
    expect(storyboardFromScenePlan({ sections: [] }, NOW)).toBeNull();
    expect(storyboardFromScenePlan({ sections: [{ beats: [] }] }, NOW)).toBeNull();
  });
});

describe('normalizeStoryboard / storyboardFromProject', () => {
  it('round-trips a storyboard stored on a project document', () => {
    const sb = storyboardFromScenePlan(samplePlan(), NOW)!;
    const project = {
      data: { title: 'T', body: 'B', platform: 'youtube', score: 0, storyboard: sb },
    };
    expect(storyboardFromProject(project)).toEqual(sb);
  });

  it('rejects missing, wrong-version, or scene-less values', () => {
    expect(storyboardFromProject(null)).toBeNull();
    expect(storyboardFromProject({})).toBeNull();
    expect(storyboardFromProject({ data: {} })).toBeNull();
    expect(normalizeStoryboard('nope')).toBeNull();
    expect(normalizeStoryboard({ version: 2, scenes: [{ narration: 'x' }] })).toBeNull();
    expect(normalizeStoryboard({ version: 1, scenes: [] })).toBeNull();
    expect(normalizeStoryboard({ version: 1, scenes: [null, 42] })).toBeNull();
  });

  it('coerces partial scene data instead of dropping the board', () => {
    const sb = normalizeStoryboard({
      version: 1,
      scenes: [{ narration: 'Only narration', seconds: 99 }],
    });
    expect(sb).not.toBeNull();
    expect(sb!.scenes).toHaveLength(1);
    expect(sb!.scenes[0].id).toBe('scene-1');
    expect(sb!.scenes[0].seconds).toBe(10);
    expect(sb!.scenes[0].videoPrompt).toBe('');
  });
});

describe('sameStoryboard', () => {
  it('ignores updatedAt but catches real edits', () => {
    const sb = storyboardFromScenePlan(samplePlan(), NOW)!;
    const later: Storyboard = { ...sb, updatedAt: '2027-01-01T00:00:00.000Z' };
    expect(sameStoryboard(sb, later)).toBe(true);
    expect(sameStoryboard(sb, null)).toBe(false);
    expect(sameStoryboard(null, null)).toBe(true);
    const edited = updateScenePrompt(sb, 'scene-1', 'A different prompt', NOW);
    expect(sameStoryboard(sb, edited)).toBe(false);
  });
});

describe('updateScenePrompt', () => {
  it('replaces one prompt immutably and refreshes updatedAt', () => {
    const sb = storyboardFromScenePlan(samplePlan(), NOW)!;
    const edited = updateScenePrompt(
      sb,
      'scene-2',
      'New prompt',
      new Date('2026-12-06T00:00:00.000Z'),
    );
    expect(edited).not.toBe(sb);
    expect(edited.scenes[1].videoPrompt).toBe('New prompt');
    expect(edited.scenes[0].videoPrompt).toBe(sb.scenes[0].videoPrompt);
    expect(edited.updatedAt).toBe('2026-12-06T00:00:00.000Z');
    expect(sb.scenes[1].videoPrompt).toBe('cluttered desk overhead');
  });

  it('returns the same storyboard for an unknown scene id', () => {
    const sb = storyboardFromScenePlan(samplePlan(), NOW)!;
    expect(updateScenePrompt(sb, 'scene-99', 'Nope', NOW)).toBe(sb);
  });
});

describe('scenePlanFromStoryboard', () => {
  it('regroups scenes into sections and restores beat fields', () => {
    const sb = storyboardFromScenePlan(samplePlan(), NOW)!;
    const plan = scenePlanFromStoryboard(sb);
    expect(plan.working_title).toBe('My Video');
    expect(plan.target_length_seconds_estimate).toBe(17);
    expect(plan.sections).toHaveLength(2);
    expect(plan.sections[0].section_label).toBe('The Hook');
    expect(plan.sections[0].beats).toHaveLength(2);
    expect(plan.sections[0].beats[0].beat_id).toBe('1');
    expect(plan.sections[0].beats[0].visual.ai_image_prompt).toBe(sb.scenes[0].videoPrompt);
    expect(plan.sections[0].beats[0].visual.stock_query).toBe('surprised creator at desk');
    expect(plan.sections[1].beats[0].on_screen_text).toBe('Subscribe!');
  });

  it('shows user prompt edits when the plan is restored', () => {
    const sb = storyboardFromScenePlan(samplePlan(), NOW)!;
    const edited = updateScenePrompt(sb, 'scene-1', 'Edited by the user', NOW);
    const plan = scenePlanFromStoryboard(edited);
    expect(plan.sections[0].beats[0].visual.ai_image_prompt).toBe('Edited by the user');
  });
});

describe('Stage 3 scene clip fields', () => {
  it('new scenes from a plan start with an empty clip state', () => {
    const sb = storyboardFromScenePlan(samplePlan(), NOW)!;
    for (const scene of sb.scenes) {
      expect(scene.clipStatus).toBe('none');
      expect(scene.clipStoragePath).toBe('');
      expect(scene.clipUrl).toBe('');
      expect(scene.clipError).toBe('');
      expect(scene.clipUpdatedAt).toBe('');
    }
  });

  it('reads Stage 2 storyboards (no clip fields) back as never generated', () => {
    const sb = normalizeStoryboard({
      version: 1,
      updatedAt: NOW.toISOString(),
      workingTitle: 'Legacy',
      aspectRatio: '16:9',
      scenes: [
        {
          id: 'scene-1',
          sectionType: 'hook',
          sectionLabel: 'The Hook',
          narration: 'Opener.',
          seconds: 6,
          videoPrompt: 'A prompt',
          visualType: 'ai_image',
          stockQuery: 'query',
          onScreenText: '',
        },
      ],
    });
    expect(sb).not.toBeNull();
    expect(sb!.scenes[0].clipStatus).toBe('none');
    expect(sb!.scenes[0].clipUrl).toBe('');
  });

  it('round-trips a ready clip through storage on the project', () => {
    const sb = storyboardFromScenePlan(samplePlan(), NOW)!;
    const ready = updateSceneClip(
      sb,
      'scene-1',
      {
        clipStatus: 'ready',
        clipStoragePath: 'videos/u1/p1/scene-1.mp4',
        clipUrl: 'https://example.com/scene-1.mp4',
      },
      NOW,
    );
    const restored = storyboardFromProject({ data: { storyboard: ready } });
    expect(restored).toEqual(ready);
    expect(restored!.scenes[0].clipStatus).toBe('ready');
    expect(restored!.scenes[0].clipUrl).toBe('https://example.com/scene-1.mp4');
  });

  it('coerces a bogus clip status to none and drops non-string fields', () => {
    const clip = normalizeSceneClip({
      clipStatus: 'exploded',
      clipStoragePath: 42,
      clipUrl: null,
      clipError: { nope: true },
      clipUpdatedAt: 7,
    });
    expect(clip).toEqual({
      clipStatus: 'none',
      clipStoragePath: '',
      clipUrl: '',
      clipError: '',
      clipUpdatedAt: '',
    });
  });

  it('reads a persisted generating state back as an interrupted failure', () => {
    const clip = normalizeSceneClip({ clipStatus: 'generating' });
    expect(clip.clipStatus).toBe('failed');
    expect(clip.clipError).toBe(CLIP_INTERRUPTED_ERROR);

    const withError = normalizeSceneClip({
      clipStatus: 'generating',
      clipError: 'Render provider said no.',
      clipStoragePath: 'videos/u1/p1/scene-1.mp4',
    });
    expect(withError.clipStatus).toBe('failed');
    expect(withError.clipError).toBe('Render provider said no.');
    expect(withError.clipStoragePath).toBe('videos/u1/p1/scene-1.mp4');
  });

  it('keeps a failed state and its reason intact', () => {
    const clip = normalizeSceneClip({
      clipStatus: 'failed',
      clipError: 'Rate limit exceeded. Retry after 20s.',
      clipUpdatedAt: NOW.toISOString(),
    });
    expect(clip.clipStatus).toBe('failed');
    expect(clip.clipError).toContain('Rate limit');
    expect(clip.clipUpdatedAt).toBe(NOW.toISOString());
  });
});

describe('updateSceneClip', () => {
  it('merges a patch into one scene only and bumps both timestamps', () => {
    const sb = storyboardFromScenePlan(samplePlan(), NOW)!;
    const later = new Date('2026-12-06T09:30:00.000Z');
    const next = updateSceneClip(sb, 'scene-2', { clipStatus: 'generating' }, later);
    expect(next).not.toBe(sb);
    expect(next.updatedAt).toBe(later.toISOString());
    expect(next.scenes[1].clipStatus).toBe('generating');
    expect(next.scenes[1].clipUpdatedAt).toBe(later.toISOString());
    expect(next.scenes[0].clipStatus).toBe('none');
    expect(next.scenes[2].clipStatus).toBe('none');
    expect(sb.scenes[1].clipStatus).toBe('none');
  });

  it('a status-only patch never wipes the stored path or URL', () => {
    const sb = storyboardFromScenePlan(samplePlan(), NOW)!;
    const ready = updateSceneClip(
      sb,
      'scene-1',
      {
        clipStatus: 'ready',
        clipStoragePath: 'videos/u1/p1/scene-1.mp4',
        clipUrl: 'https://example.com/scene-1.mp4',
      },
      NOW,
    );
    const regenerating = updateSceneClip(ready, 'scene-1', { clipStatus: 'generating' }, NOW);
    expect(regenerating.scenes[0].clipStoragePath).toBe('videos/u1/p1/scene-1.mp4');
    expect(regenerating.scenes[0].clipUrl).toBe('https://example.com/scene-1.mp4');
  });

  it('returns the same storyboard for an unknown scene id', () => {
    const sb = storyboardFromScenePlan(samplePlan(), NOW)!;
    expect(updateSceneClip(sb, 'scene-99', { clipStatus: 'ready' }, NOW)).toBe(sb);
  });

  it('clip transitions make the storyboard dirty under sameStoryboard', () => {
    const sb = storyboardFromScenePlan(samplePlan(), NOW)!;
    const next = updateSceneClip(sb, 'scene-1', { clipStatus: 'failed', clipError: 'x' }, NOW);
    expect(sameStoryboard(sb, next)).toBe(false);
  });
});

describe('sceneClipStoragePath', () => {
  it('builds the per-user, per-project storage path', () => {
    expect(sceneClipStoragePath('uid-1', 'proj-9', 'scene-3')).toBe(
      'videos/uid-1/proj-9/scene-3.mp4',
    );
  });
});

describe('heldStoryboardAfterEdit', () => {
  it('leaves the held copy unset when nothing is held', () => {
    const sb = storyboardFromScenePlan(samplePlan(), NOW)!;
    expect(heldStoryboardAfterEdit(undefined, sb)).toBeUndefined();
    expect(heldStoryboardAfterEdit(undefined, null)).toBeUndefined();
  });

  it('replaces a held copy with the latest edit, so a blocked save stores the edited storyboard', () => {
    const generated = storyboardFromScenePlan(samplePlan(), NOW)!;
    const edited = updateScenePrompt(generated, 'scene-1', 'An edited prompt', NOW);
    expect(heldStoryboardAfterEdit(generated, edited)).toBe(edited);
    expect(heldStoryboardAfterEdit(generated, edited)?.scenes[0].videoPrompt).toBe(
      'An edited prompt',
    );
  });

  it('tracks clip-state writes and storyboard removal while held', () => {
    const generated = storyboardFromScenePlan(samplePlan(), NOW)!;
    const clipped = updateSceneClip(generated, 'scene-1', { clipStatus: 'ready' }, NOW);
    expect(heldStoryboardAfterEdit(generated, clipped)).toBe(clipped);
    expect(heldStoryboardAfterEdit(generated, null)).toBeNull();
    expect(heldStoryboardAfterEdit(null, generated)).toBe(generated);
  });
});

describe('Stage 4 final-video fields', () => {
  function readyBoard(): Storyboard {
    let sb = storyboardFromScenePlan(samplePlan(), NOW)!;
    sb = updateSceneClip(
      sb,
      'scene-1',
      {
        clipStatus: 'ready',
        clipStoragePath: 'videos/u/p/scene-1.mp4',
        clipUrl: 'https://example.com/scene-1.mp4',
      },
      NOW,
    );
    sb = updateSceneClip(
      sb,
      'scene-2',
      {
        clipStatus: 'ready',
        clipStoragePath: 'videos/u/p/scene-2.mp4',
        clipUrl: 'https://example.com/scene-2.mp4',
      },
      NOW,
    );
    return sb;
  }

  it('fresh storyboards start with an untouched final-video state', () => {
    const sb = storyboardFromScenePlan(samplePlan(), NOW)!;
    expect(sb.finalClipStatus).toBe('none');
    expect(sb.finalVideoPath).toBe('');
    expect(sb.finalVideoUrl).toBe('');
    expect(sb.finalVideoError).toBe('');
    expect(sb.finalAssembledAt).toBe('');
    expect(sb.finalSceneIds).toEqual([]);
  });

  it('reads Stage 2/3 storyboards (no final fields) back as never assembled', () => {
    const stored = JSON.parse(JSON.stringify(readyBoard()));
    delete stored.finalClipStatus;
    delete stored.finalVideoPath;
    delete stored.finalVideoUrl;
    delete stored.finalVideoError;
    delete stored.finalAssembledAt;
    delete stored.finalSceneIds;
    const sb = normalizeStoryboard(stored)!;
    expect(sb.finalClipStatus).toBe('none');
    expect(sb.finalVideoUrl).toBe('');
    expect(sb.finalSceneIds).toEqual([]);
    // Scene clip state is untouched by the final-field defaults.
    expect(sb.scenes[0].clipStatus).toBe('ready');
  });

  it("reads a persisted 'assembling' back as failed with the interruption reason", () => {
    const stored = JSON.parse(JSON.stringify(readyBoard()));
    stored.finalClipStatus = 'assembling';
    const sb = normalizeStoryboard(stored)!;
    expect(sb.finalClipStatus).toBe('failed');
    expect(sb.finalVideoError).toBe(FINAL_INTERRUPTED_ERROR);
  });

  it('keeps a stored error when an interrupted assembly had one, and drops malformed scene ids', () => {
    const stored = JSON.parse(JSON.stringify(readyBoard()));
    stored.finalClipStatus = 'assembling';
    stored.finalVideoError = 'provider exploded';
    stored.finalSceneIds = ['scene-1', 42, '', null, 'scene-2'];
    const sb = normalizeStoryboard(stored)!;
    expect(sb.finalVideoError).toBe('provider exploded');
    expect(sb.finalSceneIds).toEqual(['scene-1', 'scene-2']);
  });

  it('coerces an unknown final status to none', () => {
    const stored = JSON.parse(JSON.stringify(readyBoard()));
    stored.finalClipStatus = 'rendering-ish';
    expect(normalizeStoryboard(stored)!.finalClipStatus).toBe('none');
  });

  it('readyClipScenes returns only ready scenes with URLs, in order', () => {
    let sb = readyBoard();
    expect(readyClipScenes(sb).map((s) => s.id)).toEqual(['scene-1', 'scene-2']);
    sb = updateSceneClip(sb, 'scene-1', { clipStatus: 'ready', clipUrl: '' }, NOW);
    expect(readyClipScenes(sb).map((s) => s.id)).toEqual(['scene-2']);
    sb = updateSceneClip(sb, 'scene-2', { clipStatus: 'failed' }, NOW);
    expect(readyClipScenes(sb)).toEqual([]);
  });

  it('assembleEligibility requires at least two ready clips', () => {
    const fresh = storyboardFromScenePlan(samplePlan(), NOW)!;
    expect(assembleEligibility(fresh)).toEqual({
      readyCount: 0,
      missingCount: fresh.scenes.length,
      canAssemble: false,
    });
    const one = updateSceneClip(
      fresh,
      'scene-1',
      { clipStatus: 'ready', clipUrl: 'https://example.com/1.mp4' },
      NOW,
    );
    expect(assembleEligibility(one)).toEqual({
      readyCount: 1,
      missingCount: 2,
      canAssemble: false,
    });
    expect(assembleEligibility(readyBoard())).toEqual({
      readyCount: 2,
      missingCount: 1,
      canAssemble: true,
    });
  });

  it('updateStoryboardFinal merges the patch, bumps updatedAt, and keeps stored values', () => {
    const sb = readyBoard();
    const assembled = updateStoryboardFinal(
      sb,
      {
        finalClipStatus: 'ready',
        finalVideoPath: 'videos/u/p/final.mp4',
        finalVideoUrl: 'https://example.com/final.mp4',
        finalAssembledAt: '2026-12-05T13:00:00.000Z',
        finalSceneIds: ['scene-1', 'scene-2'],
      },
      new Date('2026-12-05T13:00:00.000Z'),
    );
    expect(assembled.finalClipStatus).toBe('ready');
    expect(assembled.updatedAt).toBe('2026-12-05T13:00:00.000Z');
    const statusOnly = updateStoryboardFinal(assembled, { finalClipStatus: 'assembling' }, NOW);
    expect(statusOnly.finalVideoUrl).toBe('https://example.com/final.mp4');
    expect(statusOnly.finalSceneIds).toEqual(['scene-1', 'scene-2']);
    expect(sameStoryboard(sb, assembled)).toBe(false);
  });

  it('finalVideoStoragePath sits beside the scene clips', () => {
    expect(finalVideoStoragePath('uid-1', 'proj-9')).toBe('videos/uid-1/proj-9/final.mp4');
  });

  describe('finalVideoIsStale', () => {
    const LATER = new Date('2026-12-05T14:00:00.000Z');

    function assembledBoard(): Storyboard {
      return updateStoryboardFinal(
        readyBoard(),
        {
          finalClipStatus: 'ready',
          finalVideoPath: 'videos/u/p/final.mp4',
          finalVideoUrl: 'https://example.com/final.mp4',
          finalAssembledAt: '2026-12-05T13:00:00.000Z',
          finalSceneIds: ['scene-1', 'scene-2'],
        },
        new Date('2026-12-05T13:00:00.000Z'),
      );
    }

    it('is false when there is no ready final video', () => {
      expect(finalVideoIsStale(readyBoard())).toBe(false);
    });

    it('is false while the clips still match the assembly', () => {
      expect(finalVideoIsStale(assembledBoard())).toBe(false);
    });

    it('is true when an included scene was regenerated after assembly', () => {
      const regen = updateSceneClip(
        assembledBoard(),
        'scene-1',
        { clipStatus: 'ready', clipUrl: 'https://example.com/scene-1-v2.mp4' },
        LATER,
      );
      expect(finalVideoIsStale(regen)).toBe(true);
    });

    it('is true when an included scene loses its ready clip', () => {
      const lost = updateSceneClip(
        assembledBoard(),
        'scene-2',
        { clipStatus: 'generating', clipUrl: '' },
        LATER,
      );
      expect(finalVideoIsStale(lost)).toBe(true);
    });

    it('is true when another scene becomes ready after assembly', () => {
      const extra = updateSceneClip(
        assembledBoard(),
        'scene-3',
        { clipStatus: 'ready', clipUrl: 'https://example.com/scene-3.mp4' },
        LATER,
      );
      expect(finalVideoIsStale(extra)).toBe(true);
    });
  });
});
