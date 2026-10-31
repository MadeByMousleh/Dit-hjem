# Huslyg 1.0.150 store candidate

31 October 2026. Built by EAS from commit `81482de` on `feature/el-page-heating-flag`: El page redesign, heating hidden behind `app_metadata.heating`, empty intro, Eloverblik connect placeholders, store texts without heat.

| Platform | Version / build | EAS build | Store state |
| --- | --- | --- | --- |
| iPhone / iPad | 1.0.150 / 144 | [3f1ac226-b9de-40ca-aac6-a3aa93bd1ad3](https://expo.dev/accounts/mohammed.mousleh/projects/huslyg/builds/3f1ac226-b9de-40ca-aac6-a3aa93bd1ad3) | Uploaded (submission `8dc1c7ea-ee45-4acf-a41c-010343be96d3`), Apple VALID, selected in the editable draft, renamed 1.0.150 |
| Android | 1.0.150 / 141 | [ed5c8efa-eedf-46ce-bbc7-f2066d0f779b](https://expo.dev/accounts/mohammed.mousleh/projects/huslyg/builds/ed5c8efa-eedf-46ce-bbc7-f2066d0f779b) | Signed AAB ready. Automatic upload failed again: the service account has no permission (submission `94cb9f70-1d33-41c5-9392-5f045b8fbf48`) |

Artifacts: `dist/Huslyg-1.0.150-ios-build144.ipa` (SHA256 `de226da1694dfb11ef8f0d9d5d4d5b8dfad21db6abd5010da16a71541f0cf47e`) and `dist/Huslyg-1.0.150-huslyg-code141.aab` (SHA256 `4494e8aa26828ec5cab371cbc7c7b7175b1799d334d1ea75409fe672d13b3d51`). Both passed the existing artifact checks (`.tmp/store-release-150/verify-*.mjs`): app id, version, signing, production API, privacy URL, demo label, no review password.

App Store draft (Danish only): description, keywords and promotional text updated without heat and read back; 30 new screenshots COMPLETE and ordered; header unchanged and search artwork replaced, both ACTIVE. Review contact and login still present. Not submitted for App Review; App Privacy, export compliance and the other gates in [APP-STORE-READINESS.md](APP-STORE-READINESS.md) remain open.

Google Play: upload `dist/Huslyg-1.0.150-huslyg-code141.aab` to the internal track by hand, and replace texts and images from `store/Huslyg-butikspakke-v2-da.zip` (texts in `store/listing-v2/texts/google-play/`). Neither build has been tested on a device from the store.
