// Packaging — the title, thumbnail concept, and hook a creator locks in
// BEFORE scripting (the Packaging step of the CreatorOS workflow).
//
// Both creator-workflow researches behind the Workflow Framework agreed on
// one thing above everything else: successful creators decide the title,
// thumbnail, and opening hook before they film, so the video is made to
// deliver on the promise its packaging makes. CreatorOS had no surface for
// that step at all; this module is its saved form.
//
// Packaging persists on the project document at `data.packaging` and rides
// the same save/autosave path as the storyboard (see storyboard.ts, whose
// helper patterns this module mirrors). Pure helpers only — no React, no
// I/O — so it is unit-testable.

export interface ProjectPackaging {
  /** Working title ideas, newest thinking first; at most MAX_TITLE_DRAFTS. */
  titleDrafts: string[];
  /** The one title the creator committed to ('' until chosen). */
  chosenTitle: string;
  /** The 3–5 big words that would appear on the thumbnail. */
  thumbnailHeadline: string;
  /** One line describing the thumbnail image. */
  thumbnailVisual: string;
  /** The one-sentence promise the first 30 seconds must deliver. */
  hookPromise: string;
  /** True once the creator locks the packaging in. Locking is a
   * commitment, never a gate: nothing blocks scripting when unlocked. */
  locked: boolean;
}

export const MAX_TITLE_DRAFTS = 3;

/** A packaging record with nothing filled in yet. */
export const EMPTY_PACKAGING: ProjectPackaging = {
  titleDrafts: ['', '', ''],
  chosenTitle: '',
  thumbnailHeadline: '',
  thumbnailVisual: '',
  hookPromise: '',
  locked: false,
};

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/**
 * Title drafts are always exactly MAX_TITLE_DRAFTS slots: stored drafts are
 * coerced to strings, extras are dropped, and missing slots read back as
 * empty strings so the panel can render a fixed set of inputs.
 */
function normalizeTitleDrafts(value: unknown): string[] {
  const stored = Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === 'string')
    : [];
  const drafts = stored.slice(0, MAX_TITLE_DRAFTS);
  while (drafts.length < MAX_TITLE_DRAFTS) drafts.push('');
  return drafts;
}

/**
 * Validate/coerce a value read back from a project document into a
 * ProjectPackaging. Returns null for anything that is not an object at
 * all, so legacy projects (no packaging yet) and corrupt values degrade
 * to "no packaging" instead of breaking the editor. A present object is
 * always salvageable: each field degrades to its empty form on its own.
 */
export function normalizePackaging(value: unknown): ProjectPackaging | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  return {
    titleDrafts: normalizeTitleDrafts(raw.titleDrafts),
    chosenTitle: asString(raw.chosenTitle),
    thumbnailHeadline: asString(raw.thumbnailHeadline),
    thumbnailVisual: asString(raw.thumbnailVisual),
    hookPromise: asString(raw.hookPromise),
    locked: raw.locked === true,
  };
}

/** Read a project's saved packaging (undefined-safe) in normalized form. */
export function packagingFromProject(project: any): ProjectPackaging | null {
  return normalizePackaging(project?.data?.packaging);
}

/** Structural equality for dirtiness checks. */
export function samePackaging(a: ProjectPackaging | null, b: ProjectPackaging | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * The packaging a blocked save is holding for its next attempt (the
 * packagingOverrideRef in ContentStudio) must track later edits — the
 * same contract as heldStoryboardAfterEdit in storyboard.ts.
 */
export function heldPackagingAfterEdit(
  held: ProjectPackaging | null | undefined,
  next: ProjectPackaging | null,
): ProjectPackaging | null | undefined {
  return held === undefined ? undefined : next;
}

/**
 * Fold an AI title-suggestion response into a packaging record. The
 * suggestion call is only usable when it yields exactly MAX_TITLE_DRAFTS
 * non-empty titles; anything else returns null so the caller can show its
 * "suggestions didn't come through" state and leave the drafts untouched —
 * there are no fake fallback suggestions.
 *
 * The new titles replace the draft slots. If the previously chosen title
 * is not one of the new drafts, it is cleared rather than left pointing
 * at a draft that no longer exists; a chosen title that survives (the
 * model echoed it back) is kept.
 */
/**
 * Apply one keystroke-level edit to a title draft. The chosen title names
 * a draft's TEXT, not a slot — so when the edited draft is the one the
 * creator chose, the chosen title follows the edit (and clears when the
 * draft is cleared) instead of silently pointing at text that no longer
 * exists in the list. Editing any other draft leaves the choice untouched.
 */
export function editTitleDraft(
  packaging: ProjectPackaging,
  index: number,
  value: string,
): ProjectPackaging {
  const titleDrafts = packaging.titleDrafts.map((draft, i) => (i === index ? value : draft));
  const editedTheChosen =
    packaging.chosenTitle !== '' && packaging.titleDrafts[index] === packaging.chosenTitle;
  return {
    ...packaging,
    titleDrafts,
    ...(editedTheChosen ? { chosenTitle: value } : {}),
  };
}

export function applyTitleSuggestions(
  packaging: ProjectPackaging,
  suggestions: unknown,
): ProjectPackaging | null {
  if (!Array.isArray(suggestions)) return null;
  const titles = suggestions
    .filter((entry): entry is string => typeof entry === 'string')
    .map((title) => title.trim())
    .filter((title) => title.length > 0);
  if (titles.length !== MAX_TITLE_DRAFTS) return null;
  return {
    ...packaging,
    titleDrafts: titles,
    chosenTitle:
      packaging.chosenTitle && titles.includes(packaging.chosenTitle)
        ? packaging.chosenTitle
        : '',
  };
}
