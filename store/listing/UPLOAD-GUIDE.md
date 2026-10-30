# Upload Huslygs danske butiksside

Denne pakke er til Google Play. Alle billeder er PNG i RGB uden alfakanal. Billederne er ikke uploadet til Google, og siden er ikke publiceret.

## Felter i Play Console

Åbn **Øg antallet af brugere → Butikstilstedeværelse → Primær butiksside**. Vælg dansk (da-DK). Kopiér appnavn, kort beskrivelse og fuld beskrivelse fra `BUTIKSTEKSTER.md` eller de tilsvarende `.txt`-filer i `texts/google-play/`.

| Felt | Fil / mappe | Format |
| --- | --- | --- |
| Appikon | `google-play/icon.png` | 512 × 512 |
| Fremhævet grafik / feature graphic | `google-play/feature-graphic.png` | 1024 × 500 |
| Telefonscreenshots | De syv filer i `google-play/phone/` | 1080 × 1920, 9:16 |
| Screenshots til 7-tommers tablet | De syv filer i `google-play/tablet-7/` | 1920 × 1080, 16:9 |
| Screenshots til 10-tommers tablet | De syv filer i `google-play/tablet-10/` | 2560 × 1440, 16:9 |

Upload screenshots i rækkefølge efter filnavnene 01–07. Der er højst otte tilladt pr. enhedstype. Brug filerne i de tre enhedsmapper; `preview-phone-series.png` er kun en samlet forhåndsvisning og skal ikke uploades som screenshot. Originaloptagelser i `source-captures/` er kun kildegrundlag.

`alt-text.csv` indeholder en kort dansk alternativ tekst til hvert billede. Kopiér den tilsvarende tekst til billedets beskrivelsesfelt, når konsollen giver mulighed for det.

## Kontaktfelter og indstillinger

- Kategori: **Bolig og hjem**. Vælg kun relevante tags fra konsollens faktiske liste, fx dem der passer til bolig og energiforbrug.
- Website: https://huslyg.dk/
- Kontaktmail: info@huslyg.dk
- Privatlivspolitik: https://huslyg.dk/privatliv.html
- Kontosletning: https://huslyg.dk/slet-konto.html
- Pris: gratis. Annoncer: nej. Annoncerings-id: nej.
- Målgruppe: voksne 18+. Udfyld den særskilte indholdsklassificering efter faktisk indhold.
- Telefon er ikke opfundet i pakken. Hvis Google kræver et offentligt supporttelefonnummer, skal udgiverens rigtige nummer bruges.
- Der er ingen video i denne pakke; videofeltet kan stå tomt.

Datasikkerheds-CSV'en fra det særskilte arbejde findes i projektet under `store/google-play/huslyg-data-safety.csv`. Adgangskoden til Google-review findes kun i den private instruktion, der tidligere blev åbnet på computeren. Den er ikke med i zip-filen og må ikke indsættes i butiksteksterne. Den særskilte demokontos mailadresse kan ses i appens medlemsoversigt på familiebilledet.

## Hvad billederne viser

Telefonbillederne kombinerer originalt design med faktiske skærme fra Huslygs AppScreen. Tabletterne er separate optagelser ved større responsive visninger, ikke en opskaleret telefonskærm. Demobanneret er bevaret, og forbrugsdata er fiktive. Offentlige elpriser er data fra optagelsestidspunktet den 29. oktober 2026. Billederne er optaget via en isoleret React Native Web-eksport, ikke på fysiske Android-enheder; den sidste native kontrol før udgivelse er et separat trin.

Ingen rigtige kunders adresse eller forbrug indgår. Der er ingen lovning om live elmåler, garanteret besparelse eller aktive funktioner til bil/smart home/AI, som er pauseret. Appens egne widgets beskrives som kort inde i appen, ikke Android-startskærmswidgets.

## Inspiration og kontrol

Visuel inspiration er hentet fra [Tibbers butiksside](https://play.google.com/store/apps/details?id=com.tibber.android&hl=en) og [Revoluts butiksside](https://play.google.com/store/apps/details?id=com.revolut.revolut&hl=en): et enkelt budskab pr. billede, store overskrifter og tydelig visning af produktet. Huslygs illustrationer, skærme, farver og tekst er egne; ingen af virksomhedernes billeder eller logoer er brugt i pakken.

Google-formatkrav og anbefalinger er kontrolleret mod [Googles vejledning til billedmateriale](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en). Banneret har ingen badges, priser, vurderinger eller udokumenterede rangeringer. Tabletterne har ingen tilføjede marketingoverskrifter.

`asset-manifest.json` registrerer størrelser, filhashes og billedformat. `text-validation.json` registrerer tegnantal for tekstfelterne. Pakken er klar til upload og ejergennemgang; faktisk Google-import/-godkendelse er ikke verificeret.

Tekstfelter til Apple findes i `texts/app-store/`. De her billedformater er til Google Play og skal ikke bruges som erstatning for Apples specifikke iPhone-/iPad-formater.
