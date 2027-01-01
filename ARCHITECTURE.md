# Bravlo architecture

See the [project handoff](PROJECT_STATE.md) for release status and the [README](README.md) for setup. This repository contains the website and API. The Flutter iPhone client is maintained separately.

```mermaid
flowchart TD
  Web[React web client] --> Auth[Firebase Auth]
  Phone[Flutter iPhone client] --> Auth
  Web --> Projects[Project Firestore database]
  Phone -->|Explicit linked drafts| Projects
  Phone --> Local[Local workspace and media]
  Web -->|Authenticated requests| API[Express on Vercel]
  Phone -->|Authenticated requests| API
  API --> Admin[Admin Firestore - integrations and quota]
  API --> Providers[Google and Replicate]
  Web --> Storage[Firebase Storage]
  Phone -->|Selected transfers| Storage
```

## Website and API

- [TanStack Router](src/router.tsx) loads React views. Vite builds the browser application. [Firebase initialization](src/firebase.ts) selects the project database. The [client API wrapper](src/lib/apiClient.ts) supplies authentication for protected requests.
- [server.ts](server.ts) hosts Express routes, provider selection, usage limits and OAuth callbacks. On Vercel, [api/index.js](api/index.js) loads the tracked server bundle. Regenerate it with `npm run build:server` after changing server dependencies or code. Check it with `npm run check:artifact`.
- [Session handling](src/server/sessionAuth.ts) supports Firebase bearer tokens and legacy cookies. See [account-switch limits](SESSION_ACCOUNT_LIMITS.md) before changing sign-out behavior. [OAuth state](src/server/oauth-state.ts) protects the separate channel connection flow.
- [Admin Firestore](src/server/firestore.ts) stores integrations with encrypted tokens and the daily quota ledger in the default database. Admin operations bypass client rules, so server routes must authorize each owner. Client project access follows [Firestore rules](firestore.rules).

## Editing and media boundaries

Opening a web project on iPhone previews its content. Linking a supported draft enables text changes with revision checks. An offline edit can conflict with a web edit. **Keep both** preserves the original and creates another project. Phone-only drafts, scene backgrounds, photos and rendered clips are outside that text link.

| Data          | Path or code                                                                                           | Behavior                                                                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web scenes    | [Storyboard](src/components/studio/storyboard.ts) and [clip storage](src/services/sceneClipStorage.ts) | Project metadata references stored media. New renders use unique paths under `videos/{uid}/{projectId}/`. Keep earlier objects available during recovery.   |
| Phone library | [Phone media](src/services/phoneMedia.ts)                                                              | Explicit uploads use `library/{uid}/` and a content hash. Browsing, previewing and removing a copy do not change an existing scene.                         |
| Access        | [Storage rules](storage.rules)                                                                         | Owner, name, declared type and size checks are independent of Firestore. Rules and bucket browser access require separate verification after a site deploy. |

## Rendering and failure handling

1. [Scene generation](src/hooks/useSceneClipGeneration.ts) requests text or photo motion. The [video service](src/services/gemini.ts) and [photo motion service](src/services/photoMotion.ts) call the server and the scene hook tracks progress. A provider may supply a job ID or an inline result. A starting image is sent only in the photo flow.
2. The API checks identity and reserves daily usage before submission. A timeout can leave an active provider job. A progress estimate is not a receipt. See [render safety](docs/render-safety.md).
3. [Download validation](src/server/videoDownload.ts) checks the response before returning media. The browser checks playback and uploads a new version. A failed replacement must leave the earlier clip usable.
4. [Final assembly](src/hooks/useFinalAssembly.ts) combines clips through Replicate and FFmpeg. Check for changed scenes before using an earlier final cut. Publishing remains manual.

A web reload can leave a scene marked interrupted. The phone can resume a saved operation. Neither behavior guarantees a complete cross-device history. Never resubmit an uncertain paid request just to check its status.
