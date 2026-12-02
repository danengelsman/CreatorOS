import { describe, expect, it } from 'vitest';
import {
  buildMentorContents,
  MENTOR_INPUT_PLACEHOLDER,
  MENTOR_MODEL,
  MENTOR_SUGGESTION_CHIPS,
  type MentorMessage,
} from '../src/components/premium/mentorChat';

describe('AI Mentor chat prompt construction', () => {
  it('uses the same model as the existing AI features', () => {
    expect(MENTOR_MODEL).toBe('gemini-3.8-flash');
  });

  it('ships the exact mockup suggestion chips and input placeholder', () => {
    expect(MENTOR_SUGGESTION_CHIPS).toEqual([
      'Help me choose a topic',
      'Turn my idea into a draft',
      'How do I find my audience?',
    ]);
    expect(MENTOR_INPUT_PLACEHOLDER).toBe(
      'Ask anything about your content, audience, or next step…',
    );
  });

  it('frames the request as the CreatorOS AI Mentor', () => {
    const contents = buildMentorContents([{ role: 'user', text: 'Help me choose a topic' }]);
    expect(contents).toContain('You are the CreatorOS AI Mentor');
    expect(contents).toContain('first dollar');
  });

  it('ends a first message with the Mentor cue', () => {
    const contents = buildMentorContents([{ role: 'user', text: 'Help me choose a topic' }]);
    expect(contents).toContain('Creator: Help me choose a topic');
    expect(contents.trimEnd().endsWith('Mentor:')).toBe(true);
  });

  it('includes the full prior transcript in order for follow-up turns', () => {
    const history: MentorMessage[] = [
      { role: 'user', text: 'I make videos about home cooking.' },
      { role: 'mentor', text: 'Start with one repeatable series.' },
      { role: 'user', text: 'How do I find my audience?' },
    ];
    const contents = buildMentorContents(history);
    const creatorFirst = contents.indexOf('Creator: I make videos about home cooking.');
    const mentorReply = contents.indexOf('Mentor: Start with one repeatable series.');
    const creatorFollowUp = contents.indexOf('Creator: How do I find my audience?');
    expect(creatorFirst).toBeGreaterThan(-1);
    expect(mentorReply).toBeGreaterThan(creatorFirst);
    expect(creatorFollowUp).toBeGreaterThan(mentorReply);
    expect(contents.trimEnd().endsWith('Mentor:')).toBe(true);
  });
});
