# KAN-159/160 – Staging publicerat, tekniskt PASS

Exakt Staging-GO genomfört med SQL först och stängd app enligt produktägarens
bekräftelse. Ingen ny implementation eller full systemregression.

- Klient: `ffa1a90d3aab006161c3c4ea459e38b18a4ccb6a` på Git `staging`.
- Migration: `20270101130000_kan159_vat_closing_rounding.sql`.
  SHA-256 `99f359c299d1c9dc488d9670c44af1c55c43dbf9f77ff704d8703d5408eba1c6`.
- Supabase Staging: `fzxqiqenqjzhlyxxpvhg`. Ledger 101 → 102;
  äldre historik, tabellskydd, constraints och index bevarade. Fyra exakta
  funktionskroppar/registrerad SQL och privata EXECUTE-gränser verifierade.
- Officiell Supabase CLI 2.120.0: dry-run exakt en migration, inga seeds/roller.
  CLI-källans transaktionsgräns verifierad före körningen. Den tidigare
  accepterade Staging-markören 20261205074651 bevarades; ingen history repair.
- Vercel Git Preview READY: `dpl_2z2KebUWLTh7jinBUqeGS8gtsMEK`,
  projekt `prj_chkSdedE06ppK2PlsqdtOhZfAKpT`, team `sololedger1`.
  Exakt SHA, levererad JavaScript, Preview och Staging-Supabase verifierade.
- [Staging](https://sololedger-git-staging-sololedger1.vercel.app/).
  Alias korrigerat från `dpl_E8qrEas58awwopgiSTmEX1RDRTou` till kandidaten;
  alla övriga alias oförändrade. Production ligger kvar på
  `dpl_5cC31BiAiYqftzgCYh6hZJmU6z3C` / main `c48150afc989c5bd53736053b161f09f88c8870b`.

## Avgränsad verifiering

Tre syntetiska Staging-fall PASS, alla ROLLBACK:

1. Moms 25 − 4,90: avslut/avräkning 21, avrundning 0,90, NE R11 79,50,
   replay utan dubblett och konto 2650 noll efter avräkning.
2. Parvis nollaktivitet: avslutad period utan ny verifikation, replay och
   ägarisolering PASS.
3. Kontantbetalt EU-inköp 128,14, årsmoms och ingen avdragsrätt: moms 32,04,
   avslut 32, NE R11 −160,14, bank −128,14, kundfordran 0 och korrekt
   dashboard/uttagsunderlag. Replay utan dubblett.

Efterprovet gav noll kvarvarande auth-, profil-, transaktions- och journalrader
för de tre isolerade testidentiteterna. Inga verkliga kunduppgifter ändrades.
Samtliga giltiga lokala ekonomiska PASS för de sex fynden återanvändes.

Tre befintliga skrivfria publika Playwright-prov PASS: inloggningsvy,
växling registrering/återställning och frågelänk genom omladdning. Faktisk
levererad HTML/JS/CSS hämtades via officiell Vercel CLI med GET-proxy för
Preview-skyddet; externa och skrivande anrop blockerades. Detta är inte ett
nytt autentiserat Auth-/sessionslivscykelprov. Första försöket startade inte
på grund av modulformat i den isolerade harnessen; en coverage-lokal
ESM-rättning gav 3 PASS. Ingen produktändring behövdes.

[Samlat kvitto](staging-final.json) och [maskinella bevis](staging-evidence/).
Körharness och CLI-loggar finns bevarade i ignorerade
`coverage/kan159-staging/`; starta inte om installationen.

## Nästa steg: visuell acceptans

Öppna Staging-adressen i en ny privat session. Kontrollera momsrapportens
belopp/hela kronor och granskningsdialog på dator och mobil. Använd befintligt
Staging-underlag; genomför ingen verklig bokning. De syntetiska provperioderna
är återställda genom ROLLBACK och syns därför inte i appen. Rapportera
acceptans eller konkret avvikelse i **samma chatt**.

Accepterade begränsningar om äldre öresavslut och NE-granskning av konto 3740
kvarstår inför slutlig bokslutsverifiering. Publiceringsskyddet bygger fortsatt
på ensam användare och stängda gamla flikar; äldre sessioner är inte generellt
serverblockerade. Ny privat session används vid återöppning.

Produktmålet och arbetsprinciperna i AGENTS.md gäller. Production, kunduppgifter
och Kontrollcenter är orörda. Production-publicering kräver separat exakt GO.
