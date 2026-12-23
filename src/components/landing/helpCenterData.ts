// The Help Center's content — the single source for BOTH the public
// Help Center page (src/components/landing/HelpCenterPage.tsx) and the
// in-app Help Center and articles (src/components/HelpCenter.tsx and
// src/components/HelpArticle.tsx). All three render the sections,
// articles, and FAQs defined here, so the public and in-app wording
// cannot drift apart. (Before this file became the single source, the
// in-app articles were a separate hand-written copy that had picked up
// claims the app does not back up — TikTok analytics, the Retention
// Lab's "80%" figure, the First Dollar subscriber tiers — and the
// public text below is the claim-checked wording both sides now use.)
//
// The one deliberate difference between the two readers: FAQ #4's
// answer. The answer stored here is the public one — it tells a
// logged-out reader where tickets live and publishes the support email
// Dan confirmed he monitors (danengelsman@gmail.com, confirmed
// Dec 20, 2026). The in-app Help Center swaps in an answer pointing at
// the ticket form at the bottom of that same page, which is true there
// and false on the public page.
//
// Features that are planned but not yet in the app are never described
// as if they existed. They appear only inside a 'coming-soon' block,
// which both renderers draw as a clearly labeled "Coming soon" callout,
// separate from the descriptions of features that work today. Two
// kinds of coming-soon notes exist today: planned Video Studio
// features (Ken Burns motion and voice profiles), and a walkthrough
// video for each article's topic — the old in-app articles carried a
// per-article walkthrough placeholder, and Dan decided on 2026-12-23
// that walkthrough videos are a planned feature too, so each article
// ends with one, titled after its old placeholder.
//
// Article body text uses **bold** (and *italic*) markers, rendered by
// both help pages.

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

export type HelpArticleBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; text: string }
  | { type: 'list'; ordered?: boolean; items: string[] }
  | { type: 'tip'; text: string }
  | { type: 'callout'; title: string; text: string }
  | { type: 'cards'; cards: { title: string; text: string }[] }
  // A planned feature that is NOT in the app yet. Renderers must draw
  // this as a labeled "Coming soon" callout, never as a description of
  // something that works today.
  | { type: 'coming-soon'; title: string; text: string };

export interface HelpArticleContent {
  title: string;
  blocks: HelpArticleBlock[];
}

export const HELP_CENTER_ARTICLES: Record<
  (typeof HELP_CENTER_SECTIONS)[number]['id'],
  HelpArticleContent
> = {
  'getting-started': {
    title: 'Getting Started',
    blocks: [
      {
        type: 'paragraph',
        text: 'Welcome to CreatorOS! This guide will help you set up your workspace, connect your accounts, and start creating content that converts.',
      },
      { type: 'heading', text: '1. Profile & Connections' },
      {
        type: 'paragraph',
        text: 'Start by opening your **Profile** — the user card at the bottom of the sidebar. In the **Integrations** section there, connect your YouTube channel with read-only access to sync your real statistics: views, subscribers, and videos. You can also connect TikTok to link your account for display; TikTok analytics are not available yet, because TikTok requires audit approval for data access.',
      },
      { type: 'heading', text: '2. Setting Up Your Brand' },
      {
        type: 'paragraph',
        text: 'Before creating content, navigate to the **Brand Kit** tab. Tell our AI about your niche (e.g., "Minimalist tech reviews"), and we\'ll generate a complete style guide—colors, typography, and voice—that will anchor all your generated content.',
      },
      {
        type: 'tip',
        text: 'Pro Tip: Your Brand Voice is used across the OS. If you find your generated scripts sound too formal, adjust your Brand Voice in your Brand Kit to be "casual" or "witty."',
      },
      {
        type: 'coming-soon',
        title: "On the way: the 'OS Setup Walkthrough' video",
        text: 'A walkthrough video for this topic is planned — setting up your workspace and connecting your accounts, shown on screen step by step. It is not in the app yet; the written guide above covers the same steps today.',
      },
    ],
  },
  branding: {
    title: 'Branding Engine',
    blocks: [
      {
        type: 'paragraph',
        text: 'The Branding Engine is the heart of your digital DNA. It ensures consistency across all your platforms.',
      },
      { type: 'heading', text: 'Creating a Brand Guide' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Navigate to the **Brand Kit** tab.',
          'Enter a description of your content and vibe (e.g., "High-energy fitness tutorials").',
          'Click **Create My Brand Kit**.',
          'Review your new Color Palette, Typography rules, and Tone of Voice.',
        ],
      },
      { type: 'heading', text: 'Generating a Logo' },
      {
        type: 'paragraph',
        text: 'Once your brand is defined, scroll down to the Brand Logo section. The system will use your new color palette to generate a custom logo for your brand.',
      },
      { type: 'heading', text: 'AI Avatar Generator' },
      {
        type: 'paragraph',
        text: 'Need a profile picture for your CreatorOS account? Open the **Profile** page and click the **AI Avatar Generator** button to create a custom profile picture using text prompts or photo transformations.',
      },
      {
        type: 'coming-soon',
        title: "On the way: the 'Designing Your Digital DNA' video",
        text: 'A walkthrough video for this topic is planned — building a brand guide and generating a logo, shown on screen step by step. It is not in the app yet; the written guide above covers the same steps today.',
      },
    ],
  },
  'studio-workflow': {
    title: 'Content Studio',
    blocks: [
      {
        type: 'paragraph',
        text: 'The Content Studio is your primary writing environment. It includes the script editor, AI polish tools, and connects directly to the Scene Planner and Retention Lab.',
      },
      { type: 'heading', text: 'Drafting & Polishing' },
      {
        type: 'paragraph',
        text: 'Start typing your script or blog post. When a draft needs a pass, use the **Auto-Polish** button to polish the whole draft in one go — it tightens the flow and impact of the full text.',
      },
      {
        type: 'cards',
        cards: [
          {
            title: 'Hook Optimization',
            text: 'Once your draft is ready, switch to the **Retention Lab** tab to optimize your opening lines.',
          },
          {
            title: 'Visual Planning',
            text: 'Switch to the **Scene Planner** tab to break your script down into camera shots.',
          },
        ],
      },
      {
        type: 'coming-soon',
        title: "On the way: the 'Writing Faster with AI' video",
        text: 'A walkthrough video for this topic is planned — drafting a script and running Auto-Polish, shown on screen step by step. It is not in the app yet; the written guide above covers the same steps today.',
      },
    ],
  },
  'scene-planner': {
    title: 'Scene Planner',
    blocks: [
      {
        type: 'paragraph',
        text: 'The Scene Planner takes your finished script and automatically segments it into timed visual beats, assigning camera shot lists and generating visual concepts.',
      },
      { type: 'heading', text: 'How to use the Scene Planner' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Write your script in the **Content Studio (Editor)**.',
          'Click the **Scene Planner** tab at the top of the editor.',
          'Click **Segment Script into Visual Beats**.',
          'The AI will read your script and generate a timeline with estimated durations.',
        ],
      },
      {
        type: 'callout',
        title: 'Understanding the Output',
        text: 'For every beat, the Planner gives you two options: **Plan A** (a generic search query you can use on stock video sites) and **Plan B** (a detailed AI image prompt you can use in the Video Studio).',
      },
      {
        type: 'coming-soon',
        title: "On the way: the 'Automated Shot Lists' video",
        text: 'A walkthrough video for this topic is planned — turning a finished script into timed visual beats, shown on screen step by step. It is not in the app yet; the written guide above covers the same steps today.',
      },
    ],
  },
  'retention-lab': {
    title: 'Retention Lab',
    blocks: [
      {
        type: 'paragraph',
        text: 'The first 5 seconds of a video decide whether viewers keep watching. The Retention Lab diagnoses your video hook and provides algorithmic optimizations to keep viewers watching.',
      },
      { type: 'heading', text: 'Diagnosing Your Hook' },
      {
        type: 'paragraph',
        text: "Paste the first 2-3 sentences of your script into the lab. Click analyze, and our AI will simulate a viewer's attention span, providing a score out of 100%.",
      },
      { type: 'heading', text: 'Applying Optimizations' },
      {
        type: 'paragraph',
        text: 'The Lab will generate 5 alternative hooks (e.g., "Curiosity Gap", "Negative Framework"). Click **Apply to Editor** on the one you like best to replace your original draft. Pay attention to the *Visual Pattern Disrupt* suggestions to pair your words with sudden visual changes.',
      },
      {
        type: 'coming-soon',
        title: "On the way: the 'Fixing Your Hooks' video",
        text: 'A walkthrough video for this topic is planned — diagnosing a weak hook and applying a stronger one, shown on screen step by step. It is not in the app yet; the written guide above covers the same steps today.',
      },
    ],
  },
  'video-studio': {
    title: 'Video Studio',
    blocks: [
      {
        type: 'paragraph',
        text: 'The Video Studio brings your Scene Plan to life. Turn your script into an AI-generated video — faceless, or led by an AI avatar — and preview the result right in the app.',
      },
      { type: 'heading', text: 'Generating a Video' },
      {
        type: 'list',
        items: [
          "**Style:** Choose a faceless video or an AI avatar presenter, and set the avatar's look and the background style.",
          "**Script:** Enter the script your video should follow — it becomes the video's narrative — and add any text overlay you want on screen.",
          '**Format:** Pick 9:16 for vertical video or 16:9 for widescreen, choose a length, then generate and watch the result in the preview player.',
        ],
      },
      { type: 'heading', text: 'Scene-by-Scene Storyboards' },
      {
        type: 'paragraph',
        text: 'Working from a Scene Plan? The storyboard lets you generate a video clip for each scene, then assemble the clips into one final video.',
      },
      {
        type: 'coming-soon',
        title: 'On the way: Ken Burns motion and voice profiles',
        text: 'Two Video Studio additions are planned but are not in the app yet. **Ken Burns-style motion** will add gentle pan and zoom movement (such as Pan Left and Zoom In) to still images in the preview player. **Voice profiles** will let you save a narration voice once and reuse it across videos, instead of setting one up each time. This note moves into the main guide as each feature ships.',
      },
      {
        type: 'coming-soon',
        title: "On the way: the 'Prototyping a Video' video",
        text: 'A walkthrough video for this topic is planned — generating a video from a script and previewing the result, shown on screen step by step. It is not in the app yet; the written guide above covers the same steps today.',
      },
    ],
  },
  'first-dollar': {
    title: 'First Dollar',
    blocks: [
      {
        type: 'paragraph',
        text: "Don't wait for ad revenue. The First Dollar path, on your Home page, walks you through planning your first small offer — starting from wherever your audience is today.",
      },
      { type: 'heading', text: 'How the Path Works' },
      {
        type: 'paragraph',
        text: 'The path has three short steps, and your answers are saved to your account so you can revisit them any time:',
      },
      {
        type: 'list',
        ordered: true,
        items: [
          '**Choose a direction you can start with.** Write down one skill, experience, or interest you could share with someone else.',
          '**Name one person you can help.** Describe a specific person and one problem they have related to your direction.',
          '**Sketch a small way to help.** Describe one small, concrete thing you could make or do for that person — an idea to test, not a finished product.',
        ],
      },
      {
        type: 'paragraph',
        text: 'A starting point from your own life is easier to test than a niche chosen from a trend list, and one specific person is easier to help than an audience in the abstract.',
      },
      {
        type: 'coming-soon',
        title: "On the way: the 'Monetizing Your Micro-Audience' video",
        text: 'A walkthrough video for this topic is planned — working through the three First Dollar steps with a real example, shown on screen step by step. It is not in the app yet; the written guide above covers the same steps today.',
      },
    ],
  },
};

// Plain-text view of an article, used as search text so the public
// search box can match words that only appear inside an article's body.
export function helpArticlePlainText(article: HelpArticleContent): string {
  const parts: string[] = [article.title];
  for (const block of article.blocks) {
    switch (block.type) {
      case 'paragraph':
      case 'heading':
      case 'tip':
        parts.push(block.text);
        break;
      case 'list':
        parts.push(...block.items);
        break;
      case 'callout':
      case 'coming-soon':
        parts.push(block.title, block.text);
        break;
      case 'cards':
        for (const card of block.cards) parts.push(card.title, card.text);
        break;
    }
  }
  return parts.join(' ').replace(/\*/g, '');
}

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
    // Intentionally NOT the in-app wording: in-app this answer points at
    // the ticket form at the bottom of that same page, but there is no
    // form on this public page, so this answer says where tickets live
    // instead and publishes the monitored support email (see header).
    answer:
      'Support tickets live inside the app, in the Account Support section at the bottom of the in-app Help Center. Sign in to send one — tickets are tied to your account. For a reply you can read, email danengelsman@gmail.com — replies are sent by email today.',
  },
] as const;
