Current release candidate: **1.0.148**, iOS143 / Android140. See [verified build and upload status](STORE-RELEASE-1.0.148.md). The preparation records below describe earlier builds. Danish is now the sole active Apple storefront locale.

# iPhone release preparation — 30 October 2026

App Store Connect app: [Huslyg](https://appstoreconnect.apple.com/apps/6828168607/distribution/ios/version/inflight).
Bundle identifier: `dk.dithjem.stromblik`. Apple team: `PJCAANNF9R`.

## Verified preparation

- Existing Expo login and EAS-managed Apple API key work. No new developer account or signing key is required.
- iOS **1.0.147 / build 142** is built, uploaded, processed by Apple as `VALID`, and selected in the editable App Store draft.
- [EAS build](https://expo.dev/accounts/mohammed.mousleh/projects/huslyg/builds/ae940472-8870-48c9-9dce-c7e7b089c4e1); [completed upload](https://expo.dev/accounts/mohammed.mousleh/projects/huslyg/submissions/980320c1-2d43-4c5b-8c16-27bfe06b4e59).
- Local artifact: `dist/Huslyg-1.0.147-ios-build142.ipa`, 14,337,526 bytes, SHA256 `7c031a8688f8df056af2b21e6a4a4ef8f5881a8dd9eea20bbfcdd3b9c0caac50`.
- IPA metadata: App Store provisioning, no debug entitlement, Xcode/iOS SDK 26.0, minimum iOS 15.1, 15 privacy manifests. Production privacy link and password-login UI are packaged; reviewer password is not embedded. This is static Windows verification, not macOS codesign or physical-device testing.
- Danish and English names, descriptions, keywords, support/marketing/privacy links are saved and read back from Apple.
- Private App Review login, instructions, email and owner-supplied phone are saved after explicit approval. Credentials remain excluded from repository files and screenshot uploads.
- Ordinary password login to the isolated synthetic review household passed. Only this demo account's onboarding flag was advanced from version 2 to 3, so the new onboarding does not require the reviewer to supply a real address. No customer profile or global Auth setting changed.
- Age questionnaire completed from the utility's actual features: no ads, gambling, adult/violent/medical content, chat, social media, unrestricted embedded browsing or broadly distributed user content. Apple returned `FOUR_PLUS`. Private household floor-plan uploads are not a public content feed.
- The original two plain screenshots per device family/language were followed by a full App Store campaign: six promotional screenshots in five iPhone/iPad sizes, with Danish and English headlines (60 PNGs). It follows the approved Google Play campaign with Fraunces headings, pastel gradients, metallic device frames and original decorative callouts. Files/gallery: `store/app-store-release/`; ZIP: `store/Huslyg-App-Store-images.zip`. Local dimensions, RGB/no-alpha format and SHA256 hashes are verified. At 09:59 Copenhagen time Apple returned `COMPLETE` for all 60 assets; all ten sets were ordered and our earlier plain drafts replaced. Evidence: `store/app-store-release/upload-verification.json`. This is asset acceptance, not App Review approval or native screenshot accuracy verification.
- Screenshot source is the actual current React Native Web AppScreen with the dedicated fictional household. A local response fixture uses the reserved display email `demo@example.com` and supported dashboard card choices; no real account/profile preference was changed. The reviewer username/password are not shown. Native iOS appearance remains unverified. The new local-only intro artwork is not advertised in this campaign.
- Release mode is **MANUAL**. App Review submission and public release are separate actions; neither has been performed.
- Owner selected **free, Denmark only**. Apple readback verifies zero DKK, Denmark as the base territory and the only available country, no preorder and no automatic expansion to new countries.
- Owner subsequently required Danish-only presentation and explicitly approved removing English from App Store Connect. Readback on 30 October verifies primary locale `da`, only `da` in app-info and version localisations, and 30 active Danish screenshots across five device sizes. English store localisation and its images are removed; original English files remain locally. `store/app-store.config.json` now contains only Danish. Evidence: `store/app-store-release/locale-verification.json`.
- Dedicated Danish header and organic search creative assets were also created and assigned to the existing Danish draft using Asset Library: `store/app-store-creative/`. Header 3840 × 1646; search 3840 × 2560, opaque RGB PNGs. These optional placements display on iOS/iPadOS 27 and later. The verified image/placement processing states are in `upload-verification.json` in that folder and `store/release-status.json`; assigned does not mean processed, reviewed or publicly published. No Apple Ads campaign or review submission was created. Artwork preview and ZIP: `store/Huslyg-App-Store-header-og-soegning.zip`.

## Remaining release gates

1. **App Privacy:** complete and publish the actual App Store Connect privacy answers. The API key/metadata workflow used here does not provide that questionnaire. The website policy alone does not publish the privacy label. See `store/app-store/PRIVACY-AND-ENCRYPTION.md` for the prepared technical input.
2. **Export compliance:** Apple reports `MISSING_EXPORT_COMPLIANCE` for build 142. Its exemption flag remains unset. Complete the encryption assessment and any documentation Apple requires. The app contains its own data/session encryption in addition to HTTPS; do not describe it as HTTPS-only.
3. **iOS validation:** install the exact build through TestFlight after export compliance is resolved. Check login, keyboard/address onboarding, saved demo consumption, navigation, document picker, local notification permission and account/privacy screens. Screenshots were made using the current AppScreen in React Native Web, not an iOS device/simulator. Native screenshot accuracy and final approval remain open; replace them if the iOS UI differs.
4. **Account-level declarations:** confirm Apple agreements, developer/trader information and any account banners in App Store Connect. Team type is Individual; local app branding does not change Apple's legal seller identity. This audit did not verify acceptance of account-level agreements or EU trader status.

After these are complete, validate the draft and submit it for **App Review**. A completed EAS upload is not App Review submission or approval. Keep manual release unless the owner chooses automatic publication.

## Evidence and checks

Ignored `.tmp/ios-release-readiness/` contains sanitized Apple audit, preparation, age-rating, artifact and screenshot-upload records. Private reviewer credentials stay in their pre-existing ignored file. No server deployment, schema migration, customer-data cleanup or Git push was performed.

TypeScript, store configuration, native configuration and release guard checks passed. Browser screenshot capture reported no page errors. No physical iPhone test has been performed.

Official references: [Expo iOS submission](https://docs.expo.dev/submit/ios/), [Apple export compliance](https://developer.apple.com/help/app-store-connect/manage-app-information/overview-of-export-compliance/), [App Privacy](https://developer.apple.com/app-store/app-privacy-details/), [screenshots](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/), [age ratings](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/).
