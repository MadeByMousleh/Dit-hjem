# Huslyg – den nye Tiimo-inspirerede serie

Dette er den nye billedserie efter ejerens reference og den fysiske gennemgang af Huslyg1.0.142/code143. Den tidligere pakke ligger separat under `store/listing/`. Billederne i denne mappe er opdateret med en frisk eksport af den nye app og den isolerede demokonto.

## Filer til Google Play

| Felt | Fil / mappe | Format |
| --- | --- | --- |
| Ikon | `google-play/icon.png` | 512 × 512 |
| App Store-ikon | `app-store/icon.png` | 1024 × 1024 |
| Banner | `google-play/feature-graphic.png` | 1024 × 500 |
| Telefon | Seks filer i `google-play/phone/` | 1080 × 1920 |
| 7-tommers tablet | Seks filer i `google-play/tablet-7/` | 1920 × 1080 |
| 10-tommers tablet | Seks filer i `google-play/tablet-10/` | 2560 × 1440 |

Upload telefonserien i rækkefølge 01–06. Alle uploadbilleder er RGB PNG uden alfakanal. `preview-phone-series.png` er kun til samlet gennemsyn. Alternativ tekst findes i `alt-text.csv`. Navn, kort og lang beskrivelse samt kontaktoplysninger findes i `BUTIKSTEKSTER.md` og `texts/`.

Appikonet består efter ejerens seneste ønske af to adskilte, blødt afrundede flader: et dæmpet lilla tag (`#746080`) og en mørk blommefarvet huskrop (`#453650`) med en udskåret buet døråbning. Baggrunden er lys lavendel (`#E8DFF4`). Der er ingen sammenhængende konturstreg, tekst eller ekstra dekoration. `icon-preview.png` viser små og store størrelser. App-/iOS-ikoner, Android adaptive/legacy-ikoner og native startmærke er genereret fra de redigerbare SVG-kilder med `scripts/build-huslyg-icons.mjs`. Den nyeste test-APK hedder `dist/Huslyg-1.0.142-soft-icon.apk`; faktisk installationsstatus findes i `icon-verification.json`. Ikonets launcher-udseende er ikke fysisk fotograferet, og ikonet er ikke uploadet til butikkerne.

## Den visuelle retning

Ejerens Tiimo-reference bruges til den overordnede retning: bløde lilla/pasteltoner, store serifoverskrifter, forskellige beskæringer, en markant realistisk telefon og kort, der fremhæves foran skærmen. Tekst, komposition, originale CSS-telefonrammer og ikoner tilhører Huslyg-projektet. Ingen Tiimo-screenshots, logoer, ratings eller citater er kopieret.

Telefonen har en metallisk kant, mørk indre ramme, afrundet glas, sideknapper, refleks og Dynamic Island-lignende kameraområde. Der bruges ikke Apple-logo eller påstand om, at optagelserne stammer fra fysisk iPhone-hardware. Tabletterne har deres egen brede metal-/glasramme.

Skærmindholdet bygger på nye Huslyg1.0.142-optagelser fra den aktuelle AppScreen-kode. Telefonernes OS-statuslinje og hardware er iscenesat; demobanneret er beskåret i telefonmockuppen, og illustration med eksempeldata oplyses uden for skærmen. Appens navigation er placeret ved bunden af den højere illustrerede skærm. De forstørrede kort uden for telefonen er grafiske fremhævninger af eksisterende funktioner, ikke en påstand om nye appkontroller eller system-widgets. Demoforsiden viser pris- og forbrugsgraf; kun den midlertidige browsers lokale kortvalg er tilpasset. Der indgår ikke nogen rigtig kundes private adresse eller forbrug. Ingen loginadgangskode eller nøgler medfølger.

## Billedregler og bevisgrænse

[Google tillader stiliseret præsentation](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en), men billeder skal fortsat afspejle appens faktiske udseende, funktioner og oplevelse. Serien beholder derfor det faktiske Huslyg-interface frem for at opfinde en anden app. iPhone-lignende hardware er ejerens udtrykkelige designønske; Googles anbefaling om at undgå hardwarebilleder er en anbefaling, ikke et verificeret godkendelsesstempel på denne serie. Til tablet-promotion anbefaler Google rene appbilleder; de oprindelige rene tabletoptagelser findes fortsat i `store/listing/google-play/tablet-7/` og `tablet-10/`, hvis de ønskes til de felter.

Dette er stadig Google Play-størrelser. Et realistisk iPhone-udtryk gør ikke 1080 × 1920 til et godkendt iPhone-skærmformat i App Store Connect. Apple-eksport kræver de relevante aktuelle iPhone-/iPad-formater særskilt.

Ingen billeder eller metadata er uploadet eller publiceret. `asset-manifest.json` og `package-validation.json` angiver lokal kontrol. Butikkens egen vurdering er ikke udført.

## Kilder og genopbygning

Reference: ejerens vedhæftede Tiimo-billede. Font: Fraunces fra projektets allerede installerede Expo-fontpakke samt DM Sans fra projektets selvhostede filer. Interface: den isolerede faktiske AppScreen med syntetisk reviewhusstand, som beskrevet i den første pakkes kildegrundlag.

Kør `node scripts/render-store-listing-v2.mjs` fra projektroden med lokal Playwright/Chrome installeret; `PLAYWRIGHT_MODULE` kan angive en anden Playwright-installation. Layout og rammer renderes direkte fra HTML/CSS. Der er ikke brugt et genereret bitmap som ramme eller kopieret en anden apps designfil. Den afbrudte billedgenerering fra den tidligere retning indgår ikke i denne serie.
