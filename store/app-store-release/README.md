# Huslyg — App Store image package

**Current App Store setting: Danish only.** At the owner's explicit request, Apple now has primary locale `da`, Danish app info/text and 30 Danish screenshots in five device sets. English store localisation was removed; English original files below are retained locally only. See `locale-verification.json`. Use `store/Huslyg-App-Store-dansk.zip` for a Danish-only upload package.

30 October 2026. Six coordinated campaign images per device size, in Danish and English, following the approved Google Play campaign with richer pastels, Fraunces headlines, metallic device frames and original decorative artwork.

Open `index.html` for the full gallery. `preview-iphone.png` and `preview-ipad.png` show the two series together.

| Folder in each language | PNG size | Apple screenshot slot |
| --- | --- | --- |
| `iphone-6.9` | 1320 × 2868 | Large iPhone with Dynamic Island (`APP_IPHONE_67`) |
| `iphone-6.5` | 1242 × 2688 | Large iPhone with Face ID (`APP_IPHONE_65`) |
| `iphone-6.3` | 1206 × 2622 | Medium iPhone with Dynamic Island (`APP_IPHONE_61`) |
| `ipad-13` | 2064 × 2752 | 13-inch iPad (`APP_IPAD_PRO_3GEN_129`) |
| `ipad-12.9` | 2048 × 2732 | Older 12.9-inch iPad (`APP_IPAD_PRO_129`) |

`da/` has Danish headlines. `en-US/` has English headlines; the screenshots correctly retain the app's Danish interface. Each folder contains:

1. `01-overblik.png` — home overview
2. `02-elpriser.png` — electricity prices
3. `03-forbrug.png` — historical consumption
4. `04-widgets.png` — dashboard customisation
5. `05-familie.png` — family sharing
6. `06-dine-data.png` — export and account controls

All 60 files are opaque RGB PNGs with exact dimensions and SHA256 values in `manifest.json`. Images are numbered in intended display order. No Apple Watch, Mac or Vision Pro screenshots are supplied because those products were not prepared or verified in this task. The app icon comes from the signed iOS binary; do not use a Google Play feature banner as an App Store screenshot.

## Source and verification

Screens show the actual current AppScreen components rendered using React Native Web, with the isolated synthetic review household. The visible example email is the reserved fictional address `demo@example.com`. The local response fixture selects supported dashboard cards; no remote account, credentials, household data or preferences were changed. All browser captures reported zero page errors. Decorative device hardware, status bar and feature callouts are presentation artwork, not native screenshots or additional app controls.

There are no invented reviews, rankings, downloads, testimonials or promised savings. The displayed consumption is labelled fictional. No reviewer password or real household is in the package. The redesigned intro is not advertised in these images, because it is not in the currently selected iOS build.

Native iPhone/iPad appearance has not been verified. Apple's `COMPLETE` asset-processing state, when recorded in `upload-verification.json`, verifies asset acceptance and ordering; it does not mean App Review approval or device testing. App Privacy, export compliance and other remaining release gates are tracked in `docs/APP-STORE-READINESS.md`.

The final ZIP is `store/Huslyg-App-Store-images.zip`. Raw source captures are retained separately in the workspace and excluded from the upload ZIP. No credentials are needed to open the package.

Regenerate with `node scripts/build-app-store-screenshots.mjs`; use an installed Playwright module via `PLAYWRIGHT_MODULE` if needed. Rebuilding changes hashes and requires a new explicit screenshot upload. Google Play artwork is unchanged.

Official dimensions: [Apple screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/).
