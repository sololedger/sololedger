# KAN-153 5E – teknisk grund för vanlig bokföring

**PASS inom verifierad lokal omfattning.** Produktmålet/prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga årsvisa arbetsflöden för Jessika. Osäker → SoloLedger gissar inte.

- Ny migration: `20261223185830_kan153_ordinary_booking_review.sql`. Sex befintliga funktioner delar nu fem privata skrivfria beräknings-/regelfunktioner. Ny läsande RPC: `preview_ordinary_booking(jsonb)`. Inga nya tabeller, transaktionskällor eller gränssnitt.
- Bekräftelsen jämför exakt underlag/resultat under lås före nummer och bokföring. Ändringar kräver ny granskning. Ett bundet avslagskvitto spärrar sena omförsök; oklart svar ska återuppta samma försök.
- Endast `sololedger_kan153_5d_20261223_9eb8acbc`, `127.0.0.1:5432`, OID `111848`. Exakt markör verifierad före körning. DDL först rollback-validerad, därefter installerad lokalt. Samtliga ursprungliga rader i 34 publika tabeller är oförändrade; tidigare bevis bevaras.
- **47/47 ekonomiska referensfall identiska** mot 5D. **47 skrivskyddade granskningar** utan ändrade rader eller fysiska sekvenser. **24 granskningsbara underlag** jämförda även genom nya bekräftelsevägen, inklusive sent bilageavslag. Journal, moms, NE, rapportunderlag, historik och nummer stämmer.
- **Nio riktade provgrupper PASS:** 20 underlagsändringar/manipulationer, användarisolering, privata behörigheter, äldre försök, 24 avdragskombinationer, kvittovarianter och nio verkliga låsväntningsprov. Dubbla anrop/förlorade svar återger samma kvitto. Fyra verktygs syntaxkontroller PASS.
- Äldre klienter och v1-försök behåller tidigare kontrakt; protokoll 1 oförändrat. Gamla klienter har ingen ny granskningsgaranti.

[API-kontrakt, integrationsyta, körinstruktioner och exakta bevis](TECHNICAL-CONTRACT.md). Ingen UI-/helhetsregression/build eller hosted Auth/PostgREST/Storage-paritet påstås. Storage är syntetisk metadata/RLS. Metadata-publisherroller skapas inte på den delade servern.

Branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`, allt okommitterat. Ingen ändring av Staging/Production, historik, commit/push/deployment eller Jira. Admin-provflaggan inte aktiverad; KAN-127 pausat.

Ett sakgodkännande: 5E-GO. **Extra manuella sakgodkännanden: 0.** Invänta separat GO.
