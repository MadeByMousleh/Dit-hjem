# Testadgang til butiksgennemgang

29. oktober 2026. Ejeren bad udtrykkeligt om at gøre det muligt for Google at logge ind og teste. En ny isoleret produktionskonto og demohusstand er oprettet; ingen eksisterende kunde eller globale Auth-indstillinger er ændret.

## Leveret

- Et almindeligt, synligt Supabase-adgangskodelogin: Log ind → Log ind med adgangskode. Den eksisterende oprettelse og loginmail er bevaret. Ingen fast kode, klientnøgle, anmelderspecifik autentifikationsbypass eller automatisk administratoradgang.
- Adgangskoden findes kun i den private instruktion under ignoreret `.tmp/store-review-access/REVIEW-LOGIN-PRIVATE.txt`. Den gemmes ikke af appen. Brugerne i Play/App Store-konsollerne skal have oplysningerne privat; de må ikke kopieres til Git eller appkonfiguration.
- Kontoen har én særskilt husstand. Et almindeligt brugertoken kan kun læse denne husstand; der er ingen kundeadgang eller providerfuldmagt.
- 1.681 fiktive timeintervaller, 20. august til og med 28. oktober 2026, gemt gennem den faktiske EnergyVault-klients normale managed-key-/signeringsflow. Nyt oplåsningsforløb og energieksport er verificeret. Krypteringsformat og backend er ikke ændret.
- En tydelig demomarkering fra serverstyret appmetadata. Et selvvalgt Radius-prisgrundlag giver offentlige DK2-priser, uden at revieweren skal angive sin private adresse. De fiktive målinger udgiver sig ikke for en rigtig målerforbindelse.
- Redigerbare startwidgets fra kontoens metadata, som kun bruges, når der ikke allerede findes lokale widgetvalg. De ændrer ikke eksisterende brugeres valg.
- Gemte forbrugsgrafer kan vises, selv om Eloverblik ikke er forbundet. En faktisk providerstatus forfalskes ikke. Demokortet er mærket fiktivt.
- Initialiseringens nulstilling af husstandsvalg foretager ikke længere forespørgsler med en tom UUID; et afsluttet kontoskift får heller ikke et gammelt asynkront valg lagt på den nye konto.

## Verificering

TypeScript og native-konfigurationskontroller passerer. Den faktiske AppScreen er eksporteret i en isoleret lokal browserstage; den offentlige App.web.tsx/landing er bevaret. Chrome 320/390/1280px med faktiske produktionssvar verificerer:

- Forkert adgangskode afvist og korrekt adgangskode accepteret.
- Skjult adgangskode og rydning, når man går tilbage til loginmail.
- Ingen OTP-mail og ingen adgangskode i browserens lokale lager.
- Demohjem, gemte widgets og en forbrugsgraf uden en rigtig providerforbindelse.
- Dag-/månedsskift og session efter genindlæsning.
- Ingen sidefejl eller uventede fejlsvar; HTTP 400 fra det negative loginforsøg er tilsigtet.

Den lokale browser bruger en CORS-bro, som videresender faktiske API-kald og svar. Native API-kald har ikke browserens CORS-lag; den offentlige auth/config-route er ikke gjort til en browser-app. Dette er ikke en fysisk Android-/iOS-verifikation.

Den bredere eksisterende widgettest er ude af takt med de nyere pris-/gridafhængigheder: først mangler dens importfixture validPriceLimits, og ved en lokal midlertidig fixturekontrol forventer den et ældre 2×6-grid, hvor koden nu returnerer 6×18. Der er ikke ændret produktets grid eller omskrevet disse forventninger som del af loginopgaven. Den faktiske widget-/datavisning er i stedet kontrolleret i ovenstående browserforløb.

Ignoreret evidens: `.tmp/store-review-access/account-verification.json`, `data-verification.json`, `browser-verification.json` og screenshots. Private adgangsoplysninger, sessions- eller servernøgler er ikke publiceret eller lagt i butikstekster.

## Butiksfelter

Navn: **Huslyg reviewer access**. Brugernavn/adgangskode kopieres fra den private instruktion. Engelsk vejledning til feltet med yderligere adgangsinformation findes i `store/review-access-instructions.txt` (385 tegn). Google skal have den nye password-aktiverede Android-build; Android138/iOS140 indeholder ikke dette login.

Nye builds: Android `961cab3e-b2a8-4b8c-a5f9-1f44662e6822` / code139 og iOS `424def34-86bf-432f-976f-403d6f6a9115` / build141. Status og artefaktverificering opdateres i `store/release-status.json`. Upload, Google-API-rettigheder, fysisk platformstest, Data Safety/App Privacy og Apples eksportkryptering er selvstændige forhold.

Kilde: [Googles krav til genanvendelig anmeldersignering](https://support.google.com/googleplay/android-developer/answer/15748846?hl=en).

## Afsluttet i denne opfølgning

Begge native builds er FINISHED og artefaktkontrolleret. Android139 beholder uploadcertifikatet 51:60:E6:14:4D:1C:5D:DA:AF:96:D4:30:B9:8F:F6:86:FE:93:49:5D:91:85:53:7F:1D:44:41:CC:82:CC:8F:6F. Login- og demomarkører er verificeret i begge Hermes-bundles, inklusive korrekt Unicode-kodning; adgangskoden er ikke indbygget. Ejeren har udtrykkeligt bekræftet, at Android139 og Google-loginfelterne er gemt i Play Console. Den automatiske Play-API-adgang er stadig403 og bruges derfor ikke som uafhængigt uploadbevis. iOS141-submission 305e32af-fbba-4a2b-b495-26cf2e896d86 er FINISHED; Apples efterbehandling/eksportspørgsmål og private reviewfelter er separate.
