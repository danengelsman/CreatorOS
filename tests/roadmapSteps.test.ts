import { describe, expect, it } from 'vitest';

import { ROADMAP_STEPS } from '../src/components/RoadmapStepper';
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
