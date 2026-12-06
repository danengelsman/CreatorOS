import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  claimRecovery,
  persistRecovery,
  readRecovery,
  type StudioRecovery,
} from '../src/components/studio/studioMemoryRecovery';
import { CLIP_INTERRUPTED_ERROR, type Storyboard } from '../src/components/studio/storyboard';

const draft = { title: 'Title', body: 'Body', platform: 'youtube' };
const baseline = { ...draft, name: 'Title' };

const storyboard: Storyboard = {
  version: 1,
  updatedAt: '2026-12-05T12:00:00.000Z',
  workingTitle: 'My Video',
  aspectRatio: '16:9',
  scenes: [
    {
      id: 'scene-1',
      sectionType: 'hook',
      sectionLabel: 'The Hook',
      narration: 'Opener.',
      seconds: 6,
      videoPrompt: 'A creator at a desk',
      visualType: 'ai_image',
      stockQuery: '',
      onScreenText: '',
      clipStatus: 'none',
      clipStoragePath: '',
      clipUrl: '',
      clipError: '',
      clipUpdatedAt: '',
    },
  ],
  finalClipStatus: 'none',
  finalVideoPath: '',
  finalVideoUrl: '',
  finalVideoError: '',
  finalAssembledAt: '',
  finalSceneIds: [],
};

function record(extra: Partial<StudioRecovery>): StudioRecovery {
  return { draft, baseline, pending: null, pendingWrites: [], ...extra };
}

describe('studio recovery storyboard', () => {
  let values: Map<string, string>;
  beforeEach(() => {
    values = new Map();
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('round-trips the storyboard with the draft through storage', () => {
    const lease = {};
    claimRecovery('roundtrip-user', 'roundtrip-project', lease);
    const memoryOnly = persistRecovery(
      'roundtrip-user',
      'roundtrip-project',
      lease,
      record({ storyboard }),
    );
    expect(memoryOnly).toBe(false);
    const recovered = readRecovery('roundtrip-user', 'roundtrip-project');
    expect(recovered?.record?.draft).toEqual(draft);
    expect(recovered?.record?.baseline).toEqual(baseline);
    expect(recovered?.record?.storyboard).toEqual(storyboard);
  });

  it('round-trips Stage 3 clip fields uniformly, with an interrupted render reading back as failed', () => {
    const withClip: Storyboard = {
      ...storyboard,
      scenes: [
        {
          ...storyboard.scenes[0],
          clipStatus: 'ready',
          clipStoragePath: 'videos/u/p/scene-1.mp4',
          clipUrl: 'https://example.com/scene-1.mp4',
          clipUpdatedAt: '2026-12-05T12:01:00.000Z',
        },
      ],
    };
    const lease = {};
    claimRecovery('clip-user', 'clip-project', lease);
    persistRecovery('clip-user', 'clip-project', lease, record({ storyboard: withClip }));
    expect(readRecovery('clip-user', 'clip-project')?.record?.storyboard).toEqual(withClip);

    const generating: Storyboard = {
      ...storyboard,
      scenes: [{ ...storyboard.scenes[0], clipStatus: 'generating' }],
    };
    const lease2 = {};
    claimRecovery('clip-user', 'clip-project-2', lease2);
    persistRecovery('clip-user', 'clip-project-2', lease2, record({ storyboard: generating }));
    const recovered = readRecovery('clip-user', 'clip-project-2')?.record?.storyboard;
    expect(recovered?.scenes[0].clipStatus).toBe('failed');
    expect(recovered?.scenes[0].clipError).toBe(CLIP_INTERRUPTED_ERROR);
  });

  it('preserves an explicit null storyboard (the editor had none)', () => {
    const lease = {};
    claimRecovery('null-user', 'null-project', lease);
    persistRecovery('null-user', 'null-project', lease, record({ storyboard: null }));
    const recovered = readRecovery('null-user', 'null-project');
    expect(recovered?.record).not.toBeNull();
    expect(recovered?.record && 'storyboard' in recovered.record).toBe(true);
    expect(recovered?.record?.storyboard).toBeNull();
  });

  it('loads records written before storyboard recovery with no recovered storyboard', () => {
    // Raw record in the exact shape the previous build persisted: no
    // storyboard field at all. It must load exactly as it did before.
    values.set(
      'studio-draft:legacy-user:legacy-project',
      JSON.stringify({ draft, baseline, pending: draft, pendingWrites: [draft] }),
    );
    const recovered = readRecovery('legacy-user', 'legacy-project');
    expect(recovered?.record?.draft).toEqual(draft);
    expect(recovered?.record?.baseline).toEqual(baseline);
    expect(recovered?.record?.pendingWrites).toEqual([draft]);
    expect(recovered?.record?.storyboard).toBeUndefined();
  });

  it('loads a record persisted without a storyboard through the API the same way', () => {
    const lease = {};
    claimRecovery('plain-user', 'plain-project', lease);
    persistRecovery('plain-user', 'plain-project', lease, record({}));
    const recovered = readRecovery('plain-user', 'plain-project');
    expect(recovered?.record?.draft).toEqual(draft);
    expect(recovered?.record?.storyboard).toBeUndefined();
  });

  it('degrades a malformed storyboard field to null without losing the draft', () => {
    values.set(
      'studio-draft:broken-user:broken-project',
      JSON.stringify({
        draft,
        baseline,
        pending: null,
        pendingWrites: [],
        storyboard: { nope: 1 },
      }),
    );
    const recovered = readRecovery('broken-user', 'broken-project');
    expect(recovered?.record?.draft).toEqual(draft);
    expect(recovered?.record?.storyboard).toBeNull();
  });
});
