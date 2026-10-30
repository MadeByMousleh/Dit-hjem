# Huslygs offentlige privatlivspolitik

Version 1.0, publiceret 28. oktober 2026 på https://huslyg.dk/privatliv.html efter ejerens udtrykkelige anmodning om at skrive politikken, publicere den og give URL'en videre til butikkerne.

Teksten er selvstændigt skrevet til Huslygs faktiske scope. Den beskriver BluePeach, konto/profil, historiske målinger, bolig/filer, familiedeling, frivillige forbindelser, lovgrundlag, modtagere, internationale leverandører, opbevaringskriterier, kontosletning, eksport, enhedstilladelser og rettigheder. Den lover ikke serverblind kryptering, udelukkende EU-lagring eller en udokumenteret fælles 30-dages slettefrist. Pauserede integrationer og tidligere testversioners mulige restdata omtales særskilt.

## Kontrolleret kildegrundlag

- Huslygs kode og `LEGAL-DATA-MAP.md`, `LEGAL-SUPPLIERS-AND-RETENTION.md`, `LEGAL-PROCESSING-BASES.md`, `ACCOUNT-PRIVACY-IMPLEMENTATION.md`, `FAMILY-MAIL-AND-ERASURE-RELEASE.md` og `PAUSED-INTEGRATION-CONTROL.md`. Historiske beskrivelser om direkte Strømligning og ukrypterede native sessioner er afstemt med de efterfølgende releases.
- Inspiration til struktur, ikke kopieret tekst eller overtagne virksomhedsoplysninger: [DanskAdresseAPI](https://danskadresseapi.dk/privatliv), [Amiigo](https://amiigo.dk/privatliv/), [Strømligning](https://stromligning.dk/privatlivspolitik).
- Rettigheder og opbevaringskriterier: [Datatilsynets rettighedsoversigt](https://www.datatilsynet.dk/borger/hvad-er-dine-rettigheder), [procedurer og svarfrister](https://www.datatilsynet.dk/regler-og-vejledning/gdpr-univers-for-smaa-virksomheder/trin-5-soerg-for-at-have-gode-procedurer) og [vejledning om de registreredes rettigheder](https://www.datatilsynet.dk/Media/C/0/Registreredes%20rettigheder.pdf).
- Officielle databehandler-/overførselsvilkår: [Vercel](https://vercel.com/legal/dpa), [Supabase](https://supabase.com/legal/customer-resources/data-processing-addendum), [Resend](https://resend.com/legal/dpa). Disse offentlige vilkår dokumenterer ikke i sig selv en fuld vurdering af hver konkret overførsel eller alle kontoens indstillinger.

## Publicering og verificering

Isoleret Vercel-overlay: `dpl_CD5rXKtCq2AtreqksJtDEzYpS8s4`, READY, fra1. Baseline: `dpl_HdPajrhY74LQFGs7e2LP8ZMMXNJ7`. Alle 403 source hashes kontrolleret. Kun den nye politik, privatlivslinks på syv sider og sitemap ændret; backend, dependencies, Auth, miljø og database bevaret. Alle fem cron-definitioner er bevaret. Begge domæner leverer den præcise HTML med HTTP 200; landing, callbacks, eksisterende APK og beskyttede API'er er genkontrolleret.

Lokal Chrome-kontrol ved 320/390/768/1440 px: ingen vandret overflow, alle 12 indholdslinks virker, tastaturets springlink virker, ingen JavaScript-afhængighed eller eksterne requests på politiksiden. Kildehashes, payload, før/efter-links og kontroller ligger i ignoreret `.tmp/huslyg-privacy-release/`.

EAS Metadata har gemt privacyPolicyUrl i dansk og engelsk lokalisering på App Store Connect-app `6828168607`, version 1.0.136. Efterfølgende readback bekræfter begge URL'er. Google Plays URL-fil findes i `store/google-play/da-DK/privacy_policy_url.txt`; registrering i selve Play Console er endnu ikke verificeret.

Et link er tilføjet `PublisherInformation`, som bruges før login og i Profil. Det er en klientændring efter de oprindelige signerede Android 138/iOS 139 og kræver en efterfølgende native build; den offentlige side og Apples URL kræver ikke geninstallation. Følg de aktuelle builds i `store/release-status.json`.

## Afgrænsning

Publiceringen er ikke en uafhængig juridisk godkendelse, en revision af alle leverandøraftaler eller dokumentation for, at alle retention-/backupkontroller er afsluttet. De åbne kontroller i leverandørregisteret skal fortsat lukkes i driften. Opbevaringskriterier erstatter ikke pligten til at fjerne oplysninger, som ikke længere er nødvendige. Data Safety, App Privacy, eksportkryptering, reviewer-adgang, butiksscreenshots og platformstest er selvstændige releasepunkter og markeres ikke udført ved at publicere politikken.
