import { describe, expect, it } from 'vitest';
import {
  failOfferPublishGate,
  offerPublishGateLoading,
  offerSelfReportFromGate,
  publishBlockedByOfferGate,
  resolveOfferPublishGate,
  retryOfferPublishGate,
} from '../src/components/studio/studioHubHelpers';
import type { RoadmapOffer } from '../src/roadmapOffer';

const offer: RoadmapOffer = {
  uid: 'owner',
  version: 1,
  description: 'A starter pack of templates for new channels.',
};

// The publish form's offer gate (PR 4, Codex P2 fix): the saved-offer
// lookup resolves asynchronously, and a publish accepted before it
// resolves would snapshot publishedOfferSelfReport: false on a guess —
// a report markProjectPublished can never repair afterward. These
// tests pin the gate the form and the publish handler both consult.
describe('offer publish gate', () => {
  it('blocks publishing while the offer lookup is still loading', () => {
    expect(publishBlockedByOfferGate(offerPublishGateLoading)).toBe(true);
    // Even a somehow-checked box cannot produce a report mid-lookup.
    expect(offerSelfReportFromGate(offerPublishGateLoading, true)).toBe(false);
  });

  it('blocks publishing after the lookup fails, and retry returns to loading', () => {
    const failed = failOfferPublishGate();
    expect(publishBlockedByOfferGate(failed)).toBe(true);
    expect(offerSelfReportFromGate(failed, true)).toBe(false);
    const retrying = retryOfferPublishGate();
    expect(retrying).toEqual({ status: 'loading' });
    expect(publishBlockedByOfferGate(retrying)).toBe(true);
  });

  it('allows publishing once the lookup resolves with an offer, and the checkbox drives the report', () => {
    const gate = resolveOfferPublishGate(offer);
    expect(publishBlockedByOfferGate(gate)).toBe(false);
    expect(gate).toEqual({ status: 'resolved', offer });
    // The checkbox is rendered in this state; its value is the report.
    expect(offerSelfReportFromGate(gate, true)).toBe(true);
    expect(offerSelfReportFromGate(gate, false)).toBe(false);
  });

  it('allows publishing once the lookup resolves with confirmed absence, recording no report', () => {
    const gate = resolveOfferPublishGate(null);
    expect(publishBlockedByOfferGate(gate)).toBe(false);
    expect(gate).toEqual({ status: 'resolved', offer: null });
    // No checkbox exists in this state, and no report can be claimed.
    expect(offerSelfReportFromGate(gate, true)).toBe(false);
    expect(offerSelfReportFromGate(gate, false)).toBe(false);
  });

  it('recovers from a failure when a later lookup resolves', () => {
    const failed = failOfferPublishGate();
    expect(publishBlockedByOfferGate(failed)).toBe(true);
    const recovered = resolveOfferPublishGate(offer);
    expect(publishBlockedByOfferGate(recovered)).toBe(false);
    expect(offerSelfReportFromGate(recovered, true)).toBe(true);
  });
});
