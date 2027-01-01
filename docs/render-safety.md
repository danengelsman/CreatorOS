# Video safety rollout

1. Test the Build 10 reader with an existing web project first. Sign in, download a clip, check the preview and reopen the app. Use a test project to verify the warning on an older final cut. Check the same flow with a versioned clip before rolling out web writes. Older iPhone builds only recognize the original filenames.
2. Release the compatible reader before enabling the new web writer. Keep the phone upload drafts separate until both readers have passed. Existing web projects need no migration.
3. Confirm provider media types, allowed download URLs, server temporary disk, request timeout and response limits on staging. Use an already rendered sample. A successful download should never submit a new render. This change does not add a persistent job history.
4. Keep prior objects during recovery. No automatic deletion is enabled. Budget for extra storage until there is a retention policy and a server-side check that no saved project references an object. Rolling back to an old writer could overwrite a legacy filename. Preserve unique paths during rollback.

## Expected behavior

- A transaction reserves 60,000 daily units per text or photo render and 20,000 for assembly before submission. The balance is shared with other AI features. This is an estimate, not a dollar guarantee. Other AI routes still record usage after success.
- A definite request rejection releases the estimate against the original day. A timeout, ambiguous provider failure or missed reconciliation may leave the estimate in use until reset. Check the provider job history before retrying. Authenticated status checks and downloads remain rate limited and available at zero balance.
- The server checks the download status, type, size up to 80 MiB, and MP4 structure before sending it. The browser checks the first frame and duration before uploading a new file. Later frame corruption may still be possible. Failed uploads and discarded edits can leave an unreferenced version. The original file stays available.

## Repeatable checks

Run `npm run test:unit` for submission, download and storage regressions. Run `npm run test:rules` with Java 21 for the isolated Firestore rules and concurrent reservation test. Run `node tests/sceneRender.browser.mjs` with Playwright Chromium for edits during rendering and failed replacements. These checks use simulated providers.
