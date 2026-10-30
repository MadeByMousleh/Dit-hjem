# Huslygs Google Play-uploadkonto

29. oktober 2026. Oprettet efter ejerens udtrykkelige ønske om en ny Huslyg-servicekonto i stedet for den eksisterende Drivigo-navngivne Cloud-konto.

- Play-app: `dk.huslyg.app`.
- Play Console-udviklerkonto: `7689266083784398444`; app-ID `4975467669746502762`, fra ejerens konkrete konsol-URL.
- Google Cloud-projekt: `huslyg-play-f053e171`, projektnummer `858816643475`.
- Servicekonto: `huslyg-play-submit@huslyg-play-f053e171.iam.gserviceaccount.com`.
- IAM API og Google Play Android Developer API er aktiveret i dette projekt.
- Der er ikke tildelt Cloud Owner/Editor-/administratorroller til servicekontoen eller tilknyttet fakturering i opsætningen.
- Den nye private JSON-nøgle er oprettet, identitetskontrolleret i hukommelsen og uploadet til EAS. CLI bekræfter tildeling til `dk.huslyg.app` til submissions. Ingen ændring af FCM-opsætningen.
- Ejeren har bekræftet, at servicekontoen har fået Huslyg-appadgang i Play Console. En accepteret API-upload verificeres særskilt i `store/release-status.json`.

Efterfølgende kontrol: EAS-submission `3ade8be3-5750-4c0f-ad39-900abf8b558a` er ERRORED. Direkte tokenudveksling med den nye nøgle lykkes, men `edits.insert` til `dk.huslyg.app` og `users.list` på den konkrete udviklerkonto giver HTTP 403. Der er ikke oprettet en diagnosticeringsedit ved disse afviste kald. Ejeren har siden bekræftet manuel upload af den nye korrekte AAB. Apprettigheder skal fortsat verificeres, før upload eller appadgang markeres som gennemført.

På netop denne app er ejeren bedt kontrollere: View app information (read-only), Edit and delete draft apps, Release apps to testing tracks, Manage testing tracks and edit tester lists. Det er ikke en anmodning om global administratoradgang. [Googles definitioner](https://support.google.com/googleplay/android-developer/answer/9844686) skelner mellem disse rettigheder. [Bruger-API'et](https://developers.google.com/android-publisher/api-ref/rest/v3/users) beskriver desuden mulig forsinket propagation af rettighedsændringer; dette er ikke bevis for, at forsinkelse alene forklarer den konkrete 403.

Nøglefil og isoleret Google CLI-login ligger kun i ignoreret `.tmp/huslyg-play-access/`; både Git og `.easignore` udelader hele mappen. Kopiér ikke indholdet til chat, dokumentation, appkonfiguration eller Git. EAS anvender sine remote credentials til senere uploads; produktionsprofilen indeholder ingen lokal nøglefilsti.

Servicekontoens navn er ikke Android-uploadcertifikatet eller Play App Signing-certifikatet. Den nye EAS-keystore og Android-bundle dokumenteres i `APP-STORE-QUICKSTART.md`. Google Play App Signing-certifikatet skal kontrolleres separat, bl.a. før Android App Links for det nye pakkenavn publiceres.

## Ved fortsat uploadfejl

1. Kontrollér den aktuelle app-ID i buildet: `dk.huslyg.app`. Brug ikke den supersederede bundle til `dk.dithjem.stromblik`.
2. Kontrollér, at EAS viser ovenstående servicekonto, ikke den tidligere Cloud-konto.
3. Kontrollér per-app-adgang og testrelease-tilladelse på Huslygs egen Play-udviklerkonto. Cloud IAM-roller giver ikke automatisk Play-adgang.
4. Nye konti/API-/adgangsændringer kan være forsinkede. Læs den faktiske fejl før genforsøg; opret ikke nye nøgler eller builds som rutinemæssigt genforsøg.
5. Hvis Google kræver første manuelle upload, brug `dist/Huslyg-1.0.136-huslyg-code138.aab` i Play Console → Intern test. Det er den verificerede nye app med privatlivslink.

Kilder: [Google om servicekonti](https://docs.cloud.google.com/iam/docs/service-accounts-create), [private nøgler](https://docs.cloud.google.com/iam/docs/keys-create-delete), [EAS Google Play-upload](https://docs.expo.dev/submit/android/). Oprettelsen krævede privat Google-login; ingen adgangskode eller engangskode blev sendt i chatten.
