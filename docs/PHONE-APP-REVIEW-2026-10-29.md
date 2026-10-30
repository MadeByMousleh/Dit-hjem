# Phone review before continuing store images

The owner requested a fresh APK on their phone, inspection of the current app, and then new store images in the Tiimo-inspired direction with realistic iPhone-style frames. The earlier store captures are from an older app and are not being treated as the latest UI.

## Fresh local test build

- Artifact: `dist/Huslyg-1.0.142-phone-review.apk`.
- Package: `dk.dithjem.stromblik`, versionName `1.0.142`, versionCode `143`, target SDK36. This updates the existing local test app; Play's separate `dk.huslyg.app` package has not been republished by this task.
- Size: 93,600,909 bytes.
- SHA256: `813157dfe24e32b1782c8a9b2a10a33a13dc192d5ef702cc8ec982332bc50d99`.
- Existing Android test/debug certificate SHA256: `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`, verified equal to the APK pulled from the phone before installation.
- Explicit backend: `https://dit-hjem-five.vercel.app`. Build used `EXPO_NO_DOTENV=1`, Java17 and the known Android SDK. No environment file was edited or loaded for the build.
- Root TypeScript and Gradle `assembleRelease` passed. APK signature, package/version, exact packaged/build Hermes bundle equality, API marker and absence of server-key patterns passed.
- All175 packaged application code sources match the current checkout, including DashboardOverview, WidgetGlance, HeatCard, HeatingConnection, HeatingPage and HeatingUsageCard. Metro's synthetic image-loader modules are excluded from code-text equality, since they are generated modules rather than PNG source text.

## Installation and review boundary

Installed successfully on the connected Samsung SM_A576B with `adb install -r`. No uninstall, app-data clear, logout, account mutation or provider change. Package manager confirms1.0.142/code143; activity launch returned Status ok and the app process is running.

The initial phone check was blocked by the lockscreen. The owner subsequently unlocked the Samsung and left Huslyg open. Foreground package and1.0.142/code143 were confirmed again. A private physical screenshot visibly verifies the new dated personal greeting, price-advice sentence, new chart cards and teal navigation. The existing authenticated household opened with the installation's data retained.

A subsequent screenshot showed the Affald view. The intended Varme navigation was not verified: the owner then moved to another application. Remote interaction stopped. An unrelated screenshot was deleted without being viewed or used; the temporary device screenshot was also removed. No claim of full physical Varme, gesture, load-timing or provider verification is made.

Store-image work resumed only after the actual current home UI had been inspected. Fresh local AppScreen export and the isolated synthetic review account are used for all public materials. The native personal screenshots remain private and are not included in the store-image package.

The existing 1.0.142 APK from earlier today predates several current source edits; this new suffixed artifact is a fresh build, not an installation of that older file. Its larger byte size and distinct SHA256 identify it.

No backend deployment, production DB/Auth change, commit, push, store upload or store release. Fresh synthetic captures replace the older screens inside the Tiimo-inspired artwork, preserving the requested realistic iPhone-style frame. Only the temporary browser's local demo widget layout is customized; no phone/customer preferences are modified.

Private local verification: `.tmp/phone-review-current/artifact-verification.json`. It contains build/source hashes and no passwords or provider tokens. Any phone screenshots captured later remain private under `.tmp/` unless they are independently confirmed synthetic and appropriate for public use.
