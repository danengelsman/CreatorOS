import { describe, expect, it } from 'vitest';

import { ROADMAP_STEPS } from '../src/components/RoadmapStepper';
import { deriveRoadmapProgress } from '../src/roadmapProgress';
import { JOURNEY_STEPS } from '../src/firstDollarJourney';
import {
  countProjectsByWorkflowStage,
  getPipelineColumn,
  makeProjectDraft,
} from '../src/components/studio/studioHubHelpers';

// PR "True numbers everywhere": Home, the Roadmap route, and the shell's
// Roadmap panel used to each define their own copy of the 8-step roadmap
// (with divergent wording) and their own stage counts (Ideas hardcoded to
// 0, drafts/published matched against lowercase status strings, so real
// projects — created with status 'Draft' — were missed). These tests pin
// the shared sources both fixes rely on: the one ROADMAP_STEPS list, and
// the one counting helper every surface now calls.
describe('ROADMAP_STEPS — the one shared roadmap list', () => {
  it('has the 8 steps in roadmap order with their phases', () => {
    expect(ROADMAP_STEPS.map((s) => s.id)).toEqual([
      'direction',
      'person',
      'small_offer',
      'brand',
      'first_content',
      'audience',
      'offer',
      'launch',
    ]);
    expect(ROADMAP_STEPS.map((s) => s.phase)).toEqual([
      'discover',
      'discover',
      'build',
      'build',
      'build',
      'monetize',
      'monetize',
      'monetize',
    ]);
  });

  it('agrees with the First Dollar journey on the first three steps', () => {
    for (const [index, journeyStep] of JOURNEY_STEPS.entries()) {
      const step = ROADMAP_STEPS[index];
      expect(step.id).toBe(journeyStep.id);
      expect(step.title).toBe(journeyStep.title);
      // The roadmap description is the journey mission's opening, never a
      // divergent retelling.
      expect(journeyStep.mission.startsWith(step.description)).toBe(true);
    }
  });

  it('keeps compact variants on the same objects, only where a surface needs them', () => {
    const byId = new Map(ROADMAP_STEPS.map((s) => [s.id, s]));
    // The shell panel's shortened titles exist for exactly the two steps it
    // used to shorten, as fields on the shared step objects.
    expect(byId.get('direction')?.shortTitle).toBe('Choose a direction');
    expect(byId.get('person')?.shortTitle).toBe('Name one person');
    for (const step of ROADMAP_STEPS) {
      if (step.shortTitle) expect(step.shortTitle.length).toBeLessThan(step.title.length);
      if (step.shortDescription) {
        expect(step.shortDescription.length).toBeLessThan(step.description.length);
      }
    }
    expect(ROADMAP_STEPS.filter((s) => s.shortDescription).map((s) => s.id)).toEqual([
      'direction',
      'person',
      'small_offer',
      'audience',
    ]);
  });
});

describe('shared stage counts — the numbers Home and Roadmap now display', () => {
  it("counts a fresh project (status 'Draft', capital D) instead of reporting 0 ideas", () => {
    const fresh = makeProjectDraft('user-1', { title: 'Oil change basics' }, 'idea');
    // The old per-page logic (status === 'draft', Ideas fixed at 0) saw
    // nothing here; the shared helper sees the idea.
    expect(countProjectsByWorkflowStage([fresh])).toEqual({ ideas: 1, drafts: 0, published: 0 });
  });

  it('tallies every project into exactly the column the hub lists put it in', () => {
    const projects = [
      makeProjectDraft('user-1', { title: 'Fresh idea' }, 'idea'),
      { type: 'content', status: 'Draft', studioStage: 'production' },
      { type: 'content', status: 'Draft', scheduledDate: '2026-12-10' },
      { type: 'content', status: 'Published' },
      { type: 'content', status: 'Draft', published: true },
      { type: 'event', status: 'Published' },
    ];
    const manual = { ideas: 0, drafts: 0, published: 0 };
    for (const project of projects) {
      if (project?.type !== 'content') continue;
      const column = getPipelineColumn(project);
      if (column === 'ideation') manual.ideas += 1;
      else if (column === 'production') manual.drafts += 1;
      else manual.published += 1;
    }
    expect(manual).toEqual({ ideas: 1, drafts: 2, published: 2 });
    expect(countProjectsByWorkflowStage(projects)).toEqual(manual);
  });
});

// Codex finding on PR #70: PR 1 aligned Home's current-step heuristic with
// the shared stage counts, but the shell's Roadmap panel kept its own
// hasDrafts — a raw status test, `(p.status || 'Draft') === 'draft'` — so
// for a completed journey plus one fresh project (status 'Draft', no
// studioStage: an idea under the shared pipeline logic, not a draft) Home
// and the panel derived different current steps. The fix derived the
// shell's drafts evidence from countProjectsByWorkflowStage too, and moved
// the current-step rule itself into one shared function so the three
// surfaces (Home, Roadmap route, shell panel) cannot drift again.
//
// Framework item 1, PR 1 supersedes that rule: the current step is now
// derived by deriveRoadmapProgress (src/roadmapProgress.ts) from per-step
// evidence, and the scenarios the old roadmapCurrentStepId tests pinned
// are re-pinned here against the model. Two expectations change
// deliberately, both because the old rule sat the user on a step their
// own evidence already completed:
// - completed journey + brand used to stop AT brand; brand now completes
//   on that evidence and the current step advances to first_content.
// - completed journey + nothing used to fall back to direction; the
//   journey steps are complete (their evidence is the user's answers),
//   so the current step is brand, the first step not yet done.
describe('deriveRoadmapProgress — the one derivation every surface shares', () => {
  const completed = {
    status: 'completed',
    currentStep: 'small_offer',
    completedSteps: ['direction', 'person', 'small_offer'],
  } as const;
  const noProjects = { ideas: 0, drafts: 0, published: 0 };

  it('follows the journey while it is in progress, and starts at direction without one', () => {
    expect(
      deriveRoadmapProgress({ journey: null, hasBrand: false, stageCounts: noProjects })
        .currentStepId,
    ).toBe('direction');
    expect(
      deriveRoadmapProgress({
        journey: { status: 'in_progress', currentStep: 'person', completedSteps: ['direction'] },
        hasBrand: true,
        stageCounts: { ideas: 1, drafts: 1, published: 0 },
      }).currentStepId,
    ).toBe('person');
  });

  it('advances past brand on brand evidence, and to brand when nothing past the journey is done', () => {
    expect(
      deriveRoadmapProgress({
        journey: completed,
        hasBrand: true,
        stageCounts: { ideas: 0, drafts: 1, published: 0 },
      }).currentStepId,
    ).toBe('first_content');
    expect(
      deriveRoadmapProgress({ journey: completed, hasBrand: true, stageCounts: noProjects })
        .currentStepId,
    ).toBe('first_content');
    expect(
      deriveRoadmapProgress({ journey: completed, hasBrand: false, stageCounts: noProjects })
        .currentStepId,
    ).toBe('brand');
  });

  it('regression: a lone fresh project is an idea, not draft or publish evidence', () => {
    const projects = [makeProjectDraft('user-1', { title: 'Fresh idea' }, 'idea')];
    // The shell's old raw-status test saw a draft here; the shared counts —
    // what every surface reads now — see an idea and nothing else. Under
    // the progress model the idea alone moves nothing past the journey:
    // without a brand the current step is brand; with one, first_content.
    const stageCounts = countProjectsByWorkflowStage(projects);
    expect(stageCounts).toEqual({ ideas: 1, drafts: 0, published: 0 });
    expect(
      deriveRoadmapProgress({ journey: completed, hasBrand: false, stageCounts }).currentStepId,
    ).toBe('brand');
    expect(
      deriveRoadmapProgress({ journey: completed, hasBrand: true, stageCounts }).currentStepId,
    ).toBe('first_content');
  });

  it('a project actually in the Drafts stage holds first_content at current until it publishes', () => {
    const projects = [
      makeProjectDraft('user-1', { title: 'Fresh idea' }, 'idea'),
      { type: 'content', status: 'Draft', studioStage: 'production' },
    ];
    const stageCounts = countProjectsByWorkflowStage(projects);
    expect(stageCounts.drafts).toBe(1);
    const progress = deriveRoadmapProgress({
      journey: completed,
      hasBrand: true,
      stageCounts,
      publishedCount: stageCounts.published,
    });
    expect(progress.currentStepId).toBe('first_content');
    expect(progress.steps.find((s) => s.stepId === 'first_content')?.state).toBe('current');
  });
});
