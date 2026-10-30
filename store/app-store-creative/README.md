# Huslyg — Danish header and search artwork

30 October 2026. Original artwork matching the approved App Store/Google Play campaign: Fraunces headings, pastel gradients, decorative icons and the existing house illustration. Danish only.

| File | Purpose | Dimensions |
| --- | --- | --- |
| `da/header-da.png` | Product page header | 3840 × 1646 |
| `da/search-da.png` | Organic search results | 3840 × 2560 |

Both are opaque RGB PNGs. Exact sizes, file hashes and placement types are recorded in `manifest.json`; Apple's live specification response is retained in ignored `.tmp/app-store-creative/ref-data.json`. `index.html` and `preview.png` show the artwork locally, not an Apple device preview.

The header uses our own `public/landing/house.svg`. The search asset incorporates the actual React Native Web consumption screen with clearly labelled synthetic readings. Its fictional content and decorative device hardware match the existing campaign; native iOS appearance has not been verified. No specific purchase price, discount, website URL, invented testimonial or third-party marketplace logo is included.

These are the optional **creative assets** introduced for iOS 27 / iPadOS 27 and later. They are separate from the 30 Danish screenshots already in the draft. The placements use `CREATIVE_ASSETS`, `PRODUCT_PAGE_HEADER_ASSET`, `APP_STORE_SEARCH_RESULTS_ASSET`, and `DEFAULT_PROFILE`; they are not paid Apple Ads placements.

The upload script checks that the primary locale is `da` and that the editable App Store version has only Danish localisation. `upload-verification.json`, when present, records image processing and the exact draft placement readback. `PREPARE_FOR_SUBMISSION` is an editable, unreviewed creative asset; it is not App Review approval. Assets attached to the app draft go live only after the relevant review/release. No review submission or public publication is performed by this task.

ZIP package: `store/Huslyg-App-Store-header-og-soegning.zip`.

Rebuild: `node scripts/build-app-store-creative.mjs`. Upload automation uses only the existing EAS-managed Apple API key in memory; no credentials are included in this directory or ZIP.

Sources checked 30 October 2026: [Apple creative-asset specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications), [manage creative assets](https://developer.apple.com/help/app-store-connect/manage-app-information/manage-your-app-store-assets), [creative guidance](https://developer.apple.com/app-store/asset-best-practices/), [WWDC26 overview](https://developer.apple.com/videos/play/wwdc2026/205/).
