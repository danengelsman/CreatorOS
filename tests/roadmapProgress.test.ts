import { describe, expect, it } from 'vitest';

import { deriveRoadmapProgress, type RoadmapProgress } from '../src/roadmapProgress';
import { editedRoadmapOffer, parseRoadmapOffer } from '../src/roadmapOffer';
import { ROADMAP_STEPS } from '../src/components/RoadmapStepper';
import {
  countProjectsByWorkflowStage,
  makeProjectDraft,
} from '../src/components/studio/studioHubHelpers';

// Framework item 1, PR 1: the roadmap's per-step state is derived from
// evidence by the one progress model (src/roadmapProgress.ts) that Home,
// the Roadmap route, and the shell panel all call. These tests pin the
// derivation itself; roadmapSteps.test.ts pins how it supersedes the old
// positional current-step rule on the scenarios that rule used to cover.
const completedJourney = {
  status: 'completed',
  currentStep: 'small_offer',
  completedSteps: ['direction', 'person', 'small_offer'],
} as const;

const noProjects = { ideas: 0, drafts: 0, published: 0 };

function stateOf(progress: RoadmapProgress, stepId: string) {
  return progress.steps.find((s) => s.stepId === stepId)?.state;
}

describe('deriveRoadmapProgress — the First Dollar journey steps', () => {
  it('follows the journey while it is in progress', () => {
    const progress = deriveRoadmapProgress({
      journey: { status: 'in_progress', currentStep: 'person', completedSteps: ['direction'] },
      hasBrand: false,
      stageCounts: noProjects,
    });
    expect(stateOf(progress, 'direction')).toBe('completed');
    expect(stateOf(progress, 'person')).toBe('current');
    expect(stateOf(progress, 'small_offer')).toBe('future');
    expect(progress.currentStepId).toBe('person');
    expect(progress.backfilled).toBe(false);
  });

  it('starts a brand-new user at direction with nothing checked', () => {
    const progress = deriveRoadmapProgress({
      journey: null,
      hasBrand: false,
      stageCounts: noProjects,
    });
    expect(progress.currentStepId).toBe('direction');
    expect(progress.completedCount).toBe(0);
    expect(progress.backfilled).toBe(false);
    expect(progress.steps.filter((s) => s.state === 'current')).toHaveLength(1);
  });

  it('marks all three journey steps completed once the journey is complete', () => {
    const progress = deriveRoadmapProgress({
      journey: completedJourney,
      hasBrand: false,
      stageCounts: noProjects,
    });
    for (const stepId of ['direction', 'person', 'small_offer']) {
      expect(stateOf(progress, stepId)).toBe('completed');
    }
  });
});

describe('deriveRoadmapProgress — brand completes on evidence, not position', () => {
  it('completes brand when a brand exists and moves on to first_content', () => {
    const progress = deriveRoadmapProgress({
      journey: completedJourney,
      hasBrand: true,
      stageCounts: noProjects,
    });
    expect(stateOf(progress, 'brand')).toBe('completed');
    expect(progress.currentStepId).toBe('first_content');
  });

  it('does not complete brand without a brand — even when drafts exist', () => {
    // The old positional derivation showed brand "completed" whenever the
    // current step sat past it (a completed journey plus drafts pointed
    // at first_content, checking brand by position alone).
    const progress = deriveRoadmapProgress({
      journey: completedJourney,
      hasBrand: false,
      stageCounts: { ideas: 0, drafts: 2, published: 0 },
    });
    expect(stateOf(progress, 'brand')).toBe('current');
    expect(stateOf(progress, 'first_content')).toBe('future');
  });
});

describe('deriveRoadmapProgress — first_content completes on publish, not draft (decision 2)', () => {
  it('holds first_content at current while drafts exist but nothing is published', () => {
    const progress = deriveRoadmapProgress({
      journey: completedJourney,
      hasBrand: true,
      stageCounts: { ideas: 0, drafts: 1, published: 0 },
    });
    expect(stateOf(progress, 'first_content')).toBe('current');
    expect(progress.currentStepId).toBe('first_content');
  });

  it('completes first_content on the first publish and makes audience current', () => {
    const progress = deriveRoadmapProgress({
      journey: completedJourney,
      hasBrand: true,
      stageCounts: { ideas: 0, drafts: 1, published: 1 },
    });
    expect(stateOf(progress, 'first_content')).toBe('completed');
    expect(progress.currentStepId).toBe('audience');
  });

  it('reads the publish evidence from publishedCount when one is passed', () => {
    const progress = deriveRoadmapProgress({
      journey: completedJourney,
      hasBrand: true,
      stageCounts: noProjects,
      publishedCount: 2,
    });
    expect(stateOf(progress, 'first_content')).toBe('completed');
    // Two publishes is also the audience evidence (PR 2, below): the
    // same publishedCount feeds both rules.
    expect(stateOf(progress, 'audience')).toBe('completed');
    expect(progress.currentStepId).toBe('offer');
  });
});

describe('deriveRoadmapProgress — audience completes on the second publish (PR 2, decision 4)', () => {
  it('holds audience at current with exactly one publish — the first publish belongs to first_content', () => {
    const progress = deriveRoadmapProgress({
      journey: completedJourney,
      hasBrand: true,
      stageCounts: { ideas: 0, drafts: 0, published: 1 },
    });
    expect(stateOf(progress, 'audience')).toBe('current');
    expect(stateOf(progress, 'offer')).toBe('future');
    expect(progress.completedCount).toBe(5);
  });

  it('completes audience at two published projects and makes offer current', () => {
    const progress = deriveRoadmapProgress({
      journey: completedJourney,
      hasBrand: true,
      stageCounts: { ideas: 0, drafts: 1, published: 2 },
    });
    expect(stateOf(progress, 'audience')).toBe('completed');
    expect(progress.currentStepId).toBe('offer');
    expect(stateOf(progress, 'launch')).toBe('future');
    expect(progress.completedCount).toBe(6);
  });

  it('stays completed past the target — three publishes changes nothing', () => {
    const progress = deriveRoadmapProgress({
      journey: completedJourney,
      hasBrand: true,
      stageCounts: { ideas: 0, drafts: 0, published: 3 },
    });
    expect(stateOf(progress, 'audience')).toBe('completed');
    expect(progress.currentStepId).toBe('offer');
    // Publishing alone can never complete offer (PR 3: it completes
    // only from its saved record, which this input does not carry) or
    // launch (PR 4).
    expect(stateOf(progress, 'offer')).toBe('current');
    expect(stateOf(progress, 'launch')).toBe('future');
    expect(progress.completedCount).toBe(6);
  });

  it('counts audience evidence out of position, like every evidence step', () => {
    // Two publishes before the journey is even finished: the audience
    // checkmark is real evidence, and the user still works the journey
    // step they are actually on.
    const progress = deriveRoadmapProgress({
      journey: { status: 'in_progress', currentStep: 'person', completedSteps: ['direction'] },
      hasBrand: false,
      stageCounts: { ideas: 0, drafts: 0, published: 2 },
    });
    expect(stateOf(progress, 'audience')).toBe('completed');
    expect(progress.currentStepId).toBe('person');
    expect(progress.backfilled).toBe(true);
  });

  it('the audience step carries its task in the journey shape', () => {
    const audience = ROADMAP_STEPS.find((s) => s.id === 'audience');
    expect(audience?.task?.mission).toBeTruthy();
    expect(audience?.task?.why).toBeTruthy();
    // The finish copy must say completion is automatic — the step has
    // no form and no self-report (decision 4: evidence-only for v1).
    expect(audience?.task?.finish).toContain('on its own');
  });
});

describe('deriveRoadmapProgress — offer completes on its saved description (PR 3)', () => {
  const upToAudience = {
    journey: completedJourney,
    hasBrand: true,
    stageCounts: { ideas: 0, drafts: 0, published: 2 },
  } as const;

  it('is not completed before the answer exists — no record, null, empty, or whitespace', () => {
    for (const savedOffer of [undefined, null, '', '   ']) {
      const progress = deriveRoadmapProgress({ ...upToAudience, savedOffer });
      expect(stateOf(progress, 'offer')).toBe('current');
      expect(stateOf(progress, 'launch')).toBe('future');
      expect(progress.completedCount).toBe(6);
    }
    // And with the field omitted entirely, as surfaces that have not
    // loaded the record yet derive it.
    const progress = deriveRoadmapProgress({ ...upToAudience });
    expect(stateOf(progress, 'offer')).toBe('current');
    expect(progress.currentStepId).toBe('offer');
  });

  it('completes when a description is saved and makes launch current', () => {
    const progress = deriveRoadmapProgress({
      ...upToAudience,
      savedOffer: 'A one-page meal plan for new cooks, $9 as a download.',
    });
    expect(stateOf(progress, 'offer')).toBe('completed');
    expect(progress.currentStepId).toBe('launch');
    expect(progress.completedCount).toBe(7);
    // Launch itself still has no completion evidence (PR 4): a saved
    // offer alone can never finish the roadmap.
    expect(stateOf(progress, 'launch')).toBe('current');
  });

  it('stays completed — more publishes and a longer description change nothing', () => {
    const progress = deriveRoadmapProgress({
      journey: completedJourney,
      hasBrand: true,
      stageCounts: { ideas: 1, drafts: 2, published: 5 },
      savedOffer: 'Meal plans, plus a $29 starter coaching call for new cooks.',
    });
    expect(stateOf(progress, 'offer')).toBe('completed');
    expect(progress.currentStepId).toBe('launch');
    expect(progress.completedCount).toBe(7);
  });

  it('stays completed after the description is edited (PR #88 fix)', () => {
    // The edit flow end to end at the model level: save once, the step
    // completes; edit the saved text (a price change), and deriving
    // progress from the edited description must show the exact same
    // completed state — an edit never un-completes the step.
    const before = deriveRoadmapProgress({
      ...upToAudience,
      savedOffer: 'A one-page meal plan for new cooks, $9 as a download.',
    });
    const edited = editedRoadmapOffer(
      parseRoadmapOffer('user-1', {
        uid: 'user-1',
        version: 1,
        description: 'A one-page meal plan for new cooks, $9 as a download.',
      }),
      'A one-page meal plan for new cooks, now $12 as a download.',
    );
    const after = deriveRoadmapProgress({ ...upToAudience, savedOffer: edited.description });
    expect(stateOf(before, 'offer')).toBe('completed');
    expect(stateOf(after, 'offer')).toBe('completed');
    expect(after.currentStepId).toBe('launch');
    expect(after.completedCount).toBe(before.completedCount);
  });

  it('counts offer evidence out of position, like every past-journey step', () => {
    // A described offer saved before the starting plan is finished:
    // the checkmark is the user's real saved work, and they still work
    // the journey step they are actually on.
    const progress = deriveRoadmapProgress({
      journey: { status: 'in_progress', currentStep: 'person', completedSteps: ['direction'] },
      hasBrand: false,
      stageCounts: noProjects,
      savedOffer: 'A one-page meal plan for new cooks, $9 as a download.',
    });
    expect(stateOf(progress, 'offer')).toBe('completed');
    expect(progress.currentStepId).toBe('person');
    expect(progress.backfilled).toBe(true);
  });

  it('the offer step carries its answer-in-place task in the journey shape', () => {
    const offer = ROADMAP_STEPS.find((s) => s.id === 'offer');
    expect(offer?.task?.mission).toBeTruthy();
    expect(offer?.task?.why).toBeTruthy();
    // The finish copy must say saving completes it — completion comes
    // from the saved record, not from a separate mark-complete action.
    expect(offer?.task?.finish).toContain('completes when you save');
    expect(offer?.task?.question).toBeTruthy();
    expect(offer?.task?.placeholder).toBeTruthy();
  });
});

describe('deriveRoadmapProgress — launch completes on a publish that carried the offer (PR 4, decision 5b)', () => {
  const upToLaunch = {
    journey: completedJourney,
    hasBrand: true,
    stageCounts: { ideas: 0, drafts: 0, published: 2 },
    savedOffer: 'A one-page meal plan for new cooks, $9 as a download.',
  } as const;

  it('is current once the offer is described, until a publish carries it', () => {
    for (const publishedWithOffer of [undefined, false]) {
      const progress = deriveRoadmapProgress({ ...upToLaunch, publishedWithOffer });
      expect(stateOf(progress, 'launch')).toBe('current');
      expect(progress.currentStepId).toBe('launch');
      expect(progress.completedCount).toBe(7);
      expect(progress.allCompleted).toBe(false);
    }
  });

  it('does not complete from publishes alone — the carrying publish needs the self-report snapshot', () => {
    // Five publishes, a described offer, but not one of them marked
    // with the offer checkbox: the launch act — shipping a piece that
    // carries the offer — has not been reported, so the step waits.
    const progress = deriveRoadmapProgress({
      journey: completedJourney,
      hasBrand: true,
      stageCounts: { ideas: 0, drafts: 0, published: 5 },
      savedOffer: 'A one-page meal plan for new cooks, $9 as a download.',
    });
    expect(stateOf(progress, 'launch')).toBe('current');
    expect(progress.completedCount).toBe(7);
    expect(progress.allCompleted).toBe(false);
  });

  it('does not complete from the snapshot without a described offer', () => {
    // The flag alone proves nothing: with no offer record read into
    // the model, offer itself is still the current step and launch
    // cannot check.
    const progress = deriveRoadmapProgress({
      journey: completedJourney,
      hasBrand: true,
      stageCounts: { ideas: 0, drafts: 0, published: 2 },
      publishedWithOffer: true,
    });
    expect(stateOf(progress, 'offer')).toBe('current');
    expect(stateOf(progress, 'launch')).toBe('future');
    expect(progress.completedCount).toBe(6);
    expect(progress.allCompleted).toBe(false);
  });

  it('completes on the described offer plus a carrying publish — the end state', () => {
    const progress = deriveRoadmapProgress({ ...upToLaunch, publishedWithOffer: true });
    expect(stateOf(progress, 'launch')).toBe('completed');
    expect(progress.completedCount).toBe(8);
    expect(progress.allCompleted).toBe(true);
    // All 8 steps checked, and no step is current: the roadmap is
    // finished, not parked on a task. currentStepId still names the
    // last step so surfaces that highlight by id keep working.
    expect(progress.steps.every((s) => s.state === 'completed')).toBe(true);
    expect(progress.steps.filter((s) => s.state === 'current')).toHaveLength(0);
    expect(progress.currentStepId).toBe('launch');
  });

  it('counts launch evidence out of position, like every evidence step', () => {
    // The carrying publish and the described offer are real even while
    // the user is still mid-journey: launch checks, and the user still
    // works the journey step they are actually on.
    const progress = deriveRoadmapProgress({
      journey: { status: 'in_progress', currentStep: 'person', completedSteps: ['direction'] },
      hasBrand: false,
      stageCounts: { ideas: 0, drafts: 0, published: 1 },
      savedOffer: 'A one-page meal plan for new cooks, $9 as a download.',
      publishedWithOffer: true,
    });
    expect(stateOf(progress, 'launch')).toBe('completed');
    expect(progress.currentStepId).toBe('person');
    expect(progress.backfilled).toBe(true);
  });

  it('the launch step carries its task in the journey shape, honestly labeled', () => {
    const launch = ROADMAP_STEPS.find((s) => s.id === 'launch');
    expect(launch?.task?.mission).toBeTruthy();
    expect(launch?.task?.why).toBeTruthy();
    // The mission names the act (the offer goes in a description) and
    // the finish copy labels the checkbox as the user's own report —
    // CreatorOS cannot check YouTube descriptions (decision 5b's
    // honesty condition).
    expect(launch?.task?.mission).toContain('description');
    expect(launch?.task?.finish).toContain('cannot check');
    // An evidence task, not an answer: nothing to write in place.
    expect(launch?.task?.question).toBeUndefined();
  });
});

describe('deriveRoadmapProgress — backfill (decision 7)', () => {
  it('an existing user with a brand and a publish lands mid-roadmap at audience, flagged as backfilled', () => {
    const progress = deriveRoadmapProgress({
      journey: completedJourney,
      hasBrand: true,
      stageCounts: { ideas: 1, drafts: 1, published: 1 },
    });
    expect(progress.currentStepId).toBe('audience');
    expect(progress.completedCount).toBe(5);
    expect(progress.backfilled).toBe(true);
  });

  it('evidence ahead of the journey still checks the steps it proves', () => {
    // A user who built a brand and published before ever finishing the
    // starting plan: the checkmarks are real, and the flag is set so the
    // Roadmap page can say the steps were filled in.
    const progress = deriveRoadmapProgress({
      journey: { status: 'in_progress', currentStep: 'direction', completedSteps: [] },
      hasBrand: true,
      stageCounts: { ideas: 0, drafts: 0, published: 1 },
    });
    expect(progress.currentStepId).toBe('direction');
    expect(stateOf(progress, 'brand')).toBe('completed');
    expect(stateOf(progress, 'first_content')).toBe('completed');
    expect(progress.backfilled).toBe(true);
  });

  it('a no-record account is placed by the same evidence on every surface', () => {
    // The Roadmap page used to add its own no-journey fallback (jump to
    // first_content/brand) that Home and the shell panel lacked. The
    // fallback is removed: with no journey record, the journey steps are
    // simply not done yet, evidence steps still check, and all surfaces
    // derive this identical result from the shared model.
    const progress = deriveRoadmapProgress({
      journey: null,
      hasBrand: true,
      stageCounts: { ideas: 0, drafts: 0, published: 1 },
    });
    expect(progress.currentStepId).toBe('direction');
    expect(stateOf(progress, 'brand')).toBe('completed');
    expect(stateOf(progress, 'first_content')).toBe('completed');
    expect(progress.backfilled).toBe(true);
  });
});

describe('deriveRoadmapProgress — one rule for all three surfaces', () => {
  // Home, the Roadmap route, and the shell panel each build the model's
  // input from the same workspace state (journey record, !!brand, the
  // shared stage counts). Deriving from those shared inputs — including
  // counts built by the shared helper from real project shapes — is what
  // keeps the surfaces in agreement; the PR #70 drift came from one
  // surface feeding the rule a different drafts signal than the others.
  it('derives from stage counts built out of real projects, the way every surface builds them', () => {
    const projects = [
      makeProjectDraft('user-1', { title: 'Fresh idea' }, 'idea'),
      { type: 'content', status: 'Draft', studioStage: 'production' },
      { type: 'content', status: 'Published' },
    ];
    const stageCounts = countProjectsByWorkflowStage(projects);
    expect(stageCounts).toEqual({ ideas: 1, drafts: 1, published: 1 });
    const progress = deriveRoadmapProgress({
      journey: completedJourney,
      hasBrand: true,
      stageCounts,
      publishedCount: stageCounts.published,
    });
    expect(progress.currentStepId).toBe('audience');
    expect(stateOf(progress, 'first_content')).toBe('completed');
  });

  it('always yields exactly one current step, and currentStepId names it', () => {
    const scenarios = [
      { journey: null, hasBrand: false, stageCounts: noProjects },
      {
        journey: {
          status: 'in_progress',
          currentStep: 'small_offer',
          completedSteps: ['direction', 'person'],
        },
        hasBrand: false,
        stageCounts: noProjects,
      },
      { journey: completedJourney, hasBrand: false, stageCounts: noProjects },
      { journey: completedJourney, hasBrand: true, stageCounts: noProjects },
      {
        journey: completedJourney,
        hasBrand: true,
        stageCounts: { ideas: 2, drafts: 2, published: 2 },
      },
      {
        journey: { status: 'not_started', currentStep: 'direction', completedSteps: [] },
        hasBrand: true,
        stageCounts: { ideas: 0, drafts: 0, published: 1 },
      },
      {
        journey: completedJourney,
        hasBrand: true,
        stageCounts: { ideas: 0, drafts: 0, published: 2 },
        savedOffer: 'A one-page meal plan for new cooks, $9 as a download.',
      },
    ] as const;
    for (const input of scenarios) {
      const progress = deriveRoadmapProgress(input);
      const currents = progress.steps.filter((s) => s.state === 'current');
      expect(currents).toHaveLength(1);
      expect(currents[0].stepId).toBe(progress.currentStepId);
      expect(progress.completedCount).toBe(
        progress.steps.filter((s) => s.state === 'completed').length,
      );
    }
  });
});
