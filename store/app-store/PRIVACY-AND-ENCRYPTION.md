# Apple questionnaire input — 1.0.147 / build 142

Prepared 30 October 2026. Technical input for the owner's App Store Connect declarations; not a published privacy label or an export-classification determination.

## App Privacy

Open App Store Connect → Huslyg → App Privacy. Use the current [published policy](https://huslyg.dk/privatliv.html) and actual app/provider behavior, including service partners. Do not answer “no data collected”: accounts and home profiles are stored remotely.

The following is a conservative declaration worksheet. Apple's categories differ from Google Play; the existing Google CSV cannot be imported as an Apple form.

| Apple data category | Relevant active behavior | Linkage / purpose to assess |
| --- | --- | --- |
| Contact Info: Name, Email Address, Physical Address | Account, mandatory onboarding name/address, household invitations | Linked to account; app functionality/account management |
| Identifiers: User ID | Supabase account/household membership and supported meter/customer identities | Linked; app functionality/security |
| Location: Precise Location | Chosen home's stored coordinates and address/property lookups; this is not GPS tracking | Linked; address-specific functionality |
| User Content: Photos or Videos; Other User Content | Optional image/PDF floor plans stored for the household | Linked; requested document/home functionality |
| Other Data Types | Optional historical electricity/heat readings and home/property information | Linked to household; app functionality |
| Financial Info: Other Financial Info — assess against Apple's exact definition | Optional stored electricity agreement prices/subscription terms | No payment cards, bank accounts, credit scores or in-app payments; determine whether these contract fields fit Apple's financial category |
| Diagnostics: Other Diagnostic Data — assess actual retained service logs | Operational request/error data at hosting/Auth/backend services | App functionality/security; do not claim a crash SDK is present without evidence |
| Identifiers: Device ID — assess actual SDK traffic | Native auto messaging/analytics and IDFV collection are disabled; notifications are local | No push-registration call was found in the previous source audit. Confirm on iOS rather than declaring SDK behavior solely from Android checks |

No advertising, cross-company tracking or advertising-data sale is implemented in the audited app. Service-provider processing and Apple's tracking definition are separate questions. Account-linked encryption is not automatically anonymous: managed household keys can be retrieved through the authenticated service. Review provider logs and optional data before publishing the final answers.

Source pointers: `src/screens/AccountSetup.tsx`, `src/hooks/useHouseholdSession.ts`, `src/services/energy-vault.ts`, `src/services/native-auth-storage.ts`, `src/components/HomeFloorPlans.tsx`, `plugins/with-huslyg-native.cjs`, and `docs/GOOGLE-PLAY-DATA-SAFETY.md`. Paused integrations are not evidence that those features actively collect data in this release.

## Export compliance

Open App Store Connect → Huslyg → TestFlight → build 142 → Manage Compliance.

Accurate technical description for Apple's questions or a support request:

> Huslyg is a Danish home and energy utility. It uses HTTPS for service connections. It also bundles open-source JavaScript cryptographic libraries to protect household energy records and locally cached authentication sessions using XChaCha20-Poly1305 with 256-bit keys. It uses Ed25519 signatures, HKDF-SHA-256 key derivation and SHA-256 hashing. Native secret storage uses Expo SecureStore / iOS Keychain. The app is not a VPN, general-purpose encryption tool or encrypted messaging service. Its primary purpose is displaying home information, prices and historical energy consumption.

Client implementations: `src/services/vault-crypto.mjs`, `src/services/vault-signing.mjs`, `src/services/native-auth-storage.ts`; packages `@noble/ciphers`, `@noble/curves`, `@noble/hashes`, `expo-secure-store`. Server-side managed-key wrapping is distinct from code inside the IPA; do not describe a backend-only algorithm as an embedded implementation.

The encryption is not limited to Apple's OS-provided crypto or HTTPS. An exemption, distribution restriction, reporting obligation or required document must follow the actual Apple questionnaire and applicable classification; none was asserted by this preparation. The Info.plist exemption remains unset deliberately. Any previous build marked exempt is not evidence that this build has been classified.

References: [Apple App Privacy definitions](https://developer.apple.com/app-store/app-privacy-details/), [overview of export compliance](https://developer.apple.com/help/app-store-connect/manage-app-information/overview-of-export-compliance/), [determine and upload encryption documents](https://developer.apple.com/help/app-store-connect/manage-app-information/determine-and-upload-app-encryption-documentation/).
