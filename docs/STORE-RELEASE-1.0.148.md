# Huslyg 1.0.148 store candidate

Verified 30 October 2026. Both signed builds contain the newest application source, including the refreshed intro illustrations, from commit `33b97fa05c4f19bb5b5cf1c63e8a72497795f0b2` on `seo/huslyg-landing-basics`. Later commits update store metadata and verification records only.

| Platform | Version / build | EAS build | Current store state |
| --- | --- | --- | --- |
| iPhone / iPad | 1.0.148 / 143 | [c43271cb-8e95-4cb2-9bba-914452d5889c](https://expo.dev/accounts/mohammed.mousleh/projects/huslyg/builds/c43271cb-8e95-4cb2-9bba-914452d5889c) | Upload finished, Apple VALID, selected in editable draft |
| Android | 1.0.148 / 140 | [c9d74b4e-d004-428a-9622-fc8f92349ed6](https://expo.dev/accounts/mohammed.mousleh/projects/huslyg/builds/c9d74b4e-d004-428a-9622-fc8f92349ed6) | Signed AAB ready; automatic upload rejected with permission error |

Use `dist/Huslyg-1.0.148-huslyg-code140.aab` for a manual Play Console upload. The older code 139 bundle must not be the final release candidate. The service account authenticates, but Google Play's editing/upload API returns HTTP 403. No new Android draft upload can be claimed until that permission is corrected or the owner uploads this exact AAB. Failed submission: `65470449-e630-4ce4-b291-9ec17a3cec70`.

Apple app `6828168607`, bundle `dk.dithjem.stromblik`, retains the same editable version ID `96e48a4c-a278-4a89-ba8f-e3eddea04fc2`. Primary and sole storefront locale: Danish. All 30 screenshots in five device formats are COMPLETE. Review credentials and contact details remain private and present. Pricing is free, Denmark only, with manual release. Header and search artwork have finished processing and both placements are ACTIVE in the draft. No App Review submission or public release was made.

## Artifact verification

- iOS: `dist/Huslyg-1.0.148-ios-build143.ipa`, 14,343,259 bytes, SHA256 `44db257b0080e6a622b59501a67dcf8dd5da19ef593472044a1145a04e28eff2`. App Store provisioning, SDK 26, no debug entitlement and privacy manifests checked.
- Android: `dist/Huslyg-1.0.148-huslyg-code140.aab`, 47,559,763 bytes, SHA256 `043de2e431b75bddb535eadcd6749a66db2ff4a3b0305c05794908d66f69f165`. Package `dk.huslyg.app`, target SDK 36, release signature and unchanged upload certificate checked; 64-bit ELF load segments have at least 16 KiB alignment.
- Both packaged JavaScript bundles contain the latest house/energy illustration markers, production API URL, privacy URL, password-login UI and demo label. The private reviewer password is absent.
- TypeScript, store configuration, online production/public URL checks and ten focused utility/native/store/public-price test scripts passed. The 399 committed candidate files and text inside ZIPs passed the credential and GitHub file-size scan.
- These are cloud-build and static artifact checks. Neither new binary has been installed or tested on a physical device. Windows checks do not constitute macOS codesign validation or Play App Signing/installed APK verification.

## Remaining public release gates

App Privacy, Google Data Safety, Apple's encryption/export assessment, account-level declarations, final native screenshot accuracy and exact-build internal/TestFlight testing remain open. See [the detailed readiness checklist](APP-STORE-READINESS.md). Do not infer a public release is ready from a successful binary upload.

Builds use the existing production API; no backend deployment, database migration or customer-data operation was performed for this update. Private keys, reviewer credentials and build binaries stay in ignored local storage; source and store artwork are committed.

Git push is blocked by the expired GitHub CLI/keyring login. The attempted device authentication expired without completion. Refresh the existing login with `gh auth refresh -h github.com`, then push the current branch. No remote push is claimed in this record.
