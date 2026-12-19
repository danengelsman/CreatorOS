// Copy for the three public feature detail pages (/design-assistant,
// /video-writer, /writing-habit). Every claim here is grounded in the real
// app code, noted per page — keep it that way when editing:
// - Design Assistant = the Brand Kit flow (src/components/BrandingEngine.tsx
//   and BrandArchetypeQuiz.tsx): describe your channel in plain English (or
//   take the 5-question Archetype Quiz / use the built-in example), tap
//   "Create My Brand Kit", and get an archetype, personality, visual style,
//   named color palette, primary typeface, AI avatar profile, engaging
//   angles, and signature phrases — plus optional logo and style guide.
// - Video Writer = the Studio editor (ContentStudio / ContentEditorView)
//   with Packaging locked before scripting (studio/PackagingPanel.tsx) and
//   the Retention Lab (RetentionHookLab.tsx + analyzeAndOptimizeRetention):
//   title/hook field, script draft saved as a project, Ideas brainstorm,
//   Auto-Polish, Remix, and intro feedback (retention score, drop-off
//   reasons, first-5-seconds breakdown, 5 rewritten hooks).
// - Writing Habit = the Daily Goal Tracker (DailyGoalTracker.tsx +
//   services/dailyGoals.ts): starter daily habits, custom micro-habits,
//   quick-add suggestions, a daily progress bar, and a streak that grows
//   when every habit is finished on consecutive days. There is no separate
//   fixed 30-day curriculum in the app — the 30 days is the challenge of
//   showing up daily with this tracker, and the copy below says exactly that.

export interface FeaturePageData {
  path: '/design-assistant' | '/video-writer' | '/writing-habit';
  eyebrow: string;
  headline: string;
  intro: string;
  visualTitle: string;
  visualCaption: string;
  annotations: string[];
  steps: { title: string; body: string }[];
  exampleTitle: string;
  exampleBody: string;
  gets: string[];
  faqs: { q: string; a: string }[];
  ctaLabel: string;
}

export const FEATURE_PAGES: Record<string, FeaturePageData> = {
  designAssistant: {
    path: '/design-assistant',
    eyebrow: 'Design Assistant',
    headline: "Your channel's look, decided for you — from one short description.",
    intro:
      'When you are brand new, picking colors and fonts feels like a test you never studied for. The Design Assistant — called your Brand Kit inside the app — turns a plain-English description of your channel into a complete, reusable style: colors, a typeface, and a tone you can use on every video.',
    visualTitle: 'Brand Kit',
    visualCaption:
      'A recreation of the real Brand Kit screen you get after generating — same sections, same order.',
    annotations: [
      'Identity Overview: your channel archetype (the personality your channel is built around) with its personality and visual style descriptions.',
      'Color Palette: named colors shown as swatches, ready to reuse on thumbnails and graphics.',
      'Typography: one primary typeface, chosen to match — no font hunting.',
      'Writing & Tone: engaging angles (starter hooks for videos) and signature phrases you can say in every video.',
    ],
    steps: [
      {
        title: 'Describe your channel in plain English',
        body: 'One short paragraph is enough: who your videos are for, what you want to make, and what the vibe should be. The app even shows a "See Example" description you can copy and adjust.',
      },
      {
        title: 'Stuck? Take the Archetype Quiz instead',
        body: 'Five quick questions — your goal, your visual vibe, how you want viewers to feel, and more — and the quiz writes the description for you.',
      },
      {
        title: 'Tap "Create My Brand Kit"',
        body: 'The assistant reads your description and builds your kit. This takes a few seconds.',
      },
      {
        title: 'Review your identity',
        body: 'You get an archetype, a personality description, and a visual style description written out in words, so you understand the look — not just a picture of it.',
      },
      {
        title: 'Open the pieces and make them yours',
        body: 'Check the color palette, the primary typeface, the engaging angles, and the signature phrases. You can also generate a logo and a written Style Guide summary. If it feels wrong, tap Start Over and describe your channel a little differently.',
      },
    ],
    exampleTitle: 'A real example, built into the app',
    exampleBody:
      'The app\'s own sample description reads: "Simple, healthy cooking for busy college students on a budget. Friendly, encouraging, and easy to follow." That is all it takes — from a description like this, the assistant produces the archetype, palette, typeface, angles, and phrases described above.',
    gets: [
      'A channel archetype and personality, described in plain words',
      'A named color palette you can reuse on every thumbnail',
      'A primary typeface that matches your style',
      'An AI avatar profile (appearance, clothing, voice, background) if you want an on-screen avatar',
      'Engaging angles — starter hooks for your first videos',
      'Signature phrases you can repeat until viewers remember you',
      'Optional extras: a generated logo and a written Style Guide',
    ],
    faqs: [
      {
        q: 'Do I need design experience?',
        a: 'No. You write a few sentences about your channel; the assistant makes the design choices and explains them in plain words.',
      },
      {
        q: 'What is an "archetype"?',
        a: 'A short label for the personality of your channel — the kind of presenter you are on camera. The kit pairs it with a plain description, so it is easy to understand and follow.',
      },
      {
        q: 'What if I cannot describe my channel yet?',
        a: 'Take the 5-question Archetype Quiz, or start from the built-in example description and change the details to fit your idea.',
      },
      {
        q: 'Can I change my style later?',
        a: 'Yes. Start Over / Redefine Style lets you run it again with a new description whenever your channel changes direction.',
      },
    ],
    ctaLabel: 'Start free and build your Brand Kit',
  },

  videoWriter: {
    path: '/video-writer',
    eyebrow: 'Video Writer & Intro Builder',
    headline: 'Write your script in a calm space — then test your intro before you film.',
    intro:
      'Most new creators lose viewers in the first five seconds, before the video really starts. The Video Writer is the Studio editor where you draft your whole script, and its built-in Retention Lab checks just your opening — your intro — and tells you plainly whether it is strong enough to keep people watching.',
    visualTitle: 'Studio editor + Retention Lab',
    visualCaption:
      'A recreation of the real Studio editor and Retention Lab — the packaging reminder stays on screen while you write.',
    annotations: [
      'Packaging first: your chosen title and one-sentence hook promise (the promise your opening has to keep) stay visible while you script.',
      'The editor: a "Title or Hook" field on top, your script underneath, saved as a draft project you can reopen.',
      'Retention Lab: paste your intro and get a retention score, the reasons viewers might click away, and a second-by-second look at the first 5 seconds.',
      'Five stronger hooks: rewritten opening lines you can pick from and drop straight into your script.',
    ],
    steps: [
      {
        title: 'Lock the packaging first',
        body: 'Before scripting, choose your title and write a one-sentence hook promise in the Packaging panel. That promise stays on screen while you write, so your script delivers what the title promised.',
      },
      {
        title: 'Write in the Studio editor',
        body: 'Your title or hook goes at the top and the script underneath, in one clean editor. Your work is saved as a draft project, so you can close it and pick it up again later.',
      },
      {
        title: 'Use the helpers when you are stuck',
        body: 'Tap Ideas for brand-aligned video ideas, use Auto-Polish to clean up your wording, or Remix to rework a draft with a short instruction.',
      },
      {
        title: 'Put your intro into the Retention Lab',
        body: 'Copy the opening lines of your script into the lab and run the analysis. You pick the platform (YouTube or TikTok) so the feedback fits where you post.',
      },
      {
        title: 'Read the feedback and pick a stronger hook',
        body: 'You get a retention score, a plain verdict, the reasons viewers might leave in the first 5 seconds, a second-by-second breakdown of those seconds, and 5 rewritten hooks. Choose one, update your script, and film with confidence.',
      },
    ],
    exampleTitle: 'What a Retention Lab check looks like',
    exampleBody:
      'You paste the first lines you planned to say. The lab answers with a score out of 100, a one-line verdict, and a critique in plain language — then shows, second by second, what a viewer is likely thinking during your first 5 seconds, where attention dips, and five stronger ways to open the same video.',
    gets: [
      'A script draft saved as a project you can reopen and keep editing',
      'Your title and hook promise decided before you script — and kept in view',
      'Brand-aligned idea suggestions when you do not know what to write',
      'Auto-Polish and Remix help with wording, in your brand voice',
      'A retention score and plain-English verdict for your intro',
      'The specific reasons viewers might click away in the first 5 seconds',
      'A second-by-second breakdown of your first 5 seconds',
      '5 stronger rewritten hooks to choose from',
    ],
    faqs: [
      {
        q: 'What is a "hook"?',
        a: 'The first sentence or two of your video — the part that gives a viewer a reason to keep watching instead of tapping away. Your hook promise is that same idea written down before you script.',
      },
      {
        q: 'Does it write the whole video for me?',
        a: 'You do the writing. The AI helps around you: idea suggestions, a polish pass, a remix when a draft feels stale, and feedback on your intro.',
      },
      {
        q: 'Do I have to use the rewritten hooks?',
        a: 'No. They are options. Many creators take one line from a rewrite and keep the rest of their own intro.',
      },
      {
        q: 'I have not written anything yet. Where do I start?',
        a: 'Start with the packaging step — a title and a hook promise — then tap Ideas in the editor for brand-aligned starting points.',
      },
    ],
    ctaLabel: 'Start free and write your first script',
  },

  writingHabit: {
    path: '/writing-habit',
    eyebrow: '30-Day Writing Habit',
    headline:
      'Small habits, finished daily, build a channel — this is the tracker that keeps you going.',
    intro:
      'You do not need a free weekend or a burst of motivation. Inside the app, the Daily Goal Tracker breaks your growth into tiny habits you can actually finish today, tracks your progress bar and your day streak, and rolls everything over fresh tomorrow. The 30-day challenge is simple: finish your daily habits, day after day, for 30 days.',
    visualTitle: 'Daily Goal Tracker',
    visualCaption:
      'A recreation of the real Daily Goal Tracker on your home screen — same starter habits, same progress bar, same streak.',
    annotations: [
      '"Daily creator habits" — the tracker\'s own promise is written on it: micro-habits compound into reach. A micro-habit is just a task small enough to finish today.',
      'Your streak badge: finish every habit today, then again tomorrow, and the streak keeps counting.',
      "Today's Progress: a bar showing how many of today's habits you have finished.",
      'The starter habits the tracker begins with — you can keep, remove, or add to them.',
    ],
    steps: [
      {
        title: 'Open your Daily Goal Tracker',
        body: 'It starts you with three small habits: read industry news, comment on 5 posts, and draft 3 hook variations. Nothing on the list should take your whole evening.',
      },
      {
        title: 'Make the list yours',
        body: 'Add your own micro-habit in your own words — the app\'s example is "Study 1 trending thumbnail" — or use the quick-add suggestions, like analyzing one competitor video or engaging with 3 creators in your niche (your topic area).',
      },
      {
        title: 'Check habits off as you finish them',
        body: 'The progress bar fills as you go. Finish everything on the list and the tracker celebrates with you.',
      },
      {
        title: 'Protect your streak',
        body: 'Finish all of your habits two days in a row and your streak starts counting up. Miss a full day and it restarts — that small pressure is what turns effort into a habit.',
      },
      {
        title: 'Repeat for 30 days',
        body: 'Your habits roll over fresh each morning. Thirty days of small, finished days is the challenge — and by the end, showing up is simply what you do.',
      },
    ],
    exampleTitle: 'One day with the tracker',
    exampleBody:
      'Morning: your list is waiting — read industry news, comment on 5 posts, draft 3 hook variations. You check them off one by one through the day, the progress bar reaches 100%, and your streak ticks up. Tomorrow the same list is back, fresh, and the only job is to finish it again.',
    gets: [
      'Three starter habits, ready on day one — no setup needed',
      'Your own custom micro-habits, in your own words',
      'Quick-add suggestions when you do not know what to add',
      'A daily progress bar showing exactly where today stands',
      'A day streak that rewards finishing, not just starting',
      'A fresh list every morning — yesterday never follows you around',
    ],
    faqs: [
      {
        q: 'Do I have to follow a fixed 30-day list?',
        a: 'No. The tracker gives you starter habits and suggestions, and you add your own. The 30 days is about showing up daily with small finished tasks — not about following a rigid script.',
      },
      {
        q: 'How big should a habit be?',
        a: 'Small enough to finish today, even on a busy day. "Draft 3 hook variations" is the size to aim for — not "write a whole video."',
      },
      {
        q: 'What happens if I miss a day?',
        a: 'Your streak restarts at zero, and that is all. Your habits roll over the next morning and you simply start again.',
      },
      {
        q: 'I am a slow writer. Is this still for me?',
        a: 'Yes — the habits are about consistency, not speed. Finishing one tiny task counts, and the tracker treats it that way.',
      },
    ],
    ctaLabel: 'Start free and begin day one',
  },
};

export const FEATURE_PAGE_LIST: FeaturePageData[] = [
  FEATURE_PAGES.designAssistant,
  FEATURE_PAGES.videoWriter,
  FEATURE_PAGES.writingHabit,
];
