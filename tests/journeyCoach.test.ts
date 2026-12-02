import { describe, expect, it } from 'vitest';
import {
  buildCoachTakePrompt,
  buildJourneyProjectSeed,
  capProjectTitle,
  COACH_TAKE_MODEL,
  COACH_TAKE_RESPONSE_SCHEMA,
  isJourneyProject,
  journeyProjectId,
  journeyProjectOperationId,
  parseCoachTake,
  type CoachTake,
} from '../src/components/journeyCoach';

const answers = {
  direction: 'I enjoy teaching friends how to cook affordable meals',
  person: 'New cooks who need quick dinners on a small budget',
  small_offer: 'A one-page meal plan for their first week',
};

const take: CoachTake = {
  sharpenedOffer: 'A one-page weekly meal plan that gives new cooks five quick, cheap dinners.',
  refinements: ['Name the budget per dinner in the plan', 'Offer the plan as a printable PDF'],
  nextAction: 'Draft the five dinners and show the plan to one new cook this week.',
};

describe("coach's take prompt construction", () => {
  it('uses the same model as the existing AI features', () => {
    expect(COACH_TAKE_MODEL).toBe('gemini-3.8-flash');
  });

  it('frames the request as a supportive coach for a day-zero creator', () => {
    const prompt = buildCoachTakePrompt(answers);
    expect(prompt).toContain('supportive, practical coach');
    expect(prompt).toContain('first dollar');
    expect(prompt).toContain('do not promise income');
  });

  it('feeds all three saved answers into the prompt', () => {
    const prompt = buildCoachTakePrompt(answers);
    expect(prompt).toContain(answers.direction);
    expect(prompt).toContain(answers.person);
    expect(prompt).toContain(answers.small_offer);
  });

  it('asks for the take as JSON matching the response schema fields', () => {
    const prompt = buildCoachTakePrompt(answers);
    expect(prompt).toContain('"sharpenedOffer"');
    expect(prompt).toContain('"refinements"');
    expect(prompt).toContain('"nextAction"');
    expect(Object.keys(COACH_TAKE_RESPONSE_SCHEMA.properties)).toEqual([
      'sharpenedOffer',
      'refinements',
      'nextAction',
    ]);
    expect(COACH_TAKE_RESPONSE_SCHEMA.required).toEqual([
      'sharpenedOffer',
      'refinements',
      'nextAction',
    ]);
  });
});

describe("coach's take response parsing", () => {
  it('parses a complete reply', () => {
    expect(parseCoachTake(JSON.stringify(take))).toEqual(take);
  });

  it('trims fields and drops blank refinements', () => {
    const parsed = parseCoachTake(
      JSON.stringify({
        sharpenedOffer: '  A sharper offer. ',
        refinements: [' One ', '', 'Two'],
        nextAction: ' Do it this week. ',
      }),
    );
    expect(parsed).toEqual({
      sharpenedOffer: 'A sharper offer.',
      refinements: ['One', 'Two'],
      nextAction: 'Do it this week.',
    });
  });

  it('returns null for empty or non-string replies', () => {
    expect(parseCoachTake('')).toBeNull();
    expect(parseCoachTake('   ')).toBeNull();
    expect(parseCoachTake(undefined)).toBeNull();
    expect(parseCoachTake(null)).toBeNull();
  });

  it('returns null for unparseable replies', () => {
    expect(parseCoachTake('Here is your take: be great!')).toBeNull();
    expect(parseCoachTake('{sharpenedOffer:')).toBeNull();
  });

  it('returns null when a required field is missing or blank', () => {
    expect(parseCoachTake(JSON.stringify({ refinements: ['x'], nextAction: 'y' }))).toBeNull();
    expect(
      parseCoachTake(JSON.stringify({ sharpenedOffer: 'x', refinements: [], nextAction: 'y' })),
    ).toBeNull();
    expect(
      parseCoachTake(JSON.stringify({ sharpenedOffer: 'x', refinements: ['y'], nextAction: ' ' })),
    ).toBeNull();
  });
});

describe('journey → Studio project handoff', () => {
  it('derives deterministic, per-user project and operation ids', () => {
    expect(journeyProjectId('user-a')).toBe('first-dollar-plan-user-a');
    expect(journeyProjectId('user-a')).toBe(journeyProjectId('user-a'));
    expect(journeyProjectId('user-a')).not.toBe(journeyProjectId('user-b'));
    expect(journeyProjectOperationId('user-a')).toBe('first-dollar-plan:user-a');
  });

  it('recognizes only the project this handoff created', () => {
    expect(
      isJourneyProject(
        { userId: 'user-a', studioCreateId: journeyProjectOperationId('user-a') },
        'user-a',
      ),
    ).toBe(true);
    expect(
      isJourneyProject({ userId: 'user-a', studioCreateId: 'some-other-operation' }, 'user-a'),
    ).toBe(false);
    expect(
      isJourneyProject(
        { userId: 'user-b', studioCreateId: journeyProjectOperationId('user-a') },
        'user-a',
      ),
    ).toBe(false);
    expect(isJourneyProject(undefined, 'user-a')).toBe(false);
  });

  it('uses the small-offer answer as the title when there is no take', () => {
    const seed = buildJourneyProjectSeed(answers, null);
    expect(seed.title).toBe(answers.small_offer);
    expect(seed.description).toContain(answers.direction);
    expect(seed.description).toContain(answers.person);
    expect(seed.description).toContain(answers.small_offer);
  });

  it('falls back to the direction answer when the small offer is missing', () => {
    const seed = buildJourneyProjectSeed({ direction: answers.direction }, null);
    expect(seed.title).toBe(answers.direction);
  });

  it("uses the coach's sharpened offer as the title when a take exists", () => {
    const seed = buildJourneyProjectSeed(answers, take);
    expect(seed.title).toBe(take.sharpenedOffer);
    expect(seed.description).toContain(take.sharpenedOffer);
    expect(seed.description).toContain(answers.direction);
    expect(seed.description).toContain(answers.person);
    expect(seed.description).toContain(answers.small_offer);
    for (const refinement of take.refinements) expect(seed.description).toContain(refinement);
    expect(seed.description).toContain(take.nextAction);
  });

  it('caps long titles on a word boundary while keeping the full answer in the body', () => {
    const longOffer = `A detailed weekly meal plan ${'with many extra words '.repeat(10)}for new cooks`;
    const seed = buildJourneyProjectSeed({ ...answers, small_offer: longOffer }, null);
    expect(seed.title.length).toBeLessThanOrEqual(100);
    expect(seed.title.endsWith('…')).toBe(true);
    expect(seed.description).toContain(longOffer);
    expect(capProjectTitle('Short title')).toBe('Short title');
  });
});
