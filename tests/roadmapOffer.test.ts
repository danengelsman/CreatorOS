import { describe, expect, it } from 'vitest';

import {
  editedRoadmapOffer,
  OFFER_DESCRIPTION_MAX_LENGTH,
  parseRoadmapOffer,
  validateOfferDescription,
} from '../src/roadmapOffer';

// Framework item 1, PR 3: the offer record's pure rules. The Firestore
// service (src/services/roadmapOffer.ts) validates writes through
// validateOfferDescription and every read through parseRoadmapOffer,
// mirroring the journey service's strict parse — a record that does
// not match the shape must never complete the roadmap's offer step.
describe('validateOfferDescription', () => {
  it('trims and returns a valid description', () => {
    expect(validateOfferDescription('  A meal plan for new cooks, $9.  ')).toBe(
      'A meal plan for new cooks, $9.',
    );
  });

  it('rejects text that is too short once trimmed', () => {
    expect(() => validateOfferDescription('')).toThrow();
    expect(() => validateOfferDescription('  ab ')).toThrow();
  });

  it('rejects text past the shared cap', () => {
    expect(() => validateOfferDescription('x'.repeat(OFFER_DESCRIPTION_MAX_LENGTH + 1))).toThrow();
    expect(validateOfferDescription('x'.repeat(OFFER_DESCRIPTION_MAX_LENGTH))).toHaveLength(
      OFFER_DESCRIPTION_MAX_LENGTH,
    );
  });
});

describe('parseRoadmapOffer', () => {
  const valid = {
    uid: 'user-1',
    version: 1,
    description: 'A one-page meal plan for new cooks, $9 as a download.',
  };

  it('accepts a well-shaped record for its owner', () => {
    expect(parseRoadmapOffer('user-1', valid)).toEqual(valid);
  });

  it('rejects a record belonging to another user', () => {
    expect(() => parseRoadmapOffer('user-2', valid)).toThrow();
  });

  it('rejects an unsupported version', () => {
    expect(() => parseRoadmapOffer('user-1', { ...valid, version: 2 })).toThrow();
  });

  it('rejects a missing, blank, or oversized description', () => {
    expect(() => parseRoadmapOffer('user-1', { ...valid, description: undefined })).toThrow();
    expect(() => parseRoadmapOffer('user-1', { ...valid, description: '   ' })).toThrow();
    expect(() =>
      parseRoadmapOffer('user-1', {
        ...valid,
        description: 'x'.repeat(OFFER_DESCRIPTION_MAX_LENGTH + 1),
      }),
    ).toThrow();
  });

  it('rejects non-records', () => {
    expect(() => parseRoadmapOffer('user-1', null)).toThrow();
    expect(() => parseRoadmapOffer('user-1', undefined)).toThrow();
    expect(() => parseRoadmapOffer('user-1', 'a description')).toThrow();
  });
});

// Editing after the first save (Codex P2 on PR #88): completing the
// step moves the task panel on to launch, so the saved-offer card's
// Edit action is the only way back into the editor. The editor opens
// seeded with the saved description and a save goes through
// editedRoadmapOffer — these are the pure guarantees behind that flow.
describe('editedRoadmapOffer — editing a saved offer', () => {
  const saved = parseRoadmapOffer('user-1', {
    uid: 'user-1',
    version: 1,
    description: 'A one-page meal plan for new cooks, $9 as a download.',
  });

  it('opens with the saved text: the parsed description is the seed, verbatim', () => {
    expect(saved.description).toBe('A one-page meal plan for new cooks, $9 as a download.');
    // Saving the seed unchanged reproduces the record exactly — which
    // is why the editor's Save button stays disabled until text moves.
    expect(editedRoadmapOffer(saved, saved.description)).toEqual(saved);
  });

  it('an edit save replaces only the description, trimmed', () => {
    const edited = editedRoadmapOffer(
      saved,
      '  Meal plans for new cooks, now $12 as a download.  ',
    );
    expect(edited).toEqual({
      uid: 'user-1',
      version: 1,
      description: 'Meal plans for new cooks, now $12 as a download.',
    });
    // And the edited record still parses for its owner — the read path
    // the Roadmap page watches accepts what the edit wrote.
    expect(parseRoadmapOffer('user-1', edited)).toEqual(edited);
  });

  it('an edit can never blank or oversize the description', () => {
    expect(() => editedRoadmapOffer(saved, '   ')).toThrow();
    expect(() => editedRoadmapOffer(saved, 'ab')).toThrow();
    expect(() => editedRoadmapOffer(saved, 'x'.repeat(OFFER_DESCRIPTION_MAX_LENGTH + 1))).toThrow();
  });
});
