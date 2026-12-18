// The saved offer behind the roadmap's `offer` step ("Design your
// offer") — Framework item 1, PR 3.
//
// Steps 4–8 of the roadmap complete from evidence (decision 1, approved
// 2026-12-15): observable app state where the app can observe it, plus
// one small new record only for the step that needs a written answer.
// `offer` is that step — there is no publish or brand event that proves
// a user has *described* an offer, so the description itself is saved
// here, in its own record, deliberately NOT inside the closed v1 First
// Dollar journey (src/firstDollarJourney.ts stays untouched). The
// journey's `small_offer` answer is the sketch this description grows
// from; this record is the described offer Framework item 8 (the
// offer/affiliate tracker and media kit) will later attach to.
//
// Completion rule (src/roadmapProgress.ts): the step completes when a
// description is saved — saving IS completing, there is no separate
// "mark complete" action and nothing to self-report. Editing the
// description later never un-completes the step: the record always
// holds a valid description once one exists (validation below refuses
// an empty save), so the checkmark can never flicker off.

export interface RoadmapOffer {
  uid: string;
  version: 1;
  // What the offer is, who it is for, and what it costs or how someone
  // gets it — one text answer, written in place on the Roadmap page.
  description: string;
}

// One cap for every layer, the way the journey caps its answers at
// 1,000 characters: the write validation here, the textarea's
// maxLength, and the Firestore rule for roadmap_offers all use it.
export const OFFER_DESCRIPTION_MAX_LENGTH = 1000;

/** Trim and bound an offer description, or throw the user's error. */
export function validateOfferDescription(text: string): string {
  const description = text.trim();
  if (description.length < 3 || description.length > OFFER_DESCRIPTION_MAX_LENGTH) {
    throw new Error(
      `Write your offer in 3 to ${OFFER_DESCRIPTION_MAX_LENGTH.toLocaleString()} characters.`,
    );
  }
  return description;
}

/**
 * The record an edit save produces: the saved offer with its
 * description replaced and re-validated. Identity carries over
 * untouched — an edit changes the words, never whose offer it is or
 * which shape it has — and the result still holds a valid description,
 * so the offer step stays completed after any edit (see the completion
 * rule above). The editor on the Roadmap page opens seeded with the
 * saved description, so this is the only transformation a save applies.
 */
export function editedRoadmapOffer(current: RoadmapOffer, description: string): RoadmapOffer {
  return { ...current, description: validateOfferDescription(description) };
}

/** Strict read validation, mirroring the journey service's parse. */
export function parseRoadmapOffer(uid: string, value: unknown): RoadmapOffer {
  const data = value as RoadmapOffer | undefined;
  if (
    !data ||
    data.uid !== uid ||
    data.version !== 1 ||
    typeof data.description !== 'string' ||
    data.description.trim().length < 3 ||
    data.description.length > OFFER_DESCRIPTION_MAX_LENGTH
  ) {
    throw new Error('Your offer could not be read. No progress has been changed.');
  }
  return data;
}
