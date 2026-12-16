import { describe, expect, it } from 'vitest';

import {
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
