# Huslyg: Google Play Data Safety CSV

29. oktober 2026. Forberedt til `dk.huslyg.app`, Android 1.0.136/code139, på basis af ejerens aktuelle eksport med 782 svarrækker. Klar til import; ikke importeret, indsendt eller godkendt i Play Console. Dette ændrer ingen appkode, backend, tilladelser eller indsamling.

Importfil: `store/google-play/huslyg-data-safety.csv`. Importen erstatter formularens tidligere svar. Vælg **Datasikkerhed → Importér CSV**, vælg filen, gennemgå forhåndsvisningen og gem. Lokal strukturel kontrol kan ikke erstatte Googles importvalidering.

## Svar og kildegrundlag

| Datatype | Påkrævet | Delt i formularen | Faktisk behandling og kilde |
| --- | --- | --- | --- |
| Navn | Ja | Nej | For-/efternavn kræves i almindelig onboarding og gemmes i Auth-profilen: `AccountSetup.tsx`, `onboarding-profile.ts`. Konto og appfunktion. |
| Mailadresse | Ja | Nej | Konto, loginmail, sikkerhedsbekræftelse og brugerinitierede familieinvitationer: `useHouseholdSession.ts`, `family.ts`, `family-server.mjs`. Appfunktion, kontoadministration og sikkerhed. |
| Bruger-id'er | Ja | Nej | Supabase konto-/husstands-id, medlemsadgang, session og valgte leverandørers kunde-/måler-id: `useHouseholdSession.ts`, `energy-vault.ts`, `heating-connection-server.mjs`. Appfunktion, konto og sikkerhed. |
| Adresse | Ja | Ja | Valgt præcis boligadresse og adresse-id gemmes i profil og benyttes ved registeropslag: `onboarding-profile.ts`, `address-search.mjs`, `bbr-property-server.mjs`. Appfunktion, konto og adressebaseret tilpasning. |
| Andre personlige oplysninger | Nej | Nej | Tilvalgt energi-/varmehistorik, målerforhold og boligoplysninger knyttet til husstand. `energy-vault.ts`, `private-heating.ts`, `heating-connection-server.mjs`, `HomePropertyPage.tsx`. Appfunktion og eget personligt overblik. Ingen produktanalyse eller AI-træning erklæret på disse data. |
| Andre finansielle oplysninger | Nej | Nej | Egne elaftalers priser, tillæg og abonnement: `useElectricityAgreements.ts`, `VaultData.agreements`. Appfunktion og eget prisoverblik. Ingen kort-, bank-, kredit- eller betalingstjeneste; lokalt budget alene udløser ikke indsamling. |
| Præcis lokation | Ja | Ja | Den valgte boligs koordinater gemmes og bruges til bolig-/billedopslag: `onboarding-profile.ts`, `HomePropertyPage.tsx`, `HomePhotoGallery.tsx`, `home-photos-server.mjs`. Boligposition, ikke GPS-sporing. Appfunktion og adressebaseret tilpasning. |
| Billeder | Nej | Nej | Brugeren kan uploade JPG/PNG-plantegninger. `HomeFloorPlans.tsx`, `property-documents.ts`. Kun appfunktion. Ingen generel upload af fotoarkivet eller video. |
| Filer og dokumenter | Nej | Nej | Brugeren kan uploade PDF-plantegninger og få dem lagret i hjemmet: samme dokumentflow. Kun appfunktion. |
| Søgehistorik i app | Ja | Ja | Adresseforslag sender indtastet søgetekst til backend og Adressevælger. `addresses.ts`, `address-search.mjs`. Første normale opsætning kræver adressevalg. Ikke en særskilt synlig historik, men søgninger forlader enheden, og request-URL/log-/cacheforløbet er ikke dokumenteret som rent midlertidigt. Kun appfunktion. |
| Diagnostik | Ja | Nej | Tekniske request-/fejloplysninger, HTTP-status og svartid, herunder sanitiserede varmefejl og hostingens drift: `heating-connection-server.mjs`, privacy-policyens support-/teknikafsnit. Ingen fravalgsknap for nødvendig drift. Appfunktion, fejlfinding/analyse og sikkerhed. Ikke en påstand om indbygget nedbruds-SDK. |
| Enheds-id eller andre id'er | Ja | Nej | IP-/browser-/klientoplysninger ved hosting/Auth og sikkerhed. Ikke annonce-id eller aktiveret Firebase-installationssporing. Appfunktion og sikkerhed; IP behandles ikke som omtrentlig lokation uden belæg for geografisk udledning. |

Påkrævet beskriver den almindelige brugeroplevelse; en administrativt oprettet reviewkonto omgår ikke deklarationen af de almindelige onboardingkrav. Andre personlige oplysninger her omfatter de valgfrie energi-/boligfunktioner; navn, adresse, mail og id'er er deklareret separat.

Alle valgte kategorier er deklareret som indsamlet og **ikke rent midlertidigt behandlet**. Profil, arkiv og uploads gemmes; for søgninger og driftsoplysninger er en ubetinget påstand om udelukkende hukommelsesbaseret behandling ikke dokumenteret.

## Deling og undtagelser

Adresse, præcis boligposition og adresseforespørgsler er markeret delt til appfunktion, fordi relevante forespørgsler sendes til eksterne register-/billedkilder. Vi antager ikke, at hver ekstern registerleverandør er vores databehandler, eller at enhver automatisk følgeforespørgsel er omfattet af undtagelsen for brugerinitieret deling.

Netselskabsopslaget alene sender ikke selve punktet til Green Power Denmark: `grid-lookup.mjs` matcher punktet mod downloadede grænser på backend og sender netselskabets CVR til leverandørlisten. Positionsdeling ovenfor bygger på de aktive bolig-/billedopslag, ikke dette punktmatch.

Supabase, Vercel og Resend behandler relevante data på vores vegne. Sådanne overførsler omfattes af Googles databehandlerundtagelse for *sharing*, men tæller fortsat som *collection*. Familiedeling har en synlig forklaring og aktiv invitation/accept i `FamilyPage.tsx`; brugerens valgte dokumenteksport og tydeligt valgte leverandørforbindelser behandles efter undtagelsen for specifikke brugerinitierede handlinger. Ingen reklame-/marketingdeling er angivet. Et nej i delingskolonnen er derfor ikke en påstand om, at ingen andre modtager oplysningerne.

## Fælles sikkerheds- og kontosvar

- Indsamler data: ja. Krypteret under overførsel: ja. Den kontrollerede store-build bruger HTTPS, og Android-konfigurationen forbyder cleartext i release. Managed-key-kryptering af energilageret er ikke anvendt som undtagelse fra indsamling, fordi den autoriserede backend kan håndtere nøgler.
- Kontooprettelse: brugernavn og anden godkendelse. Almindelig oprettelse bruger mailkode/loginlink. Det nye adgangskodefelt logger ind på en eksisterende konto; der er ikke en offentlig adgangskodebaseret oprettelsesfunktion eller et OAuth-oprettelsesflow.
- Konto- og delvis datasletning: ja; begge URL-felter bruger `https://huslyg.dk/slet-konto.html`. Sidens afsnit om bestemte oplysninger og privatlivspolitikken beskriver også anmodning uden kontosletning. Der erklæres ikke automatisk sletning inden 90 dage.
- Uafhængig MASA-gennemgang: nej. Familiepolitik/UPI-badge: ikke tilvalgt. Den aktuelle målgruppe er voksne.
- Ingen reklame-/marketingformål er valgt. Analyseformål er kun valgt for teknisk diagnostik, hvor fejlfinding falder under Googles definition af analytics; det betyder ikke, at en brugeradfærds-/reklame-SDK er aktiveret.

## Fravalgte kategorier og versionsgrænse

Ingen dokumenteret indsamling af telefonnummer, helbred, fitness, politiske/religiøse eller andre følsomme profilfelter, kontaktbog, systemkalender, lyd/video, webhistorik, installerede apps, betalingskort eller kreditværdighed i det aktuelle scope. Appen læser ikke brugerens mailindbakke eller SMS; at sende login-/invitationsmail er ikke i sig selv indsamling af mailindhold.

Der findes ingen aktiv klienttelemetri for sidevisninger/taps, annonce-/analyse-SDK eller crash-uploader i de gennemgåede aktive klientflows. Firebase messaging-auto-init, analytics og ad-id-indsamling er slået fra i manifestet; notifikationer planlægges lokalt uden push-tokenregistrering. Teknisk diagnostik og IP-behandling er deklareret særskilt ovenfor. Et lokalt tilfældigt notifikations-id er ikke automatisk et indsamlet enheds-id.

Bil, opladning og smart home er pauseret via `pausedHomeFeatures.ts`; deres integrationskode er ikke bevis for aktiv indsamling i denne build. Den aktive `HomePropertyPage.tsx` har bolig, registerbilleder og plantegninger, men monterer ikke den pauserede 3D-/AI-/kameraguide. Der er ikke fundet selvstændigt fritekstindhold ud over de specifikt deklarerede profiler, aftaler og dokumenter, der kræver kategorien andet brugergenereret indhold.

Google kræver en samlet deklaration for alle versioner, der aktuelt distribueres under samme pakke. Arbejdsgrundlaget er den nye Play-app `dk.huslyg.app` og de ejerbekræftede nye bundles 138/139. Ældre `dk.dithjem.stromblik`-APK'er er en anden Android-pakke. Fremtidig genaktivering af pauserede integrationer kræver en ny gennemgang.

## Kontrol og importstatus

Output bevarer skabelonens fem kolonner, alle 782 rækker, maskin-id'er, rækkefølge og danske labels. Kun Response value ændres. UTF-8, CSV-quote-/linjeskifts-rundtur, entydige spørgsmål/svar, manglende kategori-id'er, modsatrettede single-choice-svar og betinget fuldstændighed for de 12 valgte datatyper kontrolleres lokalt. SHA256 og kategorier findes i `store/google-play/huslyg-data-safety-validation.json`.

Der er ikke påstået godkendt Play-import, indsendelse eller publicering. `releaseChecks.googleDataSafetyReviewed` forbliver falsk, indtil konsolforløbet er afsluttet. Automatisk Publisher-adgang var senest 403; denne levering bruger ejerens CSV-import.

Officielle kilder, kontrolleret 29. oktober 2026: [Googles data-, delings-, formåls- og CSV-definitioner](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en), [kontosletning](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en), [Data Safety API](https://developers.google.com/android-publisher/api-ref/rest/v3/applications/dataSafety). Offentlig politik: https://huslyg.dk/privatliv.html.
