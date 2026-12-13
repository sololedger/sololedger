# KAN-141 E.2 - Production publicerad

**PASS för teknisk publicering. Produktägarens praktiska Production-acceptans återstår.**

Produktmålet och prioriteringarna i AGENTS.md gäller: korrekt och begriplig bokföring för Jessika år efter år. Osäker -> SoloLedger gissar inte.

## Godkännande och exakt release

Projektledaren/produktägaren godkände Staging inklusive praktiskt test 4/4 PASS, exakt produktkandidat 2294a4cc29df9ef642266e43cde1c33bb6b5a476, Staging da15db26d7df2c0d4ea8ba8b0d9a730241b211b5 och Production-push från a3f335318d930abad6913ae119b4874339701d5d. Godkänd backupkontroll (2026-12-12 kl. 17:54, accepterad schemaläggningsförsening) återanvändes enligt GO; ingen ny backupkontroll, reservkörning eller backupändring.

Lokal main flyttades med --ff-only till exakt 2294a4cc29df9ef642266e43cde1c33bb6b5a476; endast main pushades normalt utan force. Två produktcommits ingår: 96c32748acf0136a47f7201566b87919c6812397 och 2294a4cc29df9ef642266e43cde1c33bb6b5a476. Produktkod, testkod, integritetsskript och referens matchar accepterad Staging byteidentiskt. Trädet skiljer sig endast i två befintliga Production-only workflows: kan126-isolated-schema-replay.yml och npm-security-audit.yml, som bevaras i main. Ingen ny SQL-, migrations- eller miljökonfigurationsdiff. Lokala efterföljande dokumentationscommits publicerades inte.

## Verifiering

GitHub main verifierad till 2294a4cc29df9ef642266e43cde1c33bb6b5a476. Vercel dpl_CMQ8QP9FqHAWNWGeDSm3p838eXVN är READY, Git main, target och OIDC-miljö production, rätt projekt/team. Alla tre dokumenterade Production-aliasar pekar på denna deployment; övriga projektaliasar bevarade. Huvudadressen https://sololedger.vercel.app/ ger HTTP 200. Tio levererade JavaScript-filer lästes utan autentisering: publik Supabase Production-adress wbaxmuvudpnkvuliicuy.supabase.co hittad, Staging-adress saknas. Inga serverhemligheters värden eller kunduppgifter inspekterades.

Första utökade klientprovet antog att alla tre aliasar var publika och stoppade vid redirect. En avgränsad läsande diagnos visade att de två alternativa genererade adresserna omdirigerar till Vercel SSO. Detta stämmer med befintligt ssoProtection deploymentType=all_except_custom_domains. Aliasarnas deploymentkopplingar verifierades; autentiserad sidkontroll av dessa två ingår inte. Inga skyddsinställningar eller aliasar ändrades manuellt.

3/3 oförändrade publika Playwright-röktester PASS på huvudadressen. Nya utloggade kontexter; wrapper i ignorerad coverage tillåter enbart Production-origin GET/HEAD, blockerar Supabase/andra origins/WebSockets. Ingen inloggning, formulärsändning, credentialfil, trace eller video.

Ordinarie produktintegritet PASS utan kandidat, 352 skyddade filer och bevarade migrationslås. Kandidatregistret {}. Referens 96c32748acf0136a47f7201566b87919c6812397 bevarad. Tidigare accepterad regression, TypeScript och build återanvändes; ingen full omkörning när underlaget är identiskt. Vercels Production-build blev READY. B.8:s RPC-begränsning kvarstår: isolerade lokala prov styrker kontrollerna, inte full hosted Auth/HTTP-paritet.

Staging är oförändrad: da15db26d7df2c0d4ea8ba8b0d9a730241b211b5, READY dpl_9y5Tz6ncJa463sntbLWPCxuT4kBe, samma fasta alias. Inga Staging-skrivningar eller städning av acceptanskontot utfördes. Inga kunddata-, SQL-, migrations-, årslås-, Jira-, Kontrollcenter- eller backupändringar och ingen branchborttagning. Extra manuella godkännanden: 0.

## Praktisk acceptans utan dataändring

Produktägaren öppnar https://sololedger.vercel.app/ och loggar själv in. Kontrollera att Bokföring och Fakturor laddar normalt. Välj ÅR 2026 och Mer > NE-bilaga; kontrollera rätt år och att datumspärren anger att år 2026 inte är avslutat. Läs endast: klicka inte Bokför, Registrera betalning, Spara eller Lås räkenskapsår. Inga uppgifter behöver matas in eller skickas till Codex. Meddela PASS eller exakt feltext utan kunduppgifter.
