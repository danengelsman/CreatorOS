import { describe, expect, it, vi } from 'vitest';
import { markProjectPublished } from '../src/components/studio/studioHubPersistence';
import {
  hasOfferLaunchPublish,
  parsePublishedUrl,
  publishedDate,
  savedPublishedUrl,
} from '../src/components/studio/studioHubHelpers';

let current: any;
const fence = vi.fn();
const tx = {
  get: vi.fn(async () => ({ exists: () => !!current, data: () => current })),
  update: vi.fn(),
};
vi.mock('../src/components/studio/studioOwnerFence', () => ({
  prepareStudioOwnerFence: async () => fence,
}));
vi.mock('firebase/firestore', () => ({
  serverTimestamp: () => 'timestamp',
  runTransaction: (_db: any, cb: any) => cb(tx),
}));
const db = {} as any;
const ref = { id: 'x' } as any;

const draft = {
  userId: 'owner',
  type: 'content',
  status: 'Draft',
  studioStage: 'complete',
  data: { body: 'keep' },
};

describe('markProjectPublished', () => {
  it('records the claim with the saved link and date, leaving content untouched', async () => {
    current = { ...draft };
    tx.update.mockClear();
    fence.mockClear();
    await markProjectPublished(db, ref, 'owner', 'https://www.youtube.com/watch?v=abc123');
    expect(fence).toHaveBeenCalled();
    expect(tx.update).toHaveBeenCalledWith(ref, {
      status: 'Published',
      published: true,
      publishedUrl: 'https://www.youtube.com/watch?v=abc123',
      publishedAt: 'timestamp',
      publishedPackaging: {
        chosenTitle: null,
        thumbnailHeadline: null,
        thumbnailVisual: null,
        hookPromise: null,
      },
      // No checkbox on this call (the pre-PR-4 call shape): the offer
      // self-report snapshot is written anyway, honestly false.
      publishedOfferSelfReport: false,
      updatedAt: 'timestamp',
    });
  });

  it('records the claim without a link when none was pasted', async () => {
    current = { ...draft };
    tx.update.mockClear();
    await markProjectPublished(db, ref, 'owner', null);
    expect(tx.update).toHaveBeenCalledWith(ref, {
      status: 'Published',
      published: true,
      publishedUrl: null,
      publishedAt: 'timestamp',
      publishedPackaging: {
        chosenTitle: null,
        thumbnailHeadline: null,
        thumbnailVisual: null,
        hookPromise: null,
      },
      publishedOfferSelfReport: false,
      updatedAt: 'timestamp',
    });
  });

  it('snapshots the offer self-report when the publish form’s checkbox was checked (PR 4)', async () => {
    current = { ...draft };
    tx.update.mockClear();
    await markProjectPublished(db, ref, 'owner', null, () => true, { offerSelfReport: true });
    expect(tx.update).toHaveBeenCalledWith(ref, {
      status: 'Published',
      published: true,
      publishedUrl: null,
      publishedAt: 'timestamp',
      publishedPackaging: {
        chosenTitle: null,
        thumbnailHeadline: null,
        thumbnailVisual: null,
        hookPromise: null,
      },
      publishedOfferSelfReport: true,
      updatedAt: 'timestamp',
    });
  });

  it.each([
    ['by status', { status: 'Published' }],
    ['by flag', { published: true }],
  ])('rejects a project already marked published %s', async (_label, override) => {
    current = { ...draft, ...override };
    tx.update.mockClear();
    await expect(markProjectPublished(db, ref, 'owner', null)).rejects.toThrow(
      'already marked as published',
    );
    expect(tx.update).not.toHaveBeenCalled();
  });

  it.each([
    ['a planned date', { scheduledDate: new Date(123) }],
    ['a saved auto-publish flag', { autoPublish: true }],
    ['a Scheduled status', { status: 'Scheduled' }],
  ])('rejects a schedule-managed project with %s', async (_label, override) => {
    current = { ...draft, ...override };
    tx.update.mockClear();
    await expect(markProjectPublished(db, ref, 'owner', null)).rejects.toThrow(
      'scheduling metadata',
    );
    expect(tx.update).not.toHaveBeenCalled();
  });

  it('rejects foreign, non-content, missing, and account-switched writes', async () => {
    tx.update.mockClear();
    current = { ...draft };
    await expect(markProjectPublished(db, ref, 'other', null)).rejects.toThrow();
    current = { ...draft, type: 'workflow' };
    await expect(markProjectPublished(db, ref, 'owner', null)).rejects.toThrow();
    current = null;
    await expect(markProjectPublished(db, ref, 'owner', null)).rejects.toThrow('no longer exists');
    current = { ...draft };
    await expect(markProjectPublished(db, ref, 'owner', null, () => false)).rejects.toThrow(
      'Account changed',
    );
    expect(tx.update).not.toHaveBeenCalled();
  });
});

describe('hasOfferLaunchPublish — the roadmap launch step’s publish evidence (PR 4)', () => {
  it('is true when a published content project carries the self-report snapshot', () => {
    expect(
      hasOfferLaunchPublish([
        { type: 'content', status: 'Published', publishedOfferSelfReport: true },
      ]),
    ).toBe(true);
    expect(
      hasOfferLaunchPublish([
        { type: 'content', status: 'Draft', studioStage: 'production' },
        { type: 'content', published: true, publishedOfferSelfReport: true },
      ]),
    ).toBe(true);
  });

  it('is false when no publish carries the snapshot', () => {
    expect(hasOfferLaunchPublish([])).toBe(false);
    // Published, but the checkbox was not checked on that publish.
    expect(hasOfferLaunchPublish([{ type: 'content', status: 'Published' }])).toBe(false);
    expect(
      hasOfferLaunchPublish([
        { type: 'content', status: 'Published', publishedOfferSelfReport: false },
      ]),
    ).toBe(false);
  });

  it('ignores the snapshot on projects that are not published content', () => {
    // A flagged draft is not a launch — the publish never happened.
    expect(
      hasOfferLaunchPublish([{ type: 'content', status: 'Draft', publishedOfferSelfReport: true }]),
    ).toBe(false);
    // Non-content records never count, whatever they carry.
    expect(
      hasOfferLaunchPublish([
        { type: 'workflow', status: 'Published', publishedOfferSelfReport: true },
      ]),
    ).toBe(false);
  });
});

describe('parsePublishedUrl', () => {
  it('treats an empty box as no link', () => {
    expect(parsePublishedUrl('')).toEqual({ ok: true, url: null });
    expect(parsePublishedUrl('   ')).toEqual({ ok: true, url: null });
  });

  it('accepts and trims a pasted web link', () => {
    expect(parsePublishedUrl('  https://www.youtube.com/watch?v=abc123  ')).toEqual({
      ok: true,
      url: 'https://www.youtube.com/watch?v=abc123',
    });
    expect(parsePublishedUrl('https://youtu.be/abc123')).toEqual({
      ok: true,
      url: 'https://youtu.be/abc123',
    });
  });

  it.each([
    'not a link',
    'youtube.com/watch?v=abc123',
    'javascript:alert(1)',
    'ftp://example.com/x',
  ])('rejects %s', (raw) => {
    expect(parsePublishedUrl(raw)).toEqual({ ok: false });
  });

  it('rejects non-string input', () => {
    expect(parsePublishedUrl(null)).toEqual({ ok: false });
    expect(parsePublishedUrl(42)).toEqual({ ok: false });
  });
});

describe('savedPublishedUrl and publishedDate', () => {
  it('returns only a stored http(s) link', () => {
    expect(savedPublishedUrl({ publishedUrl: 'https://youtu.be/abc123' })).toBe(
      'https://youtu.be/abc123',
    );
    expect(savedPublishedUrl({ publishedUrl: 'javascript:alert(1)' })).toBeNull();
    expect(savedPublishedUrl({ publishedUrl: null })).toBeNull();
    expect(savedPublishedUrl({})).toBeNull();
  });

  it('reads the marked date from Date, Timestamp-like, and string values', () => {
    const date = new Date(2026, 11, 1);
    expect(publishedDate({ publishedAt: date })).toEqual(date);
    expect(publishedDate({ publishedAt: { toDate: () => date } })).toEqual(date);
    expect(publishedDate({ publishedAt: '2026-12-01T00:00:00.000Z' })?.getTime()).toBe(
      Date.parse('2026-12-01T00:00:00.000Z'),
    );
    expect(publishedDate({ publishedAt: 'not a date' })).toBeNull();
    expect(publishedDate({})).toBeNull();
  });
});
