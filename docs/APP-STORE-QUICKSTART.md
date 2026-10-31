Current release candidate: **1.0.150**, iOS144 / Android141. See [verified build and upload status](STORE-RELEASE-1.0.150.md). The preparation records below describe earlier builds. Danish is now the sole active Apple storefront locale.

# iPhone preparation, 30 October 2026

Current Apple candidate: **1.0.147 / build 142**, EAS `ae940472-8870-48c9-9dce-c7e7b089c4e1`. Built, uploaded, Apple `VALID`, selected in draft. Danish/English listing, approved private reviewer fields, 4+ age rating and browser-rendered iPhone/iPad screenshot drafts are saved. Owner selected free / Denmark only; price and sole-country availability are read-back verified. Release is manual. App Privacy, export compliance, native iOS verification and account-level declarations remain open. No App Review submission or public release. See [current readiness](APP-STORE-READINESS.md); the build tables below are historical.

# Historical follow-up: Google-testlogin, 29. oktober 2026

En dedikeret isoleret produktionskonto med 70 dages fiktive forbrugsdata er oprettet og verificeret. Adgangskoden findes kun i den private Notesblok-instruktion; den må ikke kopieres til dette dokument. Se [STORE-REVIEW-ACCESS.md](STORE-REVIEW-ACCESS.md).

Brug de nye password-aktiverede builds:

| Platform | Build | Fil |
| --- | --- | --- |
| Android139 | [961cab3e-b2a8-4b8c-a5f9-1f44662e6822](https://expo.dev/accounts/mohammed.mousleh/projects/huslyg/builds/961cab3e-b2a8-4b8c-a5f9-1f44662e6822) | dist/Huslyg-1.0.136-huslyg-code139.aab |
| iOS141 | [424def34-86bf-432f-976f-403d6f6a9115](https://expo.dev/accounts/mohammed.mousleh/projects/huslyg/builds/424def34-86bf-432f-976f-403d6f6a9115) | dist/Huslyg-1.0.136-ios-build141.ipa |

Android SHA256: `d3b32dd60ec9ddc3e74cf5f35d3c94706db8a9bd225ec8b8f5820e64cf0d981f`. iOS SHA256: `2f8af9b92ee36a8871f70826c4e72ee0150a32b5a9e9dc8bf30dc113f68c9512`. Begge signerede artefakter indeholder adgangskodelogin/demomærkning og ingen indbygget testadgangskode.

Ejeren har bekræftet, at Android139 og de private loginoplysninger er gemt i den interne Play-kladde. API-uafhængig uploadverifikation er fortsat ikke tilgængelig. Udgivelses-API-adgangen svarer fortsat403; det er adskilt fra det verificerede brugerlogin. iOS141 er sendt til den eksisterende App Store Connect-app; uploadstatus følges i release-status.json.

## Historisk klargøring før testlogin

# Huslyg til Google Play og App Store

Status 29. oktober 2026. Expo-projekt: `@mohammed.mousleh/huslyg`, `f053e171-eb16-4044-97b3-421dacc987a3`. EAS CLI 27.1.0. Begge udviklerkonti er ejerbekræftet.

## De rigtige app-ID’er

- **Google Play: `dk.huslyg.app`.** Ejeren oprettede en ny Play Console-app med dette ID. Android-pakken er rettet, og en ny signerede AAB er bygget til den.
- **App Store: `dk.dithjem.stromblik`.** Det er ID’et på den allerede oprettede Apple-app, App Store Connect `6828168607`. Det er ikke ændret af Android-rettelsen.
- URL-scheme `stromblik://` er bevaret til eksisterende returflows.

Den tidligere Android-bundle `Huslyg-1.0.136-code138.aab` og build `006cc07e-7fae-46c7-b07e-d0d8cafdbd1d` har det gamle pakkenavn. **Brug den ikke til den nye Play-app.** Uploadværktøjet kontrollerer nu det valgte builds projekt, platform, færdigstatus og app-ID før upload.

## Færdige builds med privatlivslink

| Platform | EAS-build | Fil |
| --- | --- | --- |
| Android 1.0.136 / code138 | [6c099f49-788c-4d82-a6c6-89d28d9effb9](https://expo.dev/accounts/mohammed.mousleh/projects/huslyg/builds/6c099f49-788c-4d82-a6c6-89d28d9effb9) | dist/Huslyg-1.0.136-huslyg-code138.aab |
| iOS 1.0.136 / build140 | [b631055f-20e4-4695-ad5f-12de215088ea](https://expo.dev/accounts/mohammed.mousleh/projects/huslyg/builds/b631055f-20e4-4695-ad5f-12de215088ea) | dist/Huslyg-1.0.136-ios-build140.ipa |

Android: 51278528 bytes. SHA256 `145fbf45ff500dca0e0c88d36650ccab00567d57de30365c08e4080b35d2564f`. Uploadcertifikat SHA256 `51:60:E6:14:4D:1C:5D:DA:AF:96:D4:30:B9:8F:F6:86:FE:93:49:5D:91:85:53:7F:1D:44:41:CC:82:CC:8F:6F`.

Signaturen er verificeret og bruger ikke Android Debug. Target SDK 36; 30 pakkede 64-bit ELF-biblioteker har mindst 16 KiB PT_LOAD-alignment. Google Play App Signing-certifikatet, APK ZIP-alignment og fysisk test er separate kontroller.

iOS: 18078118 bytes. SHA256 `e3530b1ccd254819f76857e0d149b6864d217066ec98d9b929a1f3a93d5521e1`.

IPA har App Store-provisioning, iOS 26.0/Xcode 26, minimum iOS 15.1, ingen debug-entitlements og 15 privacy-manifester. Begge artefakters faktiske Hermes-bundle indeholder `https://huslyg.dk/privatliv.html`. Windows-kontrollen er ikke macOS codesign-verifikation eller fysisk test.

## Aktuel uploadstatus

**iOS build140 er uploadet og VALID hos Apple.** EAS-submission: `ed0170dc-1582-4a18-9b64-d980009a0342`. TestFlight viser `MISSING_EXPORT_COMPLIANCE` for denne build. Der blev ikke automatisk oprettet nye testgrupper eller tilføjet testere ved denne upload. Build139 var også tidligere uploadet og står nu i intern beta; det er ikke en eksportklassificering af den nye build.

**Android er bygget og verificeret; første API-upload er afvist med HTTP 403.** Den nye, særskilte servicekonto `huslyg-play-submit@huslyg-play-f053e171.iam.gserviceaccount.com` er oprettet og knyttet til EAS. Ejeren har bekræftet appadgangen i Play Console. Submission: `3ade8be3-5750-4c0f-ad39-900abf8b558a` (ERRORED). Direkte kontrol bekræfter gyldig servicekontoautentifikation, men `edits.insert` svarer “The caller does not have permission”. Ejeren er bedt kontrollere første upload af den nye bundle og appens tilknytning. Den tidligere Cloud-servicekonto er ikke knyttet til den nye Android-app. Den nye Android-keystore er oprettet efter udtrykkelig ejerbekræftelse 29. oktober; ingen eksisterende nøgle er fjernet eller udskiftet.

Google Cloud-CLI og privat login er isoleret i ignoreret `.tmp/huslyg-play-access/`. Konto, API-aktivering og EAS-tildeling er gennemført. Nøglefilen må kun håndteres privat, aldrig til chat eller Git. Ingen Cloud-rolle er givet til servicekontoen. Se `PLAY-SUBMISSION-ACCESS.md`.

Ved et senere nødvendigt upload/genforsøg bruges kun det verificerede Android-build; start ikke en dublet, mens en submission kører:

```sh
npm run store:submit -- --platform android --id 6c099f49-788c-4d82-a6c6-89d28d9effb9
```

Profilen bruger `internal` og `draft`. Upload er ikke offentlig release. Første manuelle upload kan være nødvendig afhængigt af Play Console-appens opsætning; brug i så fald den nye fil i tabellen.

## Privatlivspolitik og offentlige links

- Politik: https://huslyg.dk/privatliv.html — publiceret, HTTP 200 på begge domæner og læst tilbage fra dansk/engelsk App Store Connect-metadata.
- Kontakt: https://huslyg.dk/kontakt.html
- Kontosletning: https://huslyg.dk/slet-konto.html

URL-filer ligger i `store/app-store/da/privacy_policy_url.txt` og `store/google-play/da-DK/privacy_policy_url.txt`. Google Play-registrering af URL’en er ikke verificeret. Se `docs/PRIVACY-POLICY-RELEASE.md` for kildegrundlag og grænser.

## Det, der stadig kræves før offentlig release

1. En accepteret intern Android-upload med den nu oprettede servicekonto.
2. Faktiske Data Safety- og App Privacy-svar; privatlivspolitikken udfylder ikke disse formularer.
3. Apples korrekte eksportkrypteringssvar for build140. Egen kryptering ud over HTTPS er ikke automatisk erklæret undtaget i app.json.
4. Reviewer-adgang med syntetiske data, butiksscreenshots og platformstest på intern Android/TestFlight.
5. Korrekte udgiver-/handelsoplysninger i konsollerne. Apple-team PJCAANNF9R har kontotype Individual; juridisk butiksudgiver afstemmes med den faktiske konto.
6. Verificering af Google Play App Signing-certifikatet og tilhørende Android App Links for det nye pakkenavn. Den nuværende assetlinks-fil gælder den tidligere test-app; den er ikke bevis for den nye Play-app.

Tilstandsfilen `store/release-status.json` bevarer ældre builds som historik og skelner mellem bygget, uploadet, testet og butiksgodkendt. Ingen offentlig butiksgodkendelse er registreret.

## Genopbygning og kontrol

```sh
npm run store:check
npm run store:check -- --release --online
npm run store:build -- --platform android
```

EAS bruger CNG med genererede native projekter, remote signering/versioner, eksplicit produktions-HTTPS-API og ingen lokal dotenv. `.easignore` udelader native workstation-bygninger, Git, miljøfiler, nøgler, lokale forsøg og data. Det lokale Android-projekt er ikke regenereret ved pakkenavnsrettelsen.

TypeScript, native-plugin-/ikon-/butikstekstkontroller og release-argument-/app-ID-beskyttelse passerer. Artefaktrapporter ligger i ignoreret `.tmp/store-release-builds/`. Kendte transitive buildværktøjsadvarsler fra npm audit er fortsat et særskilt åbent punkt; der er ikke kørt en automatisk SDK-op-/nedgradering.

Kilder: [EAS Build](https://docs.expo.dev/build/setup/), [Google Play-upload](https://docs.expo.dev/submit/android/), [iOS-upload](https://docs.expo.dev/submit/ios/), [Apple eksportkryptering](https://developer.apple.com/help/app-store-connect/manage-app-information/overview-of-export-compliance).
