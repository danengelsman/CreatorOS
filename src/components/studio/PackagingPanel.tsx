import React, { useRef, useState } from 'react';
import { CaretDown, CaretUp, Check, Lock, LockOpen, Sparkle } from '@phosphor-icons/react';
import { cn } from '../../lib/utils';
import { auth } from '../../firebase';
import type { ApiRequestOwner } from '../../lib/apiClient';
import { useBoundRequestOwner } from '../../hooks/useBoundRequestOwner';
import { suggestVideoTitles } from '../../services/gemini';
import {
  applyTitleSuggestions,
  editTitleDraft,
  MAX_TITLE_DRAFTS,
  type ProjectPackaging,
} from './packaging';

/** Shown when the AI suggestion call fails or returns nothing usable. */
export const TITLE_SUGGESTIONS_ERROR =
  "Suggestions didn't come through — your drafts are unchanged";

const inputClass =
  'w-full rounded-xl border border-[var(--separator)] bg-[var(--bg-primary)] px-3 py-2 text-[14px] text-[var(--label-primary)] outline-none placeholder:text-[var(--label-tertiary)] focus:border-[var(--accent)] disabled:opacity-60';
const labelClass =
  'block text-[12px] font-semibold uppercase tracking-widest text-[var(--label-secondary)]';
const helperClass = 'text-[12px] leading-relaxed text-[var(--label-secondary)]';

interface PackagingPanelProps {
  packaging: ProjectPackaging;
  /** The project's current title — the idea the suggestions work from. */
  ideaText: string;
  /** The opening of the current script, for suggestion context. */
  bodyOpening: string;
  brand?: any;
  owner?: ApiRequestOwner;
  onChange: (next: ProjectPackaging) => void;
  /** Lock the packaging in; the parent applies the chosen title as the
   * project title through the editor's existing title flow. */
  onLock: () => void;
}

/**
 * The Packaging step: title drafts, the chosen title, a thumbnail concept,
 * and the one-sentence hook promise — decided BEFORE scripting, so the
 * script is written to deliver on the promise the packaging makes.
 *
 * The panel sits at the top of the Editor tab. Collapsed, it is the pinned
 * promise reminder (chosen title + hook promise) that stays visible while
 * writing. Locking is a commitment, never a gate: nothing anywhere blocks
 * scripting or editing while packaging is unlocked.
 */
export default function PackagingPanel({
  packaging,
  ideaText,
  bodyOpening,
  brand,
  owner: inputOwner,
  onChange,
  onLock,
}: PackagingPanelProps) {
  const owner = useBoundRequestOwner(inputOwner);
  // A locked packaging opens as the reminder bar; an unlocked one opens
  // expanded, inviting the step to be done.
  const [expanded, setExpanded] = useState(() => !packaging.locked);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState('');

  const locked = packaging.locked;

  // The latest packaging, readable from async continuations. A suggestion
  // request is in flight across many renders; when its response arrives it
  // must merge into the state as it stands THEN — edits made while waiting
  // (thumbnail words, the hook promise, the lock) are the creator's newest
  // intent and are never reverted by a stale captured object.
  const packagingRef = useRef(packaging);
  packagingRef.current = packaging;

  const setDraft = (index: number, value: string) => {
    onChange(editTitleDraft(packaging, index, value));
  };

  const handleSuggest = async () => {
    if (locked || isSuggesting) return;
    if (!owner || auth.currentUser?.uid !== owner.uid || !owner.isCurrent()) return;
    if (!ideaText.trim() && !bodyOpening.trim()) {
      setSuggestError(
        'Give your video a working title or a few lines of script first, then ask for suggestions.',
      );
      return;
    }
    setSuggestError('');
    setIsSuggesting(true);
    try {
      const titles = await suggestVideoTitles(ideaText, bodyOpening, brand, owner);
      if (auth.currentUser?.uid !== owner.uid || !owner.isCurrent()) return;
      // Merge into the LATEST packaging (see packagingRef), not the object
      // captured when the request started — intervening edits survive.
      const next = applyTitleSuggestions(packagingRef.current, titles);
      if (!next) {
        setSuggestError(TITLE_SUGGESTIONS_ERROR);
        return;
      }
      onChange(next);
    } catch (err) {
      if (auth.currentUser?.uid !== owner.uid || !owner.isCurrent()) return;
      console.error('Title suggestions failed:', err);
      setSuggestError(TITLE_SUGGESTIONS_ERROR);
    } finally {
      if (auth.currentUser?.uid === owner.uid && owner.isCurrent()) setIsSuggesting(false);
    }
  };

  return (
    <section aria-label="Packaging" className="bg-[var(--bg-tertiary)] ios-card overflow-hidden">
      {/* Collapsed bar / header: the pinned promise reminder. Always
          rendered; when the panel is collapsed this is all that shows. */}
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((open) => !open)}
        className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="min-w-0 space-y-0.5">
          <span className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-widest text-[var(--label-secondary)]">
            Packaging
            {locked && (
              <span className="flex items-center gap-1 text-[var(--accent)] normal-case tracking-normal">
                <Lock size={12} weight="fill" /> Locked
              </span>
            )}
          </span>
          <span className="block truncate text-[15px] font-semibold text-[var(--label-primary)]">
            {packaging.chosenTitle || 'No title chosen yet'}
          </span>
          {packaging.hookPromise && (
            <span className="block text-[13px] leading-snug text-[var(--label-secondary)]">
              {packaging.hookPromise}
            </span>
          )}
        </span>
        <span className="mt-1 shrink-0 text-[var(--label-secondary)]">
          {expanded ? <CaretUp size={16} /> : <CaretDown size={16} />}
        </span>
      </button>

      {expanded && (
        <div className="space-y-5 border-t border-[var(--separator)] px-4 py-4">
          <p className={helperClass}>
            Pros decide the title and thumbnail before they film, so the video can deliver on its
            promise. Fill this in first — then write the script to match.
          </p>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={labelClass}>Title drafts</span>
              <button
                type="button"
                onClick={handleSuggest}
                disabled={locked || isSuggesting}
                className={cn(
                  'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-all',
                  locked || isSuggesting
                    ? 'bg-[var(--bg-secondary)] text-[var(--label-tertiary)]'
                    : 'bg-[var(--bg-secondary)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--brand-on-accent)]',
                )}
              >
                <Sparkle size={14} weight="fill" />
                {isSuggesting ? 'Thinking…' : 'Suggest titles with AI'}
              </button>
            </div>
            {suggestError && (
              <p role="alert" className="text-[13px] font-medium text-[var(--system-red,#d70015)]">
                {suggestError}
              </p>
            )}
            {Array.from({ length: MAX_TITLE_DRAFTS }, (_, index) => {
              const draft = packaging.titleDrafts[index] ?? '';
              const isChosen = draft !== '' && draft === packaging.chosenTitle;
              return (
                <div key={index} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draft}
                    disabled={locked}
                    aria-label={`Title draft ${index + 1}`}
                    placeholder={`Title idea ${index + 1}`}
                    onChange={(e) => setDraft(index, e.target.value)}
                    className={inputClass}
                  />
                  <button
                    type="button"
                    disabled={locked || draft.trim() === ''}
                    onClick={() => onChange({ ...packaging, chosenTitle: draft })}
                    className={cn(
                      'flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-all',
                      isChosen
                        ? 'bg-[var(--accent)] text-[var(--brand-on-accent)]'
                        : 'bg-[var(--bg-secondary)] text-[var(--label-secondary)] hover:text-[var(--label-primary)] disabled:opacity-50',
                    )}
                  >
                    {isChosen && <Check size={13} weight="bold" />}
                    {isChosen ? 'Chosen title' : 'Use this title'}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label htmlFor="packaging-thumbnail-headline" className={labelClass}>
                Thumbnail words
              </label>
              <input
                id="packaging-thumbnail-headline"
                type="text"
                value={packaging.thumbnailHeadline}
                disabled={locked}
                placeholder="e.g. I QUIT SUGAR"
                onChange={(e) => onChange({ ...packaging, thumbnailHeadline: e.target.value })}
                className={inputClass}
              />
              <p className={helperClass}>3–5 big words a viewer can read at a glance.</p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="packaging-thumbnail-visual" className={labelClass}>
                Thumbnail picture
              </label>
              <input
                id="packaging-thumbnail-visual"
                type="text"
                value={packaging.thumbnailVisual}
                disabled={locked}
                placeholder="One line: what the thumbnail image shows"
                onChange={(e) => onChange({ ...packaging, thumbnailVisual: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="packaging-hook-promise" className={labelClass}>
                Hook promise
              </label>
              <input
                id="packaging-hook-promise"
                type="text"
                value={packaging.hookPromise}
                disabled={locked}
                placeholder="One sentence: what the viewer gets"
                onChange={(e) => onChange({ ...packaging, hookPromise: e.target.value })}
                className={inputClass}
              />
              <p className={helperClass}>
                The one-sentence promise your first 30 seconds must deliver.
              </p>
            </div>
          </div>

          {locked ? (
            <button
              type="button"
              disabled={isSuggesting}
              onClick={() => onChange({ ...packaging, locked: false })}
              className="flex items-center gap-2 rounded-full bg-[var(--bg-secondary)] px-4 py-2 text-[13px] font-semibold text-[var(--label-primary)] transition-all hover:text-[var(--accent)] disabled:opacity-50"
            >
              <LockOpen size={14} />
              Unlock to change
            </button>
          ) : (
            <button
              type="button"
              disabled={isSuggesting}
              onClick={onLock}
              className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-[13px] font-semibold text-[var(--brand-on-accent)] transition-all disabled:opacity-50"
            >
              <Lock size={14} />
              Lock my packaging
            </button>
          )}
        </div>
      )}
    </section>
  );
}
