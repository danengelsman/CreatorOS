// The roadmap progress model: per-step state for all 8 roadmap steps,
// derived from evidence instead of position.
//
// Until now the roadmap derived completed/current/future purely from a
// step's index versus the current step (see RoadmapStepper), and the
// shared current-step rule could only ever name direction, person,
// small_offer, brand, or first_content — so audience, offer, and launch
// could never be current or completed, first_content stayed "current"
// forever once reached, and brand could show as completed by position
// alone, with no brand in evidence.
//
// This module is the one derivation every roadmap surface (Home, the
// Roadmap route, the shell's Roadmap panel) now uses, so the three
// surfaces cannot disagree. Design (Framework item 1, PR 1; decisions
// approved 2026-12-15):
//
// - Steps 1–3 keep coming from the First Dollar journey itself — the
//   user's own answers are their evidence, and the v1 journey record
//   (src/firstDollarJourney.ts) is untouched.
// - Steps 4–8 complete from things the app can already observe:
//   brand from a saved brand, first_content from the first project
//   marked published (decision 2: publish, not draft — a draft only
//   holds first_content at "current" while the user is working on it),
//   and audience from the second project marked published (PR 2;
//   decision 4: evidence-only for v1 — the step means "keep
//   publishing," and the first publish is already spent completing
//   first_content). offer completes from the one written answer steps
//   4–8 need: the saved offer description in its own small record
//   (PR 3; src/roadmapOffer.ts) — saving the description IS completing
//   the step, and the record always holds a valid description once one
//   exists, so the checkmark cannot flicker off on an edit. launch
//   still has no completion evidence; its task lands in PR 4, so for
//   now it can be current but never completed.
// - The current step is the first step, in roadmap order, that is not
//   completed. A later step whose evidence already exists still shows
//   completed (the evidence is real), even while an earlier step is
//   current — that is also what makes the day-one backfill honest
//   (decision 7): existing users land mid-roadmap with the steps they
//   have genuinely already done checked, and `backfilled` tells the
//   Roadmap page to say so in one line.

import { JOURNEY_STEPS } from './firstDollarJourney';
import { ROADMAP_STEPS, type RoadmapStepState } from './components/RoadmapStepper';

export type { RoadmapStepState };

export interface RoadmapProgressInput {
  // The journey record's relevant fields, in the loose shape the old
  // current-step rule already accepted — call sites pass the real
  // FirstDollarJourney, tests pass plain fixtures.
  journey:
    | {
        status: string;
        currentStep: string;
        completedSteps?: readonly string[];
      }
    | null
    | undefined;
  hasBrand: boolean;
  // The shared pipeline counts (countProjectsByWorkflowStage in
  // studioHubHelpers) — never raw project statuses. A fresh project is
  // created with status 'Draft' but sits in the Ideas stage.
  stageCounts: { ideas: number; drafts: number; published: number };
  // The published evidence for first_content. Call sites pass
  // stageCounts.published; it is a separate field so the publish rule
  // reads as evidence in its own right (and later PRs can feed it from
  // the same count without reshaping the input).
  publishedCount?: number;
  // The saved offer description (src/roadmapOffer.ts), or null/absent
  // when the user has not described an offer yet. Call sites that load
  // the offer record pass its description; the offer rule below reads
  // the text itself, so no surface can complete the step from a flag
  // that disagrees with the record.
  savedOffer?: string | null;
}

export interface RoadmapStepProgress {
  stepId: string;
  state: RoadmapStepState;
}

export interface RoadmapProgress {
  steps: RoadmapStepProgress[];
  currentStepId: string;
  completedCount: number;
  // True when at least one step past the First Dollar journey shows
  // completed from evidence (a brand exists, a project is published)
  // rather than from a roadmap task — the Roadmap page renders one
  // honest line when this is set (decision 7).
  backfilled: boolean;
}

const JOURNEY_STEP_IDS: readonly string[] = JOURNEY_STEPS.map((step) => step.id);

// A journey step is done when the journey says so: the whole journey is
// complete, the step is in completedSteps, or (for records read through
// narrower shapes) it sits before the journey's current step — the
// journey machine advances strictly in order, so position *within the
// journey's own three steps* is sound evidence there.
function journeyStepCompleted(journey: RoadmapProgressInput['journey'], stepId: string): boolean {
  if (!journey) return false;
  if (journey.status === 'completed') return true;
  if (journey.completedSteps?.includes(stepId)) return true;
  const index = JOURNEY_STEP_IDS.indexOf(stepId);
  const currentIndex = JOURNEY_STEP_IDS.indexOf(journey.currentStep);
  return currentIndex >= 0 && index >= 0 && index < currentIndex;
}

// How many published projects complete the audience step (decision 4).
// Exported so surfaces that show progress toward the step (the Roadmap
// page's audience task panel) count toward the same number the model
// completes on, instead of restating it.
export const AUDIENCE_PUBLISH_TARGET = 2;

// The publish evidence, read the same way by every publish-based rule
// below: the explicit publishedCount when a call site passes one, else
// the shared stage count it was derived from.
function publishedEvidence(input: RoadmapProgressInput): number {
  return input.publishedCount ?? input.stageCounts.published;
}

// Evidence completion for the steps past the journey. Returns false for
// launch until PR 4 lands its evidence.
function evidenceCompleted(stepId: string, input: RoadmapProgressInput): boolean {
  switch (stepId) {
    case 'brand':
      return input.hasBrand;
    case 'first_content':
      return publishedEvidence(input) > 0;
    case 'audience':
      // Decision 4 (approved 2026-12-15): audience completes on the
      // second published project — purely from publish evidence, no
      // self-report and no new record. The first publish completes
      // first_content; the second is the first act of *consistent*
      // publishing, which is what this step teaches.
      return publishedEvidence(input) >= AUDIENCE_PUBLISH_TARGET;
    case 'offer':
      // PR 3: the offer step completes from its saved record — a
      // description exists. The record's write path validates the text
      // (3–1,000 chars, trimmed), so any description that reaches this
      // rule is a real described offer; publishing or brand evidence
      // can never substitute for it.
      return (input.savedOffer ?? '').trim().length > 0;
    default:
      return false;
  }
}

export function deriveRoadmapProgress(input: RoadmapProgressInput): RoadmapProgress {
  const completed = ROADMAP_STEPS.map((step) =>
    JOURNEY_STEP_IDS.includes(step.id)
      ? journeyStepCompleted(input.journey, step.id)
      : evidenceCompleted(step.id, input),
  );

  const firstIncomplete = completed.indexOf(false);
  // With launch not yet completable there is always an incomplete step
  // in practice; if every step somehow completes, the last step stays
  // the current one rather than none.
  const currentIndex = firstIncomplete === -1 ? ROADMAP_STEPS.length - 1 : firstIncomplete;

  const steps: RoadmapStepProgress[] = ROADMAP_STEPS.map((step, index) => {
    let state: RoadmapStepState;
    if (index === currentIndex && !completed[index]) state = 'current';
    else if (completed[index]) state = 'completed';
    else state = 'future';
    return { stepId: step.id, state };
  });

  const firstJourneyOnlyIndex = JOURNEY_STEP_IDS.length; // 'brand' onward
  const backfilled = steps.some(
    (step, index) => index >= firstJourneyOnlyIndex && step.state === 'completed',
  );

  return {
    steps,
    currentStepId: ROADMAP_STEPS[currentIndex].id,
    completedCount: steps.filter((step) => step.state === 'completed').length,
    backfilled,
  };
}
