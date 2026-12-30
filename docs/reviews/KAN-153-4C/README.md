# KAN-153 4C

**PASS inom riktad lokal omfattning. Produktägarens visuella acceptans återstår.**

- **Kontoplan:** gemensam spärr/förklaring för manuell kategori och snabbförslag; fyrsiffrig kontovalidering återanvänds. Synlighetskontrollen förklarar väntan och oläsbar status.
- **Profil:** profiluppgifter, momsinställningar, betalningskonton och lösenord använder samma valideringsresultat för knapp och aktivering. Oförändrade uppgifter, ogiltiga värden och pågående sparande spärras.
- **Inloggning/återställning:** giltig e-post krävs även för utskick; Enter och väntespärr omfattas. Byte till återställningsformuläret utlöser inget utskick. Lösenordslängd och matchning styr båda lösenordsformulären.
- **NE:** befintliga årslåsspärrar, arkivvalidering och försöksnycklar bevaras. Knappförklaringar och väntelägen kompletteras; dubbla NE-rutor och saknad ändringsorsak spärrar.
- **Uttagskontroller:** samtliga sex kontroller återanvänder sina befintliga valideringar. Tomt blir aldrig noll. Ändrat underlag och oklart svar kräver fortsatt granskning.

**Verifierat:** 23 syntetiska browserkedjor på 1440/390/320 px, Tab/Enter, direkt submit, ogiltiga/giltiga uppgifter, väntan och spärrar. Noll browserfel/externa anrop. TypeScript, riktad lintjämförelse, fem bevarandegrupper och diffkontroll PASS. Äldre lintanmärkningar kvarstår. Ingen full regression/build/hosted verifiering. [Detaljer och bevis](verification.json). Separat 4A-rapport saknas lokalt; GO:s ytor och 4B-handoff har använts.

**Rensa formulär:** rekommenderas främst för ny manuell kategori. Profil bör i så fall återställa sparade värden. NE kan ha nytta av att kasta ett nytt utkast; befintligt Avbryt räcker tills vidare. Inloggning och korta uttagskontroller behöver ingen extra länk; befintliga Kasta utkast/Börja om behålls. Ingen ny rensning implementerad.

[Gemensam lokal förhandsvisning](http://127.0.0.1:3169/): välj modul, prova tomt/ogiltigt/giltigt, Tab/Enter och mobilbredd. Slutför väntan med **Slutför syntetiskt svar**. Prova saknat underlag, låst NE-år och oklart uttagssvar. Ordinarie komponenter; endast simulerade svar, externa anslutningar spärrade.

Tidigare arbete/migrationer/provartefakter bevarade. Inga ekonomiska regel-, server-/DB- eller publiceringsändringar. Admin-provflaggan inte aktiverad; KAN-127 pausat. **Manuella godkännandeförfrågningar: 0. Invänta separat GO.**
