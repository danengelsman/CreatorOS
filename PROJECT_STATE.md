# Bravlo project handoff

**January 1, 2027 · Private testing · Phase 6.2**

Use **Bravlo 1.7.1 (Build 15)** on iPhone. It includes the uploader, safer clip handling, caption review, storyboard tools and render progress. No separate Build 9 or 10 installation is needed. **Phase 6.3 is proposed.** Hold the wider beta and paid launch until the checks below have evidence.

## Where to look

| Question                       | Reference                                                                                                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What can I use today?          | [Web README](README.md) and the private `bravlo-iphone` README for the installer, signing steps and device tests                                                          |
| Which versions am I comparing? | [Web package](package.json) (`bravlo-web` 0.1.0-beta) plus the production commit in Vercel. On iPhone use `pubspec.yaml` and check **More** on the installed copy.        |
| What talks to what?            | [Architecture](ARCHITECTURE.md), [account limits](SESSION_ACCOUNT_LIMITS.md) and [older Studio drafts](docs/studio-legacy-draft-recovery.md)                              |
| How do I test safely?          | [Selected uploads](docs/iphone-uploads.md), [render safety](docs/render-safety.md), [web CI](.github/workflows/ci.yml) and [release checks](PRODUCTION_READINESS_PLAN.md) |

The [live web address](https://creator-os-delta-lilac.vercel.app) also serves iPhone API requests. The GitHub name, deployment address, Firebase project, Google consent branding and iOS identifier (`com.bravlo.bravlo`) are separate settings. Keep the existing address and identifiers when updating repository links. Use the Stack B mark with the Copper Glacier palette.

## Feature baselines

These are the merges that introduced the current features. A subsequent documentation commit can change the production SHA without changing the feature set.

- **Web through #110 (`20789cf`).** The Bravlo rebrand, legal pages, connected YouTube reports, AI allowance display and voice previews precede the photo animation, selected iPhone uploads and safer render changes. Video Studio can animate a starting photo, optionally use a supported ending frame and assemble a downloadable MP4. Provider access, credits and storage permissions still apply.
- **iPhone through #15 (`c09cccd`).** Builds 5–7 added web browsing, optional text sync and photo animation. Build 8 added web clips. Build 11 combined the Build 9 uploader with Build 10 safety changes. Builds 12–14 added caption review and storyboard direction. Build 15 shows the current step, elapsed time and progress when available.
- **Sharing is deliberate.** Both clients can use the same account. Linking a draft synchronizes supported text fields. A web clip can be copied to the phone. Uploading a selected phone file makes a library copy, without editing a web scene. Whole storyboards and media do not automatically sync. The phone Coach uses curated local tips.
- **Limits.** Creators publish the exported video themselves. Billing, revenue tracking, live community features and TikTok reporting remain outside the tested product. Earlier pricing and launch proposals are provisional.

## Evidence and next checks

The web baseline passed 716 unit tests in 64 files, Firestore rules and concurrent reservation checks, and two Storage emulator tests. Build 15 passed 103 Flutter tests. These results cover simulated inputs. A packaged iPhone app, green CI or successful Vercel deployment cannot establish live Storage permissions, provider charges or physical-device behavior.

| Before moving forward         | Evidence to record                                                                                                                                                                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Test without spending credits | On Build 15 and the same web account, link a disposable script, edit offline, resolve a conflict and check account switching. Review an outline, keep the original and preview a saved clip.                                                                 |
| Verify media permissions      | In a test environment, verify the deployed rules and browser access. Check old and versioned clips, interrupted uploads, duplicates, a second account, deletion and retention. Verify quotas and account closure before inviting more people.                |
| Protect footage and spend     | Use simulated failures first. Reject invalid downloads, preserve the previous clip, flag stale finals and block new submissions at insufficient allowance. Confirm status and download still work at zero. A live render needs a separately approved budget. |
| Release review                | Confirm device sign-in, Google consent branding and verification status, privacy disclosures, support and signup paths. Match campaign claims to demonstrated behavior. Record build, web SHA, environment, device, result and failures privately.           |

## Proposed Phase 6.3 · Render manager and recovery

Start with one interruption test. Submit once to a simulated provider, close the client, reopen it and recover the **same** operation. Confirm one reservation, one submission and a playable result. Repeat after a web reload and a phone restart.

1. Give each account a list of active, completed, interrupted and failed jobs with project, scene, last check and estimated credit impact. Hide the list immediately on account change.
2. Save the operation identity durably. Reconcile missing acknowledgements and timeouts before offering another paid request. Distinguish **Resume** from **Generate again**.
3. Test loss of network, stale edits, missing IDs, two tabs, repeat taps and failed saves. Preserve the last usable clip and prevent an old result from replacing a newer edit.

Build 16 is a planning label. Multi-scene editing, narration and publishing are later possibilities. Do not promise dates or background processing.

## Keeping this current

At each feature merge, update the relevant README, this checkpoint and affected test guides. Record what merged, what deployed, what ran on a device and what remains unverified separately. Keep installers and account-specific evidence in private storage. For the earlier engineering history, run `git show 20789cf:PROJECT_STATE.md` or `git show 20789cf:ARCHITECTURE.md`. Historical briefs retain their original product names.
