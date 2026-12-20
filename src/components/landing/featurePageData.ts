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
// - Publishing Calendar = the Studio Calendar tab (CalendarView.tsx +
//   components/calendar/*): a month grid for MANUAL publishing planning
//   (its own header says so). Drafts from the Studio sit in an "Unscheduled
//   Content" sidebar; drag one onto a date (or click a day to create an
//   event) and pick a publish time. Events carry a platform label — YouTube,
//   TikTok, Instagram, or X (Twitter) — with matching colors, and optional
//   heatmap layers shade days by density, average content score, or a
//   simple best-time hint. Scheduling saves a planned date/time; the app
//   does not post to those platforms for you, and the copy says so.
// - Progress Charts = the Reports page (Reports.tsx): a chart of the last
//   6 weeks with stacked bars per week (Draft / Scheduled / Published
//   content projects, counted by scheduled or creation date) plus a
//   cumulative library-growth line, and totals (Total Output, Published,
//   Scheduled, In Progress). HONESTY FLAGS: Reports shows no weekly target
//   or dashed target line (the landing card's snippet draws one — no code
//   behind it), and it does not average writing scores. The per-draft AI
//   score is real (scoreContent in services/gemini.ts, 0–100 on hook
//   strength, clarity, engagement potential, and storytelling, saved on
//   the project), and the calendar's Content Score heatmap averages those
//   scores per day — but no "average writing quality score" chart exists.
// - AI Writing Settings = the Content Context settings inside the Studio
//   editor's AI Tools panel (AIToolPanel.tsx): Tone of Voice (Professional,
//   Casual, Humorous, Inspirational, Authoritative), Target Audience (free
//   text), and Primary Goal (Engagement, Conversion & Sales, Education,
//   Brand Awareness), which feed Optimize Search; plus the Brand Kit's
//   brand voice behind scoring/polish, and per-platform formatting that
//   adapts a draft's tone, length, and style. HONESTY FLAGS: there is no
//   saved "AI Writing Settings" page and no on/off switches — the card's
//   toggles (Video length · Long-form, Vocabulary · Plain & simple,
//   Tone · Warm coach) do not exist as settings. There is no video-length
//   or vocabulary setting at all, and "Warm coach" is not a tone option.
//   The copy below describes the real menus and says this plainly.

export interface FeaturePageData {
  path:
    | '/design-assistant'
    | '/video-writer'
    | '/writing-habit'
    | '/publishing-calendar'
    | '/progress-charts'
    | '/writing-settings';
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

  publishingCalendar: {
    path: '/publishing-calendar',
    eyebrow: 'Video Publishing Calendar',
    headline:
      'Every video you plan, on one calendar — drag a draft onto a date and it is scheduled.',
    intro:
      'A publishing calendar is simply a calendar where each video gets its day. Inside CreatorOS it lives in the Studio, next to your drafts: the videos you have written but not dated yet sit in a list on the left, and the month ahead sits on the right. You plan YouTube, TikTok, Instagram, and X posts side by side — and you still press publish yourself on each platform, because this calendar is for planning, not auto-posting.',
    visualTitle: 'Publishing Calendar — Studio Calendar tab',
    visualCaption:
      'A recreation of the real calendar screen — the unscheduled list, the month grid, and the heatmap choices, in the same layout.',
    annotations: [
      'Unscheduled Content: your Studio drafts that have no date yet. Search the list, then drag a draft onto the day you want it to go out.',
      'The month grid: one box per day, Monday to Sunday, with your planned videos shown in their platform colors — red for YouTube, pink for Instagram, dark for TikTok.',
      "Heatmap view: optional shading that colors days by how much you have planned (Density), by the average AI score of that day's content (Content Score), or with a simple best-time hint (Best Time to Post).",
      'The header says it plainly: "Plan and organize content for manual publishing" — the calendar plans the date and time; posting is still done by you.',
    ],
    steps: [
      {
        title: 'Open the Calendar tab in the Studio',
        body: 'Your drafts appear in the Unscheduled Content list on the left, and the current month fills the rest of the screen. Use the arrows to move month by month.',
      },
      {
        title: 'Drag a draft onto a date',
        body: 'Pick up any unscheduled draft and drop it on the day you want to publish. A panel asks for the publish time (it starts at 12:00 — noon) and saves the plan.',
      },
      {
        title: 'Or click a day to plan something new',
        body: 'Clicking a day opens a new event: a title or hook, the script or caption notes, a target platform (YouTube, TikTok, Instagram, or X), and a planning status — Draft or Scheduled.',
      },
      {
        title: 'Open any planned video to adjust it',
        body: 'Click a scheduled video to see its details. You can send it back to the unscheduled list, delete it, or ask for reformat suggestions — AI rewrites of the same content shaped for another platform, like a TikTok hook version or an Instagram caption version.',
      },
      {
        title: 'Turn on a heatmap when you want a pattern view',
        body: 'Heatmap view shades the month three ways: Density shows your busiest days, Content Score shades days by the average AI score of their videos, and Best Time to Post highlights the days the calendar suggests trying.',
      },
      {
        title: 'Publish it yourself, then mark the plan done',
        body: "When the day comes, you post the video on the platform yourself — the calendar never posts for you. Inside the app you keep the saved plan alongside the published video's link and date, so your plan and your real posts stay in one place.",
      },
    ],
    exampleTitle: 'Planning one week, the way it really happens',
    exampleBody:
      'You finish a script in the Studio on Monday. It lands in Unscheduled Content. You drag it onto Thursday, set 12:00, and it appears on the month grid in YouTube red. Next to it you click Friday and plan the same idea as a TikTok, choosing TikTok as the platform. Your week is now visible at a glance — one long video Thursday, one short video Friday — and nothing depends on your memory or a sticky note.',
    gets: [
      'A month view of every planned video, color-coded by platform',
      'Your unscheduled drafts in one searchable list, ready to drag onto dates',
      'A publish date and time saved on each planned video',
      'New planning events with a title, notes, platform, and Draft or Scheduled status',
      'Reformat suggestions that reshape one video for another platform',
      'Three heatmap shadings: posting density, average content score, and a best-time hint',
      'The freedom to unschedule or delete a plan without losing the draft workflow',
    ],
    faqs: [
      {
        q: 'Does the calendar post my videos for me?',
        a: 'No — and it does not pretend to. Its own header calls it planning "for manual publishing": it saves the date and time you chose, and you press publish on YouTube, TikTok, or Instagram yourself.',
      },
      {
        q: 'Which platforms can I plan for?',
        a: "YouTube, TikTok, Instagram, and X (Twitter). Each plan carries one platform label, shown in that platform's color on the grid.",
      },
      {
        q: 'What is a "heatmap" here?',
        a: "Just background shading on the days. Density shades days with more videos planned more strongly; Content Score shades by the average AI score of the day's content; Best Time to Post tints the days the calendar suggests. It is a pattern-spotting helper, not a report.",
      },
      {
        q: 'Where do the drafts in the list come from?',
        a: 'From your Studio projects. Anything you have written that has no date yet waits in Unscheduled Content until you drag it onto the calendar — or create a fresh planning event by clicking a day.',
      },
    ],
    ctaLabel: 'Start free and plan your first week',
  },

  progressCharts: {
    path: '/progress-charts',
    eyebrow: 'Simple Progress Charts',
    headline: 'One chart shows whether you actually made more this week than last.',
    intro:
      'Beginners quit when progress is invisible. The Reports page in CreatorOS turns the videos you are making into one simple chart: the last six weeks, one bar per week, split into drafts, scheduled, and published videos — with a line showing your whole library growing on top. No spreadsheets, and no vanity numbers: this page tracks what you make, not how famous you are getting. (Your channel views and watch time live on a separate Metrics page.)',
    visualTitle: 'Reports — weekly output chart',
    visualCaption:
      'A recreation of the real Reports chart — the same four totals, the same stacked weekly bars, and the same library-growth line.',
    annotations: [
      'The four totals across the top: everything you have made (Total Output), and how much of it is Published, Scheduled, or still In Progress as a draft.',
      'One stacked bar per week for the last six weeks: the green part is published, the middle part is scheduled, the top part is still a draft — so a bar shows both how much you made and how far it got.',
      'The line climbing across the chart is your cumulative library — every week adds everything you have made so far, so the line only ever goes up.',
      'What is NOT in this picture, honestly: there is no dashed "target" line on the real chart, and no average score. If you saw a target line on the homepage card, that was decoration — the real chart is the bars and the growth line.',
    ],
    steps: [
      {
        title: 'Make videos the normal way',
        body: 'Write drafts in the Studio, schedule them on the calendar, and mark them published when they go live. Reports reads those same projects — there is nothing extra to log.',
      },
      {
        title: 'Open Reports and read the totals first',
        body: 'Total Output counts every content project you have. Published, Scheduled, and In Progress show where they all stand right now.',
      },
      {
        title: 'Read the weekly bars left to right',
        body: 'Each bar is one of the last six weeks, counting the videos dated in that week. Taller bars mean a bigger making week; more green means more of that week actually shipped.',
      },
      {
        title: 'Follow the growth line for the long view',
        body: 'The line is your library size week by week. Flat line, quiet weeks; steady climb, a habit forming. It is the simplest honest picture of consistency there is.',
      },
      {
        title: 'Use your per-draft AI scores alongside it',
        body: "Separately, every draft you score in the Studio gets an AI score out of 100 — hook strength, clarity, engagement potential, and storytelling — with written feedback. Reports does not average those scores; they live on each draft, and the calendar's Content Score shading averages them per day if you want a quick view.",
      },
    ],
    exampleTitle: 'Reading a real six weeks',
    exampleBody:
      'Week one: a small bar, all draft-colored — you wrote two videos and published none. Week three: a taller bar with a green base — three made, two published. The growth line steps up every week you made anything at all. That picture answers the only question that matters early on — "am I actually producing?" — in about five seconds, without opening a spreadsheet.',
    gets: [
      'A six-week chart of your video output, split into Draft, Scheduled, and Published',
      'A cumulative library-growth line that shows your total climbing over time',
      'Four plain totals: Total Output, Published, Scheduled, and In Progress',
      'Numbers built automatically from the projects you already create — no manual logging',
      'A per-draft AI score out of 100 in the Studio, with feedback and suggestions, when you ask for one',
      'An honest scope: this page tracks production; channel views, watch time, and subscribers live on Metrics',
    ],
    faqs: [
      {
        q: 'Is there a weekly target I am measured against?',
        a: "No. Reports has no target line and no goal setting — the homepage card's dashed line was a drawing, not a feature. The chart simply shows your real weeks side by side, so last week is the comparison.",
      },
      {
        q: 'Where is my average writing quality score?',
        a: "There is no averaged score chart, and this page will not invent one. Each draft can get its own AI score out of 100 in the Studio (hook strength, clarity, engagement potential, storytelling) with feedback — and the calendar's Content Score heatmap averages a day's scores when you turn it on.",
      },
      {
        q: 'What counts as a "video" in the chart?',
        a: 'A content project in your workspace — a draft you wrote, a video you scheduled, or one you marked published — counted in the week of its scheduled or creation date.',
      },
      {
        q: 'Does this show my YouTube views?',
        a: 'No. Reports tracks what you make. Your real channel views, watch time, and subscribers are on the separate Metrics page, which reads them from your connected YouTube channel.',
      },
    ],
    ctaLabel: 'Start free and make your first bar',
  },

  writingSettings: {
    path: '/writing-settings',
    eyebrow: 'AI Writing Settings',
    headline:
      'Tell the AI who you are writing for and how it should sound — right inside the editor.',
    intro:
      "There is no separate settings page with friendly on/off switches — let's be straight about that, because the homepage card's picture of toggles is a drawing, not the real screen. What the app really has is a small \"Content Context\" panel inside the Studio editor's AI Tools: you pick a tone of voice from a menu, type who the video is for, and choose the goal — and those choices steer the AI help you ask for, like optimized search terms. Your Brand Kit adds your channel's voice on top, behind the scoring and polish tools.",
    visualTitle: 'AI Tools — Content Context settings',
    visualCaption:
      'A recreation of the real Content Context panel in the Studio editor — menus and a text box, not switches, in the same order.',
    annotations: [
      'Tone of Voice: a menu with five real choices — Professional, Casual, Humorous, Inspirational, and Authoritative. (There is no "Warm coach" option; that label was part of the card drawing.)',
      'Target Audience: a plain text box where you describe your viewer in your own words — the panel\'s own example is "Gen Z marketers."',
      'Primary Goal: a menu — Engagement, Conversion & Sales, Education, or Brand Awareness — so the AI knows what this video is trying to do.',
      'These choices feed the Optimize Search action, which appends AI-suggested search terms to your draft. They are picked in the editor as you work — they are not saved account-wide switches, and there is no video-length or vocabulary setting anywhere in the app.',
    ],
    steps: [
      {
        title: 'Open a draft in the Studio editor',
        body: 'The settings live in the AI Tools panel beside your script, under "Context & Search Settings." Tap Content Context to open them.',
      },
      {
        title: 'Pick your tone of voice',
        body: 'Choose Professional, Casual, Humorous, Inspirational, or Authoritative — whichever sounds like you on camera. It is a menu, not a switch, and you can change it per video.',
      },
      {
        title: 'Name your target audience',
        body: 'Type who this video is for, in plain words — "busy parents," "new guitar players," "Gen Z marketers." The AI uses it to aim its suggestions at those viewers instead of everyone.',
      },
      {
        title: 'Choose the primary goal',
        body: "Engagement, Conversion & Sales, Education, or Brand Awareness. Pick the one job this video has to do; it keeps the AI's help pointed at that outcome.",
      },
      {
        title: 'Use the help the settings steer',
        body: 'Tap Optimize Search and the AI appends search terms shaped by your tone, audience, and goal. The same editor can also reformat your draft for another platform — adapting its tone, length, and style — which is the closest thing to a length control the app has.',
      },
      {
        title: 'Let your Brand Kit carry your voice',
        body: 'Behind the scenes, scoring and polish read your Brand Kit — your channel personality and tagline — as your brand voice, so feedback sounds like your channel, not a generic robot. Set the kit up once and every draft benefits.',
      },
    ],
    exampleTitle: 'One draft, two very different settings',
    exampleBody:
      'Same script, two setups. Set tone to Humorous, audience to "college students on a budget," goal to Engagement, and Optimize Search leans into playful, comment-baiting terms. Switch to Authoritative, "small business owners," and Education, and the suggested terms turn serious and how-to. Nothing about the draft changed — only the three context choices steering the AI.',
    gets: [
      'A tone-of-voice menu with five real options, changeable per video',
      'A target-audience box in your own words, so suggestions aim at your viewer',
      'A primary-goal menu that keeps AI help pointed at one outcome',
      'Optimize Search terms shaped by all three choices, appended to your draft',
      "Per-platform reformatting that adapts a draft's tone, length, and style",
      'Brand-voice scoring and polish grounded in your Brand Kit, set up once',
      'An honest picture: menus in the editor, not a page of saved switches',
    ],
    faqs: [
      {
        q: 'Where are the switches from the homepage card?',
        a: "They do not exist — that part of the card was an illustration, and this page exists partly to say so. The real controls are the Content Context menus and text box inside the Studio editor's AI Tools panel.",
      },
      {
        q: 'Can I set a video length, like long-form?',
        a: 'There is no video-length setting in the app. The nearest real control is reformatting: the editor can reshape a draft for a platform, adapting its tone, length, and style as part of that rewrite.',
      },
      {
        q: 'Is there a "plain & simple" vocabulary setting?',
        a: 'No vocabulary setting exists. If you want simpler words, the tone menu (try Casual) plus your Brand Kit voice steer the AI that way — but there is no plain-language toggle, and we will not pretend there is.',
      },
      {
        q: 'Do my choices save for next time?',
        a: 'The context choices live in the editor panel while you work; they are not a saved account-wide profile. What does persist is your Brand Kit, which the scoring and polish tools read as your voice on every draft.',
      },
    ],
    ctaLabel: 'Start free and set up your first draft',
  },
};

export const FEATURE_PAGE_LIST: FeaturePageData[] = [
  FEATURE_PAGES.designAssistant,
  FEATURE_PAGES.videoWriter,
  FEATURE_PAGES.writingHabit,
  FEATURE_PAGES.publishingCalendar,
  FEATURE_PAGES.progressCharts,
  FEATURE_PAGES.writingSettings,
];
