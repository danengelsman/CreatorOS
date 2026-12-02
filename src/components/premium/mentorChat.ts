/**
 * Framework-free helpers for the dashboard AI Mentor chat panel.
 *
 * The panel reuses the exact AI plumbing the Studio prompts feature
 * (PerfectPromptCopilot) already uses: an authenticated POST to
 * /api/gemini/generate via apiFetch, with the model framed by an
 * instruction preamble inside a single `contents` string. This module
 * only builds that string — framing plus the conversation transcript —
 * so it can be unit-tested without React or a network.
 */

export type MentorRole = 'user' | 'mentor';

export interface MentorMessage {
  role: MentorRole;
  text: string;
}

/** Same model the existing AI features (prompts, niche coach) request. */
export const MENTOR_MODEL = 'gemini-3.8-flash';

/** Suggestion chips from the design mockup; clicking one sends it as a message. */
export const MENTOR_SUGGESTION_CHIPS: readonly string[] = [
  'Help me choose a topic',
  'Turn my idea into a draft',
  'How do I find my audience?',
];

export const MENTOR_INPUT_PLACEHOLDER = 'Ask anything about your content, audience, or next step…';

const MENTOR_FRAMING = `You are the CreatorOS AI Mentor, a supportive and practical coach for a day-zero content creator working toward their first dollar. Give clear, specific, encouraging guidance about their content, audience, and next step. Keep answers focused and actionable, in plain language, and end with one concrete next step when that helps. Do not claim to be human and do not invent facts about the creator's accounts or analytics.`;

/**
 * Build the `contents` string for /api/gemini/generate from the whole
 * conversation. The final entry of `conversation` must be the creator's
 * latest message; the returned string ends with the "Mentor:" cue the
 * model continues from.
 */
export function buildMentorContents(conversation: readonly MentorMessage[]): string {
  const transcript = conversation
    .map((message) => `${message.role === 'user' ? 'Creator' : 'Mentor'}: ${message.text}`)
    .join('\n\n');
  return `${MENTOR_FRAMING}\n\nConversation so far:\n${transcript}\n\nMentor:`;
}
