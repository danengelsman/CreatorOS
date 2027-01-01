# Bravlo

**From your first idea to your first dollar.**

Bravlo is a workspace for day-zero YouTube creators — people starting a channel from zero who need one place to go from an idea to a finished video.

[Open Bravlo](https://creator-os-delta-lilac.vercel.app) · [Project status and next steps](PROJECT_STATE.md) · [Architecture](ARCHITECTURE.md) · [Release checks](PRODUCTION_READINESS_PLAN.md)

**Private testing · YouTube · iPhone companion Build 15**

**Idea → Script → Scene Planner & Storyboard → Per-scene clips → Downloadable MP4**

For a first test, open a saved script and review its scenes without generating video. You can sign in to the same account on iPhone, link selected text drafts, copy existing web clips or [upload selected phone media](docs/iphone-uploads.md). A linked script does not copy a whole storyboard. Installation instructions live in the private iPhone repository.

Video generation and assembly can cost money. Read the [render safety guide](docs/render-safety.md) before retrying an interrupted request. Upload finished videos to YouTube yourself.

## 🚀 What it is

- **Who it's for:** first-time / day-zero YouTube creators, starting from zero subscribers
- **What it does today:** branding, ideation, scripting, scene planning, retention checks, and real video generation and assembly, with YouTube analytics for connected channels
- **What it does not do yet:** publish videos for you, charge subscriptions, track revenue, or provide a working creator community — those are on the roadmap, not in the product

## 🎬 Shipped features

### Studio & Content Creation

- **Content Studio & Editor:** A rich text editor with AI quick polish, script formatting, audio transcription, and spoken voiceover previews. Projects are organised as Ideas / Drafts / Published.
- **Scene Planner:** Segments your scripts into timed visual beats, assigns camera shot lists, estimates video lengths, and generates Plan A (Stock Query) and Plan B (AI Image Prompt) visual ideas.
- **Storyboard Panel:** Plan your scenes visually alongside the Scene Planner in Studio.
- **Video Studio:** Generates per-scene clips from text or [photo motion](#photo-animation-in-video-studio) using a configured provider. Assemble clips into a downloadable MP4 through Replicate and FFmpeg. Saved videos use Firebase Storage.
- **Retention Lab:** A First 5 Seconds optimizer that diagnoses retention risks in your video hooks, offering second-by-second attention heatmaps and hook rewrites.
- **Content Repurposer:** Adapts existing content (e.g. YouTube scripts) into Twitter threads, LinkedIn posts, or blog articles with Gemini AI.
- **Video Analyzer:** Review and analyse video content for improvement opportunities.
- **Content Calendar:** Plan and schedule your content work.

### 🎨 Brand & Ideation

- **Brand Kit / Branding Engine:** Generates brand guidelines, custom colour palettes, brand voice parameters, and logos tailored to your niche. Brand identity: Copper Glacier.
- **Video Ideas Pipeline:** Suggests video concepts based on your audience, niche, and trends, giving you a continuous pipeline of ideas.
- **AI Coach:** Guidance inside the ideation flow to help refine ideas and pick a direction.
- **Perfect Prompt Co-Pilot:** An AI prompt builder to help you communicate effectively with AI tools for maximum creative output.
- **Viral Templates:** Reusable templates modelled on proven video formats.
- **Signal Scanner:** Surfaces trend and topic signals to feed your next ideas.
- **Avatar Generator:** Generate avatar imagery for your channel and content.

### 📈 Growth & Analytics

- **Home & Roadmap:** A visualised path from starting out to major milestones, with monetization-readiness guidance scaled to where you are (0–1K, 1K–10K, etc.). This is guidance, not revenue tracking — Bravlo does not yet see or record money you earn.
- **Dashboard, Metrics & Reports:** A unified view of your projects and content performance, with real 28-day **YouTube** analytics and data-grounded AI Insights for connected channels. TikTok analytics are **not** shipped (see Roadmap).

### ⚙️ System & Settings

- **Profile Management:** Set up your creator profile and link platform accounts via OAuth. Connected account tokens are stored encrypted.
- **Help Center & Support Hub:** Built-in guidance, tutorials, and support access for account troubleshooting.
- **Firebase Integration:** Secure authentication (Firebase Auth), real-time Firestore database sync, and robust session management.
- **Usage controls:** Per-user AI quota ledger and rate limiting on AI features.

## 🛠️ Tech Stack

- **Frontend Framework:** React 19 + Vite
- **Language:** TypeScript
- **Routing / State:** TanStack Router, Zustand, TanStack Query
- **Styling:** Tailwind CSS 4 + Phosphor Icons (Lucide also present)
- **Animations:** Motion
- **Backend / API:** Node.js + Express (API proxy for AI services, OAuth, and video generation/assembly)
- **Database & Auth:** Firebase (Firestore & Authentication), Firebase Storage for generated video
- **AI — text, image, and data:** Google GenAI SDK (Gemini 3 family)
- **AI — video:** Google Veo or Replicate for clips, Replicate for FFmpeg assembly
- **Hosting:** Vercel
- **Testing:** Vitest, Playwright and Firebase emulators

## Local setup

Use Node 22 and npm. Install Java 21 for emulator tests. From the repository root run the following commands.

```bash
npm ci
cp .env.example .env
```

Use test credentials and keep `.env` private. Review [the environment template](.env.example) and client Firebase configuration before connecting to any real services.

- Production needs `APP_URL`, `GEMINI_API_KEY`, base64-encoded service account JSON in `FIREBASE_SERVICE_ACCOUNT`, `OAUTH_STATE_SECRET` and a 32-byte `TOKEN_ENCRYPTION_KEY`.
- YouTube account linking also needs `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
- Set `VIDEO_PROVIDER` to `google` or `replicate` for explicit selection. Configure `GOOGLE_VIDEO_MODEL` or `REPLICATE_VIDEO_MODEL` as appropriate. Replicate clips and final assembly require `REPLICATE_API_TOKEN`.

Run `npm run dev` and open http://localhost:3000. For a production build use `npm run build` and `npm start` with production settings. After server changes run `npm run build:server` and commit the generated `api/_server.js` and source map together.

## Verification

```bash
npm run lint
npx prettier --check .
npm run build
npm run check:artifact
npm run test:unit
npm run test:rules
npm run test:phone-storage
npx playwright install --with-deps chromium
npx playwright test --project=chromium
```

See [CI](.github/workflows/ci.yml) for the full browser suite. Use emulators and simulated providers for routine verification. Live requests require a separate test budget.

## 🧠 AI Capabilities

Bravlo uses the **Gemini 3** family for responsive generative tasks, and **Google Veo or Replicate** for video:

- **Text & Script Generation:** Writing, polishing, and adapting video scripts.
- **Structural Analysis:** The Retention Lab and Scene Planner parse creative text and output strict JSON structures for visual beat mapping and retention scoring.
- **Asset Generation:** Script & per-scene voiceover previews (Gemini TTS), brand logos, avatars, and dynamic images for scenes.
- **Video Generation & Assembly:** Per-scene AI clips from the configured provider, assembled with FFmpeg into a single MP4.

## 🗺️ Roadmap / Not yet shipped

These are planned or in progress. They are **not** in the product today, and nothing in this README should be read as claiming they are:

- **One-click publishing to YouTube** — today you download the finished MP4 and upload it yourself. Background one-click integrations with major platforms, with verified (not self-reported) metrics, are the planned direction.
- **Billing & subscriptions** — there is no payment system in the product today and no way to manage a subscription. Earlier prices and eligibility thresholds were proposals.
- **Revenue / monetization tracking** — Home and the Roadmap give monetization guidance only; Bravlo does not yet track earnings.
- **A real creator community** — the Community screen currently shows sample data (a placeholder leaderboard and feed). There is no chat and no live community backend yet.
- **TikTok analytics** — TikTok OAuth scaffolding exists, but no real TikTok data flows into reports yet. Bravlo is YouTube-only in practice today.
- **Google app verification** — confirm the live consent screen, scope approval and new-user access before expanding testing.
- **Voice cloning** — planned as a self-hosted, open-source addition; not shipped.
- **A metrics page based on real past-posting performance**, with improvement recommendations — planned, building on the YouTube analytics already connected.

## 📄 License

Proprietary software. All rights reserved.

## Photo animation in Video Studio

Open a saved project's storyboard, then choose **Animate a photo** on a scene. Choose the first photo, review the crop, add an ending photo if offered, and describe the motion. Choose **Animate** to send the displayed frames and motion to the named provider. Each submission uses the shared video allowance and can incur provider charges. The displayed clip estimate is based on Bravlo's allowance. Actual provider pricing varies.

- Text-only generation remains separate. Cancelling clears selected photos. Original files and frame data are excluded from the saved storyboard. The resulting clip follows the existing video storage flow.
- The browser accepts JPEG, WebP or PNG up to 20 MB. It sends the displayed crops as new JPEGs up to 1.2 MB each, at 1280 × 720 or 720 × 1280. The iPhone client since Build 7 uses the same request format on iPhone.
- Both routes require Firebase sign-in. The client reads `GET /api/gemini/animation-options` before requesting `POST /api/gemini/animate-video`. The server checks the current provider again. Unsupported configurations stop before creating a prediction. Existing video status and download routes handle the result.
- Provider selection follows the text video configuration. For Replicate, the configured version must declare starting image, prompt and duration fields. Ending frames require a recognized end-image field. Google Veo 3.1 allows an optional last frame in the eight-second flow. Use a model available to your own account. Model selection does not verify billing or provider entitlement.
- Deploy the matching server and site together before testing the iPhone app. Confirm the signed-in options response, then use a non-sensitive test photo for any approved live render. Do not resubmit a timed-out job until you have checked the provider's job history.

For local verification run `npm run test:unit`, `npm run build` and `node tests/photoMotion.browser.mjs` with Playwright Chromium installed. Set `CHROME_PATH` if using a system Chromium binary. The browser test blocks network requests and compares submitted bytes to the visible previews.
