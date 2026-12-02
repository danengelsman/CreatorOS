/**
 * Framework-free helpers for the First Dollar journey's completed state:
 * the coach's take on the saved plan (Part 1) and the "Use as a Studio
 * idea" handoff (Part 2).
 *
 * Part 1 reuses the exact AI plumbing the AI Niche Coach already uses: an
 * authenticated POST to /api/gemini/generate via apiFetch, asking for a
 * JSON response shaped by a responseSchema. This module only builds the
 * prompt and parses the reply, so both can be unit-tested without React
 * or a network.
 *
 * Part 2 builds the seed for StudioHub's existing creation path
 * (makeProjectDraft with kind 'idea', persisted by createProjectIfAbsent)
 * plus the deterministic project/operation ids that extend that path's
 * if-absent semantics: a completed journey never changes, so deriving the
 * ids from the owner's uid makes repeat taps land on the same document
 * with the same operation id instead of creating duplicates.
 */
import type { FirstDollarJourney } from '../firstDollarJourney';

/** Same model the existing AI features (niche coach, prompts, mentor) request. */
export const COACH_TAKE_MODEL = 'gemini-3.8-flash';

export interface CoachTake {
  /** One sentence: the user's small offer, sharpened. */
  sharpenedOffer: string;
  /** Concrete refinements for the plan (the prompt asks for 2–3). */
  refinements: string[];
  /** The single clearest next action. */
  nextAction: string;
}

export type JourneyAnswers = FirstDollarJourney['answers'];

const answerText = (answers: JourneyAnswers, step: 'direction' | 'person' | 'small_offer') =>
  (answers[step] || '').trim();

/**
 * Build the prompt for the coach's take. Mirrors AINicheCoach's shape:
 * a coach framing, the user's own material, then the JSON schema spelled
 * out in the prompt alongside the machine-readable responseSchema below.
 */
export function buildCoachTakePrompt(answers: JourneyAnswers): string {
  return `You are a supportive, practical coach for a day-zero content creator working toward their first dollar. The creator just wrote a starting plan by answering three questions. Give them a coach's take on that plan: honest, specific, and encouraging. Build only on what they wrote — do not invent facts about their accounts, audience, or analytics, and do not promise income.

Their starting plan:
- What they know, do, or enjoy that they could help someone with: ${answerText(answers, 'direction')}
- Who it is for, and what that person needs help with: ${answerText(answers, 'person')}
- One small thing they could make or do for them: ${answerText(answers, 'small_offer')}

Return the response as JSON matching this schema:
{
  "sharpenedOffer": "Their small offer rewritten as one clear, specific sentence a stranger could understand",
  "refinements": ["A concrete way to make the plan stronger", "Another concrete refinement", "Optionally, a third refinement"],
  "nextAction": "The single clearest next step they can take this week"
}`;
}

/** JSON response schema for the coach's take, in the shape /api/gemini/generate expects. */
export const COACH_TAKE_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    sharpenedOffer: { type: 'STRING' },
    refinements: { type: 'ARRAY', items: { type: 'STRING' } },
    nextAction: { type: 'STRING' },
  },
  required: ['sharpenedOffer', 'refinements', 'nextAction'],
} as const;

/**
 * Parse the model's reply text into a CoachTake. Returns null for empty,
 * unparseable, or incomplete replies — the caller treats null as an error
 * state, never as a blank take.
 */
export function parseCoachTake(text: unknown): CoachTake | null {
  if (typeof text !== 'string' || !text.trim()) return null;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const sharpenedOffer =
    typeof record.sharpenedOffer === 'string' ? record.sharpenedOffer.trim() : '';
  const nextAction = typeof record.nextAction === 'string' ? record.nextAction.trim() : '';
  const refinements = Array.isArray(record.refinements)
    ? record.refinements
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim())
        .filter(Boolean)
    : [];
  if (!sharpenedOffer || !nextAction || refinements.length === 0) return null;
  return { sharpenedOffer, refinements, nextAction };
}

/**
 * Deterministic Studio project id for a user's journey plan. One journey
 * per user and immutable once completed, so one id per user is enough —
 * and repeat taps target the same document instead of a fresh random id.
 */
export function journeyProjectId(uid: string): string {
  return `first-dollar-plan-${uid}`;
}

/** Operation id stored as the project's studioCreateId by createProjectIfAbsent. */
export function journeyProjectOperationId(uid: string): string {
  return `first-dollar-plan:${uid}`;
}

/** True when an existing project document is the one this handoff created. */
export function isJourneyProject(
  data: { userId?: unknown; studioCreateId?: unknown } | undefined,
  uid: string,
): boolean {
  return !!data && data.userId === uid && data.studioCreateId === journeyProjectOperationId(uid);
}

const TITLE_LIMIT = 100;

/**
 * Cap a project title at TITLE_LIMIT characters on a word boundary.
 * makeProjectDraft already slices the project *name* to 99 characters,
 * but it keeps data.title at full length — a journey answer can run to
 * 1,000 characters, which is unusable as a title. The full answer still
 * appears verbatim in the project body via the seed description.
 */
export function capProjectTitle(raw: string): string {
  const title = raw.trim().replace(/\s+/g, ' ');
  if (title.length <= TITLE_LIMIT) return title;
  const cut = title.slice(0, TITLE_LIMIT - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/**
 * Build the seed for makeProjectDraft(uid, seed, 'idea') from the journey
 * answers and, when present, the coach's take. The take's sharpened offer
 * is the natural title; otherwise the small-offer answer is (falling back
 * to the direction answer). Every answer is carried into the description
 * verbatim, labelled with the question it answered, so nothing the user
 * wrote is lost when the plan becomes a Studio project.
 */
export function buildJourneyProjectSeed(
  answers: JourneyAnswers,
  take: CoachTake | null,
): { title: string; description: string } {
  const direction = answerText(answers, 'direction');
  const person = answerText(answers, 'person');
  const smallOffer = answerText(answers, 'small_offer');
  const title = capProjectTitle(take?.sharpenedOffer || smallOffer || direction);
  const sections = [
    take && `Sharpened offer: ${take.sharpenedOffer}`,
    direction && `What I can help with: ${direction}`,
    person && `Who it is for: ${person}`,
    smallOffer && `The small offer: ${smallOffer}`,
    take &&
      take.refinements.length > 0 &&
      `Coach's refinements:\n${take.refinements.map((item) => `- ${item}`).join('\n')}`,
    take && `Next action: ${take.nextAction}`,
  ].filter(Boolean);
  return { title, description: sections.join('\n\n') };
}
