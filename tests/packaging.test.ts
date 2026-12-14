// Packaging step — unit tests for the packaging data helpers
// (src/components/studio/packaging.ts), the AI title-suggestion service
// call (suggestVideoTitles, apiFetch mocked — no network), and the
// PackagingPanel render (collapsed promise bar + expanded fields).
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fb = vi.hoisted(() => ({
  apiFetch: vi.fn(),
}));

vi.mock('../src/firebase', () => ({
  db: {},
  auth: { currentUser: null },
  apiFetch: fb.apiFetch,
  serverTimestamp: () => null,
}));

import {
  EMPTY_PACKAGING,
  MAX_TITLE_DRAFTS,
  applyTitleSuggestions,
  editTitleDraft,
  heldPackagingAfterEdit,
  normalizePackaging,
  packagingFromProject,
  samePackaging,
  type ProjectPackaging,
} from '../src/components/studio/packaging';
import { suggestVideoTitles } from '../src/services/gemini';
import { MODEL_OUTPUT_ERROR } from '../src/services/geminiSchemas';
import PackagingPanel, { TITLE_SUGGESTIONS_ERROR } from '../src/components/studio/PackagingPanel';

function filledPackaging(overrides: Partial<ProjectPackaging> = {}): ProjectPackaging {
  return {
    titleDrafts: ['Draft One', 'Draft Two', 'Draft Three'],
    chosenTitle: 'Draft Two',
    thumbnailHeadline: 'I QUIT SUGAR',
    thumbnailVisual: 'A shocked creator holding a donut',
    hookPromise: 'In 30 seconds you will know the one swap that ends cravings.',
    locked: false,
    ...overrides,
  };
}

describe('normalizePackaging', () => {
  it('returns null for absent and non-object values', () => {
    expect(normalizePackaging(undefined)).toBeNull();
    expect(normalizePackaging(null)).toBeNull();
    expect(normalizePackaging('packaging')).toBeNull();
    expect(normalizePackaging(42)).toBeNull();
    expect(normalizePackaging(true)).toBeNull();
  });

  it('reads an empty object as a fully empty packaging record', () => {
    expect(normalizePackaging({})).toEqual(EMPTY_PACKAGING);
  });

  it('keeps the fields a partial record carries and empties the rest', () => {
    expect(normalizePackaging({ chosenTitle: 'My Title', locked: true })).toEqual({
      titleDrafts: ['', '', ''],
      chosenTitle: 'My Title',
      thumbnailHeadline: '',
      thumbnailVisual: '',
      hookPromise: '',
      locked: true,
    });
  });

  it('degrades garbage fields to their empty forms instead of failing', () => {
    expect(
      normalizePackaging({
        chosenTitle: 42,
        thumbnailHeadline: { words: 'nope' },
        thumbnailVisual: ['nope'],
        hookPromise: null,
        locked: 'yes',
      }),
    ).toEqual(EMPTY_PACKAGING);
  });

  it('pads short draft lists and truncates long ones to exactly three slots', () => {
    expect(normalizePackaging({ titleDrafts: ['Only one'] })?.titleDrafts).toEqual([
      'Only one',
      '',
      '',
    ]);
    expect(normalizePackaging({ titleDrafts: ['A', 'B', 'C', 'D'] })?.titleDrafts).toEqual([
      'A',
      'B',
      'C',
    ]);
    expect(MAX_TITLE_DRAFTS).toBe(3);
  });

  it('drops non-string drafts before padding, and replaces a non-array with empty slots', () => {
    expect(normalizePackaging({ titleDrafts: ['A', 7, 'B', 'C', 'D'] })?.titleDrafts).toEqual([
      'A',
      'B',
      'C',
    ]);
    expect(normalizePackaging({ titleDrafts: 'not an array' })?.titleDrafts).toEqual(['', '', '']);
  });
});

describe('packagingFromProject', () => {
  it('reads and normalizes the packaging saved on a project', () => {
    const project = { data: { packaging: { chosenTitle: 'Saved Title', titleDrafts: ['Saved'] } } };
    expect(packagingFromProject(project)).toEqual({
      titleDrafts: ['Saved', '', ''],
      chosenTitle: 'Saved Title',
      thumbnailHeadline: '',
      thumbnailVisual: '',
      hookPromise: '',
      locked: false,
    });
  });

  it('returns null for projects without packaging, without data, and for no project', () => {
    expect(packagingFromProject({ data: { title: 'Legacy' } })).toBeNull();
    expect(packagingFromProject({})).toBeNull();
    expect(packagingFromProject(null)).toBeNull();
    expect(packagingFromProject(undefined)).toBeNull();
  });
});

describe('samePackaging / heldPackagingAfterEdit', () => {
  it('compares packaging records structurally', () => {
    const a = filledPackaging();
    expect(samePackaging(a, a)).toBe(true);
    expect(samePackaging(a, { ...a })).toBe(true);
    expect(samePackaging(a, { ...a, locked: true })).toBe(false);
    expect(samePackaging(null, null)).toBe(true);
    expect(samePackaging(a, null)).toBe(false);
    expect(samePackaging(null, a)).toBe(false);
  });

  it('keeps an unset held value unset and otherwise tracks the latest edit', () => {
    const next = filledPackaging();
    expect(heldPackagingAfterEdit(undefined, next)).toBeUndefined();
    expect(heldPackagingAfterEdit(null, next)).toBe(next);
    expect(heldPackagingAfterEdit(filledPackaging(), null)).toBeNull();
  });
});

describe('applyTitleSuggestions', () => {
  it('returns null for anything but exactly three usable titles', () => {
    const packaging = filledPackaging();
    expect(applyTitleSuggestions(packaging, null)).toBeNull();
    expect(applyTitleSuggestions(packaging, 'three titles')).toBeNull();
    expect(applyTitleSuggestions(packaging, ['One', 'Two'])).toBeNull();
    expect(applyTitleSuggestions(packaging, ['One', 'Two', 'Three', 'Four'])).toBeNull();
    expect(applyTitleSuggestions(packaging, ['One', '  ', 'Three'])).toBeNull();
    expect(applyTitleSuggestions(packaging, [1, 2, 3])).toBeNull();
  });

  it('replaces the draft slots with the trimmed suggestions', () => {
    const next = applyTitleSuggestions(filledPackaging({ chosenTitle: '' }), [
      '  Fresh One ',
      'Fresh Two',
      'Fresh Three',
    ]);
    expect(next?.titleDrafts).toEqual(['Fresh One', 'Fresh Two', 'Fresh Three']);
  });

  it('clears a chosen title that is not among the new drafts', () => {
    const next = applyTitleSuggestions(filledPackaging(), ['New A', 'New B', 'New C']);
    expect(next?.chosenTitle).toBe('');
  });

  it('keeps a chosen title the suggestions echo back', () => {
    const next = applyTitleSuggestions(filledPackaging(), ['New A', 'Draft Two', 'New C']);
    expect(next?.chosenTitle).toBe('Draft Two');
    expect(next?.titleDrafts).toEqual(['New A', 'Draft Two', 'New C']);
  });

  it('leaves the rest of the record alone and does not mutate its input', () => {
    const packaging = filledPackaging();
    const next = applyTitleSuggestions(packaging, ['New A', 'New B', 'New C']);
    expect(next?.thumbnailHeadline).toBe(packaging.thumbnailHeadline);
    expect(next?.hookPromise).toBe(packaging.hookPromise);
    expect(packaging.titleDrafts).toEqual(['Draft One', 'Draft Two', 'Draft Three']);
  });

  // The panel merges a suggestion response into the LATEST packaging (the
  // record as it stands when the response arrives), never the object
  // captured when the request started. These two tests pin that contract:
  // whatever the creator changed while the request was in flight wins.
  it('preserves thumbnail and hook edits made while the request was in flight', () => {
    const atRequestStart = filledPackaging({ chosenTitle: '' });
    const latest = {
      ...atRequestStart,
      thumbnailHeadline: 'EDITED MID-FLIGHT',
      thumbnailVisual: 'A different thumbnail, decided while waiting',
      hookPromise: 'A sharper promise, written while waiting.',
    };
    const next = applyTitleSuggestions(latest, ['New A', 'New B', 'New C']);
    expect(next?.titleDrafts).toEqual(['New A', 'New B', 'New C']);
    expect(next?.thumbnailHeadline).toBe('EDITED MID-FLIGHT');
    expect(next?.thumbnailVisual).toBe('A different thumbnail, decided while waiting');
    expect(next?.hookPromise).toBe('A sharper promise, written while waiting.');
  });

  it('preserves the lock state as it stands when the response arrives', () => {
    const latest = { ...filledPackaging({ chosenTitle: '' }), locked: true };
    const next = applyTitleSuggestions(latest, ['New A', 'New B', 'New C']);
    expect(next?.locked).toBe(true);
    expect(next?.titleDrafts).toEqual(['New A', 'New B', 'New C']);
  });
});

describe('editTitleDraft', () => {
  it('moves the chosen title along when its draft is edited', () => {
    const next = editTitleDraft(filledPackaging(), 1, 'Draft Two, But Better');
    expect(next.titleDrafts).toEqual(['Draft One', 'Draft Two, But Better', 'Draft Three']);
    expect(next.chosenTitle).toBe('Draft Two, But Better');
  });

  it('clears the chosen title when its draft is cleared', () => {
    const next = editTitleDraft(filledPackaging(), 1, '');
    expect(next.titleDrafts).toEqual(['Draft One', '', 'Draft Three']);
    expect(next.chosenTitle).toBe('');
  });

  it('leaves the chosen title untouched when a different draft is edited', () => {
    const next = editTitleDraft(filledPackaging(), 0, 'A Whole New Opener');
    expect(next.titleDrafts).toEqual(['A Whole New Opener', 'Draft Two', 'Draft Three']);
    expect(next.chosenTitle).toBe('Draft Two');
  });

  it('leaves an empty choice empty and does not mutate its input', () => {
    const packaging = filledPackaging({ chosenTitle: '' });
    const next = editTitleDraft(packaging, 2, 'Third, Revised');
    expect(next.chosenTitle).toBe('');
    expect(packaging.titleDrafts).toEqual(['Draft One', 'Draft Two', 'Draft Three']);
    expect(packaging.chosenTitle).toBe('');
  });
});

describe('suggestVideoTitles', () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;

  /** apiFetch resolves a Response whose JSON body is `{ text: <model output> }`. */
  function mockModelText(text: string, ok = true) {
    fb.apiFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ text }), { status: ok ? 200 : 500 }),
    );
  }

  beforeEach(() => {
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fb.apiFetch.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('posts to /api/gemini/generate and returns the validated titles', async () => {
    mockModelText(JSON.stringify({ titles: ['Alpha', 'Beta', 'Gamma'] }));

    const titles = await suggestVideoTitles('I quit sugar for 30 days', 'Day one was rough.');

    expect(titles).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect(fb.apiFetch).toHaveBeenCalledTimes(1);
    expect(fb.apiFetch.mock.calls[0][0]).toBe('/api/gemini/generate');
    const body = JSON.parse(fb.apiFetch.mock.calls[0][1].body);
    expect(body.model).toBe('gemini-3.8-flash');
    expect(body.contents).toContain('I quit sugar for 30 days');
    expect(body.contents).toContain('Day one was rough.');
  });

  it('throws the friendly-retry error when the model output is not JSON', async () => {
    mockModelText('here are some titles, trust me');

    await expect(suggestVideoTitles('An idea', '')).rejects.toThrow(MODEL_OUTPUT_ERROR);
    expect(warnSpy).toHaveBeenCalled();
  });

  it('throws the friendly-retry error when the payload breaks the contract', async () => {
    mockModelText(JSON.stringify({ suggestions: ['Alpha', 'Beta', 'Gamma'] }));

    await expect(suggestVideoTitles('An idea', '')).rejects.toThrow(MODEL_OUTPUT_ERROR);
  });

  it('rejects when the generate endpoint itself fails', async () => {
    fb.apiFetch.mockResolvedValueOnce(new Response('server down', { status: 500 }));

    await expect(suggestVideoTitles('An idea', '')).rejects.toThrow('server down');
  });
});

describe('PackagingPanel', () => {
  const baseProps = {
    ideaText: 'I quit sugar for 30 days',
    bodyOpening: 'Day one was rough.',
    onChange: vi.fn(),
    onLock: vi.fn(),
  };

  it('carries the exact suggestions failure line the spec locked in', () => {
    expect(TITLE_SUGGESTIONS_ERROR).toBe(
      "Suggestions didn't come through — your drafts are unchanged",
    );
  });

  it('renders the expanded step for an unlocked, untouched packaging', () => {
    const html = renderToStaticMarkup(
      React.createElement(PackagingPanel, { ...baseProps, packaging: { ...EMPTY_PACKAGING } }),
    );
    expect(html).toContain('Packaging');
    expect(html).toContain('No title chosen yet');
    expect(html).toContain('Pros decide the title and thumbnail before they film');
    expect(html).toContain('Title drafts');
    expect(html).toContain('Title draft 1');
    expect(html).toContain('Title draft 3');
    expect(html).toContain('Suggest titles with AI');
    expect(html).toContain('Use this title');
    expect(html).toContain('Thumbnail words');
    expect(html).toContain('3–5 big words a viewer can read at a glance.');
    expect(html).toContain('Thumbnail picture');
    expect(html).toContain('Hook promise');
    expect(html).toContain('The one-sentence promise your first 30 seconds must deliver.');
    expect(html).toContain('Lock my packaging');
  });

  it('shows the chosen title and marks it in the draft list', () => {
    const html = renderToStaticMarkup(
      React.createElement(PackagingPanel, { ...baseProps, packaging: filledPackaging() }),
    );
    expect(html).toContain('Draft Two');
    expect(html).toContain('Chosen title');
    expect(html).toContain('I QUIT SUGAR');
  });

  it('collapses to the pinned promise bar when the packaging is locked', () => {
    const html = renderToStaticMarkup(
      React.createElement(PackagingPanel, {
        ...baseProps,
        packaging: filledPackaging({ locked: true }),
      }),
    );
    expect(html).toContain('Draft Two');
    expect(html).toContain('In 30 seconds you will know the one swap that ends cravings.');
    expect(html).toContain('Locked');
    expect(html).not.toContain('Title drafts');
    expect(html).not.toContain('Lock my packaging');
  });
});
