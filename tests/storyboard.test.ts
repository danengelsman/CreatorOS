import { describe, expect, it } from 'vitest';
import {
  clampSceneSeconds,
  deriveVideoPrompt,
  normalizeStoryboard,
  sameStoryboard,
  scenePlanFromStoryboard,
  storyboardFromProject,
  storyboardFromScenePlan,
  storyboardTotalSeconds,
  updateScenePrompt,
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
