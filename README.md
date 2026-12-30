# Bravlo

**From your first idea to your first dollar.**

Bravlo is a workspace for day-zero YouTube creators — people starting a channel from zero who need one place to go from an idea to a finished video.

The creation pipeline is built and working today:

**Idea → Script → Scene Planner & Storyboard → Per-scene AI clips → Assembled, downloadable MP4**

"First dollar" is the destination the product is built around. The roadmap guidance that gets you there lives in Home and the Roadmap. Publishing, billing, and revenue tracking are not shipped yet — see [Roadmap / Not yet shipped](#-roadmap--not-yet-shipped) for the honest list.

> Status: beta. YouTube is the supported platform today.

## 🚀 What it is

- **Who it's for:** first-time / day-zero YouTube creators, starting from zero subscribers
- **What it does today:** branding, ideation, scripting, scene planning, retention checks, and real video generation and assembly, with YouTube analytics for connected channels
- **What it does not do yet:** publish videos for you, charge subscriptions, track revenue, or provide a working creator community — those are on the roadmap, not in the product

## 🎬 Shipped features

### Studio & Content Creation

- **Content Studio & Editor:** A rich text editor with AI quick polish, script formatting, audio transcription, and spoken voiceover previews. Projects are organised as Ideas / Drafts / Published.
- **Scene Planner:** Segments your scripts into timed visual beats, assigns camera shot lists, estimates video lengths, and generates Plan A (Stock Query) and Plan B (AI Image Prompt) visual ideas.
- **Storyboard Panel:** Plan your scenes visually alongside the Scene Planner in Studio.
- **Video Studio:** Generates a video clip for each scene using AI (via Replicate), then assembles the clips into one finished, downloadable MP4, re-hosted in Firebase Storage. This is a real finished video — not a mockup or prototype.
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
- **AI — video:** Replicate (per-scene clip generation and FFmpeg assembly)
- **Hosting:** Vercel
- **Testing:** Vitest unit tests (~476 tests) and Playwright end-to-end tests; routes are lazy-loaded / code-split

## 🔧 Installation & Setup

1. **Install Dependencies:**

   ```bash
   npm install
   ```

2. **Environment Variables:**
   Create a `.env` file based on `.env.example` and add your keys:

   ```env
   # AI — required for text, image, and data generation
   GEMINI_API_KEY=

   # AI video — required for Video Studio clip generation and assembly
   REPLICATE_API_TOKEN=

   # YouTube / Google OAuth
   GOOGLE_CLIENT_ID=
   GOOGLE_CLIENT_SECRET=

   # TikTok OAuth (scaffolding only — TikTok analytics are not shipped yet)
   TIKTOK_CLIENT_KEY=
   TIKTOK_CLIENT_SECRET=

   # HMAC secret for OAuth state (any strong random string, e.g. `openssl rand -base64 32`)
   OAUTH_STATE_SECRET=

   # 32-byte key for AES-256-GCM token encryption at rest (64-char hex, e.g. `openssl rand -hex 32`)
   TOKEN_ENCRYPTION_KEY=

   APP_URL=
   ```

   Without `REPLICATE_API_TOKEN`, the app runs but Video Studio clip generation and final assembly will fail. Without the Google OAuth variables, YouTube account linking will not work.

3. **Start Development Server:**

   ```bash
   npm run dev
   ```

   The application will start on `http://localhost:3000`.

4. **Production Build:**

   ```bash
   npm run build
   npm start
   ```

## 🧪 Testing

```bash
npm run test:unit   # Vitest unit tests
npm run test:e2e    # Playwright end-to-end tests
npm run lint        # TypeScript type check + ESLint
```

## 🧠 AI Capabilities

Bravlo uses the **Gemini 3** family for responsive generative tasks, and **Replicate** for video:

- **Text & Script Generation:** Writing, polishing, and adapting video scripts.
- **Structural Analysis:** The Retention Lab and Scene Planner parse creative text and output strict JSON structures for visual beat mapping and retention scoring.
- **Asset Generation:** Script & per-scene voiceover previews (Gemini TTS), brand logos, avatars, and dynamic images for scenes.
- **Video Generation & Assembly:** Per-scene AI clips generated via Replicate, assembled with FFmpeg into a single MP4.

## 🗺️ Roadmap / Not yet shipped

These are planned or in progress. They are **not** in the product today, and nothing in this README should be read as claiming they are:

- **One-click publishing to YouTube** — today you download the finished MP4 and upload it yourself. Background one-click integrations with major platforms, with verified (not self-reported) metrics, are the planned direction.
- **Billing & subscriptions** — there is no payment system in the product today and no way to manage a subscription. The planned model is $19/mo, starting when a creator reaches YouTube monetization eligibility (1,000 subscribers + 4,000 watch hours), after a 30-day gift window.
- **Revenue / monetization tracking** — Home and the Roadmap give monetization guidance only; Bravlo does not yet track earnings.
- **A real creator community** — the Community screen currently shows sample data (a placeholder leaderboard and feed). There is no chat and no live community backend yet.
- **TikTok analytics** — TikTok OAuth scaffolding exists, but no real TikTok data flows into reports yet. Bravlo is YouTube-only in practice today.
- **Google app verification** — verification is still pending, which currently limits YouTube channel connections for creators other than the app owner.
- **Voice cloning** — planned as a self-hosted, open-source addition; not shipped.
- **A metrics page based on real past-posting performance**, with improvement recommendations — planned, building on the YouTube analytics already connected.

## 📄 License

Proprietary software. All rights reserved.

## Photo animation in Video Studio

Open a saved project's storyboard, then choose **Animate a photo** on a scene. Choose the first photo, review the crop, add an ending photo if offered, and describe the motion. Choose **Animate** to send the displayed frames and motion to the named provider. Each submission uses the shared video allowance and can incur provider charges. The displayed clip estimate is based on Bravlo's allowance. Actual provider pricing varies.

- Text-only generation remains separate. Cancelling clears selected photos. Original files and frame data are excluded from the saved storyboard. The resulting clip follows the existing video storage flow.
- The browser accepts JPEG, WebP or PNG up to 20 MB. It sends the displayed crops as new JPEGs up to 1.2 MB each, at 1280 × 720 or 720 × 1280. Build 7 uses the same request format on iPhone.
- Both routes require Firebase sign-in. The client reads `GET /api/gemini/animation-options` before requesting `POST /api/gemini/animate-video`. The server checks the current provider again. Unsupported configurations stop before creating a prediction. Existing video status and download routes handle the result.
- Provider selection follows the text video configuration. For Replicate, the configured version must declare starting image, prompt and duration fields. Ending frames require a recognized end-image field. Google Veo 3.1 allows an optional last frame in the eight-second flow. Use a model available to your own account. Model selection does not verify billing or provider entitlement.
- Deploy the matching server and site together before testing the iPhone app. Confirm the signed-in options response, then use a non-sensitive test photo for any approved live render. Do not resubmit a timed-out job until you have checked the provider's job history.

For local verification run `npm run test:unit`, `npm run build` and `node tests/photoMotion.browser.mjs` with Playwright Chromium installed. Set `CHROME_PATH` if using a system Chromium binary. The browser test blocks network requests and compares submitted bytes to the visible previews.
