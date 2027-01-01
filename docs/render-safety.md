# Render safety and recovery

**Private test baseline** · [Web through #110 and iPhone Build 15](../PROJECT_STATE.md). The clients include version-aware reads and selected uploads. A website release does not deploy Firebase rules.

## If a render stops

On iPhone check the current step, elapsed time and last update. If **Resume render** is available, use it to check the saved operation. A missing percentage can mean the provider has no estimate. On the web, a reload can leave a scene interrupted. Check the existing job with the provider before generating again. A second submission can cost more credits.

## Before wider testing

1. With disposable accounts in staging, open a legacy clip and a new versioned clip on both clients. Preview, reopen and check the warning after changing a scene in an earlier final cut. No new render is needed.
2. Confirm web writers use unique paths and refresh old sessions before enforcing the [Storage rules](../storage.rules). Older writers may fail. Verify owner reads and deletes of existing media and run the [phone upload checks](iphone-uploads.md). Check authenticated access in Safari and Chrome. Review token-bearing links separately because people with a link may have access.
3. Confirm allowed download URLs, response limits, provider types, temporary disk and request timeouts with saved samples. Simulate a failed replacement and insufficient allowance. Confirm the old clip plays and no extra job starts.
4. Keep prior objects during recovery. No automatic cleanup is assumed. Check project references, retention and storage budgets before deletion. Preserve unique paths during rollback.

## Expected behavior

- A transaction reserves 60,000 daily units per text or photo render and 20,000 for assembly before submission. The balance is shared with other AI features. This is an estimate, not a dollar guarantee. Other AI routes still record usage after success.
- A definite request rejection releases the estimate against the original day. A timeout, ambiguous provider failure or missed reconciliation may leave the estimate in use until reset. Check the provider job history before retrying. Authenticated status checks and downloads remain rate limited and available at zero balance.
- The server checks the download status, type, size up to 80 MiB, and MP4 structure before sending it. The browser checks the first frame and duration before uploading a new file. Later frame corruption may still be possible. Failed uploads and discarded edits can leave an unreferenced version. The original file stays available.

## Repeatable checks

Run `npm run test:unit` for submission, download and storage regressions. Run `npm run test:rules` with Java 21 for the isolated Firestore rules and concurrent reservation test. Run `node tests/sceneRender.browser.mjs` with Playwright Chromium for edits during rendering and failed replacements. These checks use simulated providers.
