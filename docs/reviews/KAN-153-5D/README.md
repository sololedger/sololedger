# KAN-153 5D – lokal provmiljö

**PASS inom lokal syntetisk omfattning.** Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga årsvisa arbetsflöden för Jessika. Osäker → SoloLedger gissar inte.

- Databas: `sololedger_kan153_5d_20261223_9eb8acbc`, PostgreSQL 17, `127.0.0.1:5432`, OID `111848`, session_user `postgres`.
- Markör: `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`.
- Schemakällan 3F.1, OID `110054`, är verifierat oförändrad efter samtliga prov. Inga rader kopierades. Tidigare databaser och provartefakter bevaras.
- Hosted bokningskärna, KAN-128:s bilagehistorik/trigger, KAN-145:s behörighetsskydd och etapp 3:s kvittokontrakt fungerar tillsammans inom provad omfattning. 25 hosted-definitioner/ACL matchar; inga ekonomiska regler ändrade.
- **47 ekonomiska referensfall PASS**, med exakta journaler, moms/avdrag, NE, rapporter, dashboard, avslag och bilagehistorik. Identisk omkörning **47/47**. Bokningarna rullas tillbaka; inputkohorten bevaras.
- **Åtta integrationsgrupper PASS:** äldre försök, förlorat svar, replay, användarisolering, kvittovarianter, privata behörigheter, skyddad historik och verklig konkurrens med en enda bokning. Raderingslivscykeln provas enbart rollback-bundet.
- Storage är syntetisk metadata/RLS utan HTTP-tjänst eller filbytes. Metadata-publisherroller skapas inte på den delade servern. Hosted-/HTTP-/crash-paritet påstås inte.

Identitet, bevis, körinstruktioner och begränsningar finns i `coverage/kan153-5D/9eb8acbc-97ac-4832-bf56-fbae9ad00e6d/`: `identity.json`, `completion.json`, `final-preservation.json` och `TECHNICAL-NOTES.md`.

Fyra nya testverktyg, en metadatafixture och denna rapport; produktkod och äldre migrationer orörda. Branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`, allt okommitterat.

Provunderlaget är klart för separat implementations-GO. Admin-provflaggan inte aktiverad; KAN-127 pausat. Ett sakgodkännande: 5D-GO. **Extra manuella godkännanden: 0.** Ingen Staging/Production-, commit-, deployment- eller Jira-ändring.
