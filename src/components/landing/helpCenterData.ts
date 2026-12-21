// The public Help Center's content, copied from the real in-app Help
// Center (src/components/HelpCenter.tsx): the same seven documentation
// sections and the same four frequently asked questions, word for word
// where they are visitor-facing. The in-app page also carries a support
// ticket form that needs a signed-in account; that part is deliberately
// not here — this page instead points signed-in users to it in words.

export const HELP_CENTER_SECTIONS = [
  {
    id: 'getting-started',
    title: 'Getting Started',
    description: 'Learn the fundamentals and OS setup.',
  },
  {
    id: 'branding',
    title: 'Branding Engine',
    description: 'Define your digital DNA and style guide.',
  },
  {
    id: 'studio-workflow',
    title: 'Content Studio',
    description: 'Write, polish, and repurpose content.',
  },
  {
    id: 'scene-planner',
    title: 'Scene Planner',
    description: 'Segment scripts into timed visual beats.',
  },
  {
    id: 'retention-lab',
    title: 'Retention Lab',
    description: 'Diagnose and optimize your video hooks.',
  },
  {
    id: 'video-studio',
    title: 'Video Studio',
    description: 'AI video generation and playback.',
  },
  {
    id: 'first-dollar',
    title: 'First Dollar',
    description: 'Track your monetization journey.',
  },
] as const;

export const HELP_CENTER_FAQS = [
  {
    id: 'faq-1',
    question: 'How do I generate a new brand identity?',
    answer:
      'Navigate to the Brand tab and enter a brief description of your desired style. The AI will generate a complete identity guide.',
  },
  {
    id: 'faq-2',
    question: 'What is the Retention Lab?',
    answer:
      'The Retention Lab analyzes your intro script and gives a retention score, drop-off heatmap, and 5 optimized hook rewrites to maximize first 5-second hold.',
  },
  {
    id: 'faq-3',
    question: 'How do I use the Scene Planner?',
    answer:
      'In the Create tab, go to Scene Planner. Paste your script, and it will divide it into visual beats with stock queries and AI image prompts.',
  },
  {
    id: 'faq-4',
    question: 'How do I contact support?',
    answer:
      'Use the Account Support section at the bottom of this page to submit a new support ticket.',
  },
] as const;
