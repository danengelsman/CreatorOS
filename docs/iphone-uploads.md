# iPhone uploads in Video Studio

This Phase 6.2 draft pairs with iPhone Build 9. The web app lists only the files that a creator explicitly chose to upload. It never changes the current project, its script, the storyboard or an existing render.

## Try it privately

1. Use a test account and disposable media. Sign into the same account on the phone and in the browser.
2. On iPhone, open Video Studio and import a photo or video into a scene. Tap **Upload to Bravlo**, check the size, then tap **Upload now**. Stay on the sheet while the transfer runs. Wi-Fi only defaults to on.
3. On the web, go to **Video Studio → iPhone uploads → Browse**. The list loads up to twelve file details per page. The storage figure is the sum of loaded files, independent of any account quota. Choose a file to download for preview. Try **Save a copy**. Some MOV codecs require a local player.
4. Upload the exact same file again. Confirm that only one entry appears after refreshing. Change accounts and check that the previous list and preview disappear.
5. Remove the online copy and check the original still plays on the phone. Try cancel and retry during a second transfer. No AI request is necessary.

## Before releasing

- Run `npm run test:phone-storage` with Java 21, then `npm run test:unit`. The storage tests use the local Firebase emulator with synthetic accounts and the same two-request upload format as the native client. The tests do not exercise Apple networking or live account permissions.
- Review and publish the new Storage rules to a test project before enabling clients there. Without those rules the old default denies access. Confirm that the intended HTTPS app origin can read private objects through the Firebase browser SDK with the bucket’s CORS settings. Do not make the bucket public. Test in Safari and Chrome.
- Objects live under `library/{uid}/{sha256}.{jpg|mp4|mov}`. Each creator may create, list, read and delete their copies. Replacements are denied. JPEG has a 10 MiB limit. MP4 and MOV have an 80 MiB limit. The browser checks the content hash before opening an in-memory URL. Closing the preview releases that URL. No permanent download link is stored in a project.
- The rule validates the key shape, declared type and individual size. It cannot verify the actual file format or impose a total account limit. Before expanding the beta, add server-enforced storage budgets, usage monitoring and deletion checks for account closure. A video may carry audio and location metadata. Account for this in the privacy notice.
- Concurrent deletion or an offline client can make a listing stale. Refresh before retrying. Canceling a request after storage accepted the file may leave a completed copy, which a retry will recognize.

## Combined preview with Build 11

This branch pairs the Build 9 uploader with the Build 10 reader and safety changes. Build 11 displays its identity under More. The Coach tab offers curated on-device guidance. Video creation can contact a paid service. Use saved clips and disposable files during acceptance testing.

The Storage rules here are a staged change. First verify the version-aware iPhone reader. Roll out the web writer with the corresponding server changes and refresh old sessions before requiring versioned writes. The rules allow owner reads and deletions for existing scene and final files, and only accept new, uniquely named MP4 renders up to 80 MiB. Older writers cannot replace a legacy object once these rules are active. Check previous and new web videos on both clients before any production rollout. Use a separate test environment for upload and deletion.

The rules check the declared file type, name and individual size. They do not inspect all bytes or enforce an account-wide storage budget. Token-bearing download links can grant access to a person who has a link. Review link handling, account deletion and retention before inviting more people. Lost job recovery across a web reload remains incomplete. A second render may use additional credits.
