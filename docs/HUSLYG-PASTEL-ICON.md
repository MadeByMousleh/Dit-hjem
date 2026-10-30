# Huslyg pastel icon

29 October2026. Owner requested a simple, clean app icon matching the new store-page design, then explicitly rejected connected outline strokes in favour of a softer, rounder symbol. The current icon has two disconnected filled shapes: a muted-purple rounded roof (`#746080`) and a plum rounded house body (`#453650`), with an arched doorway formed by negative space. Solid lavender background (`#E8DFF4`), no outline strokes, text, extra symbols or baked-in store corner mask. Editable vector sources remain under `assets/brand/`.

Generated assets: main1024px icon, opaque1024px iOS icon, opaque512px Play icon, transparent adaptive foreground and native splash mark, all15 existing Android launcher WebPs and five native splash densities. Adaptive foreground pixels fit the33/108-radius safe circle. Store RGB/no-alpha, native configuration and metadata checks pass. Original artwork is rendered directly from SVG via `scripts/build-huslyg-icons.mjs`.

Local Android adaptive background and Expo configuration match the new lavender. Both store packages' icon files and manifests are updated. No website/backend deployment or store metadata upload.

Previous outline test artifact, superseded by the separated-shape revision: `dist/Huslyg-1.0.142-lavender-icon.apk`,93,625,965bytes, versionName1.0.142/code143, package `dk.dithjem.stromblik`, production API `https://dit-hjem-five.vercel.app`. SHA256 `51b07b0a15164f702721b6825c06d9330c29572fee16f82c109776a9319a1837`. Its test certificate and exact reviewed JavaScript are retained for the new revision. Current artifact: `dist/Huslyg-1.0.142-soft-icon.apk`; current verification and installation evidence are recorded in `store/listing-v2/icon-verification.json` and `.tmp/phone-review-current/icon-apk-verification.json`.

The first attempt to exclude Metro's bundle task failed because Gradle resource providers require that task to complete. A normal `assembleRelease` then passed, and exact bundle equality verified that the app screens were retained.

Installation used `adb install -r`, with no uninstall or data clear. The streamed installer returned an empty transport error, but the installed package path changed and read-only SHA256 of its actual base.apk exactly matches the new artifact above. Thus installation is verified by readback; no repeat install or device manipulation was required. Launcher visual appearance has not been physically photographed. The user's current foreground app was not opened, inspected or changed by this icon update.

Evidence: `.tmp/phone-review-current/icon-apk-verification.json` and `store/listing-v2/icon-verification.json`. No app feature, backend/Auth/provider setting, Git commit/push, Play or App Store release.

Separated-shape revision: `dist/Huslyg-1.0.142-soft-icon.apk`,93,591,617bytes, SHA256 `698c016dc1440fac9fb0bdb420e393c6d8729c58e19905fdd11753602f728606`. Normal Gradle build passed; app JavaScript is identical to the original reviewed1.0.142 APK, certificate continuity and all15 packaged icon resources pass. Installation returned Success, and direct SHA256 of installed base.apk matches. Existing app data retained. Store package contains updated512px Google Play and1024px App Store icons. Launcher appearance remains unphotographed.
