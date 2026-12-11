// Avatar Style sub-category for the Video Studio's AI Avatar setting.
//
// Shown only when Video Style = AI Avatar, under Avatar Properties. The list
// and descriptions are the research-backed spec approved by Dan on
// 2026-12-11 (see goals/creatoros-video-studio-feature spec). A style only
// adds its own language to the generation prompt — it never changes the
// user's clothing or background fields.

export interface AvatarStyleOption {
  /** Exact label shown in the Avatar Style picker. */
  label: string;
  /** One-line description shown under the picker in the UI. */
  uiDescription: string;
  /** Natural-language direction appended to the generation prompt. */
  promptDescription: string;
}

export const AVATAR_STYLES: readonly AvatarStyleOption[] = [
  {
    label: 'Everyday Creator',
    uiDescription:
      'Casual, natural look filmed in a cozy home setting—feels like a real person talking to a friend.',
    promptDescription:
      'a casual, natural presenter in a cozy home setting (living room or bright kitchen), natural light, feels like a real person talking to a friend',
  },
  {
    label: 'Podcast Host',
    uiDescription:
      'Seated at a studio mic with headphones for a credible, conversational show vibe.',
    promptDescription:
      'a presenter seated at a podcast studio desk with a boom microphone and over-ear headphones, warm studio lighting, conversational show setting',
  },
  {
    label: 'Clean Studio',
    uiDescription:
      'Simple, distraction-free presenter on a solid neutral backdrop—great for tutorials and slides.',
    promptDescription:
      'a presenter against a simple solid neutral studio backdrop, clean commercial lighting, distraction-free',
  },
  {
    label: '3D Character',
    uiDescription:
      'Expressive animated 3D avatar that brings stories and commentary to life without showing a real face.',
    promptDescription:
      'an expressive stylized 3D animated character presenter, playful, clearly animated rather than a real photorealistic person',
  },
  {
    label: 'Modern Professional',
    uiDescription: 'Smart-casual look in a warm, modern workspace—polished without feeling stiff.',
    promptDescription:
      'a smart-casual presenter (sweater or relaxed blazer) in a warm modern workspace, polished but relaxed, not a formal corporate office',
  },
] as const;

export const DEFAULT_AVATAR_STYLE = 'Everyday Creator';

/** Look up a style by label, falling back to the default style. */
export function getAvatarStyle(label: string): AvatarStyleOption {
  return AVATAR_STYLES.find((s) => s.label === label) ?? AVATAR_STYLES[0];
}

/**
 * The prompt segment for the selected Avatar Style. Returns an empty string
 * unless the video style is 'avatar', so faceless/upload prompts never carry
 * avatar style language.
 */
export function avatarStylePromptSegment(
  videoStyle: 'faceless' | 'avatar' | 'upload',
  avatarStyle: string,
): string {
  if (videoStyle !== 'avatar') return '';
  const style = getAvatarStyle(avatarStyle);
  return `Avatar style (${style.label}): ${style.promptDescription}. `;
}
