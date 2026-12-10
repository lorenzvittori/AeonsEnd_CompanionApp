# Aeon's End – Nemesis Companion: contesto per lo sviluppo

Documento di partenza per una nuova sessione di sviluppo: cos'è l'app, come ci si lavora, dove sta ogni cosa. I dettagli tecnici
di ogni cartella sono nel suo `README.md` (mappa nella sezione 6). La storia delle fasi (A-H, porting, inglese) è nei commit e nei
tag; la versione lunga di questo file, con la descrizione dettagliata di ogni schermata, è nel tag `ts-prima-fase-F`.

Le regole che non si possono mai sbagliare, in breve, stanno in [CLAUDE.md](CLAUDE.md) (letto da solo da Claude Code in ogni chat aperta nel repo).

## 1. Cos'è

Web app personale, pensata prima di tutto per il telefono, che gestisce il **mazzo della nemesi** nel gioco da tavolo
cooperativo **Aeon's End** (soprattutto *The New Age*):
- prepara il mazzo secondo la regola "Nemesis Deck Setup";
- pesca le carte;
- tiene in ordine le carte in gioco (poteri, minion, attacchi);
- tiene il conto di token potere e vita dei minion e delle vite di Gravehold e della nemesi;
- guida la risoluzione del turno nemesi e il mazzo dei turni.

Il resto del gioco (maghi, carte dei giocatori) resta sul tavolo. L'interfaccia è in italiano e in inglese. Vite + TypeScript, nessun
framework, nessun dato personale: tutto resta nel browser (`localStorage`).

## 2. Repository, cartelle, sito

| Cosa | Dove |
|---|---|
| Repo attivo (si lavora qui) | `C:\Users\lvitt\OneDrive\Documenti\GiuHub Local Repository\AeonsEnd\AeonsEnd_App_v0.3` – GitHub `lorenzvittori/AeonsEnd_CompanionApp` (la cartella tiene il suo nome, diverso da quello del repo; non lavorare in `AeonsEnd_App_0.2.5`) |
| DataBase delle carte (fonte di cards_nemesis.json e delle immagini, solo lettura) | `...\GiuHub Local Repository\AeonsEnd\DataBase` – GitHub `lorenzvittori/AeonsEnd_CardDatabase` (la cartella tiene il suo nome; è il predefinito di `tools/import-db.py`) |
| Sito | <https://lorenzvittori.github.io/AeonsEnd_CompanionApp/> |
| Versione vecchia (v1, non toccare se non richiesto) | `...\GiuHub Local Repository\AeonsEnd_APP` – GitHub `lorenzvittori/AeonsEnd_APP` – il sito vecchio ha anche il prototipo in `new_design_0.2/` |

Il proprietario scrive in **italiano**: si risponde in italiano. Si lavora sul branch `sviluppo`; `main` è il sito pubblicato (a ogni push GitHub Actions costruisce il sito con Vite e lo pubblica) e riceve il
lavoro solo quando l'utente scrive "pubblica" (sezione 3). Il branch `ts` resta com'è, per riferimento; la v273 senza build (la vecchia `main`) è conservata nel branch e nel tag `main-v273`.

## 3. Regole di lavoro (concordate con l'utente)

- **Accesso ai file:** solo dentro le cartelle dei due repository e nei file che l'utente allega. Non si legge né si
  scrive altrove sul PC; se serve, prima si chiede.
- **Vite + TypeScript.** L'app si costruisce con Vite:
  - **`npm run dev`** per provare (http://localhost:5173/AeonsEnd_CompanionApp/, si aggiorna da solo a ogni modifica);
    `npm run build` + `npm run preview` per provare il sito costruito come sarà pubblicato (porta 4173);
  - **prima di ogni commit `npm run check`, `npm test` e `npm run build`**, tutti senza errori;
  - **niente `version.json`** e niente `?v=N`: Vite dà ai file costruiti un nome con l'hash (vedi sezione 8);
  - il codice è in `src/` (moduli ES: ogni file importa quello che usa, niente variabili globali tranne
    `window.app` per il debug), i file serviti così come sono in `public/` (sezione 9).
  - **TypeScript:** tutto `src/` e `tests/` è `.ts`, `strict`. Niente `any` (né scritto né implicito);
    dove il tipo esatto costa troppo si usa `unknown` con un controllo. `// @ts-ignore` è vietato; un
    `// @ts-expect-error` deve avere il motivo sulla stessa riga (lo controlla `npm run check`). I tipi dei dati e dello
    stato sono in `src/tipi/` (sezione 6): quando un dato cambia si cambia prima il tipo e si segue il compilatore.
  - **Intestazione di ogni file di `src/`:** prima riga `// <percorso>: cosa contiene`, poi `Dipende da:` (o
    `Non dipende da niente`) e `Usato da:` (lo controlla un test). Nei commenti niente storia delle versioni: solo il
    perché, al presente.
- **Branch di lavoro e pubblicazione.** Gli operatori lavorano e fanno push **solo sul branch `sviluppo`**. `main` è il sito
  pubblicato (a ogni push su `main` GitHub Actions costruisce e pubblica) e riceve il lavoro **solo quando l'utente scrive
  "pubblica"**, con la skill `pubblica`: tag `v0.4.N` e `git push --atomic origin sviluppo:main refs/tags/v0.4.N`, **solo
  fast-forward** (se GitHub rifiuta ci si ferma e si chiede; mai `--force`). Prima di "pubblica": `check`, `test` e `build` verdi. Il branch `ts` resta com'è, per riferimento; `main-v273` è la
  versione senza build (sezione 4b).
- **Commit e push:** dopo ogni richiesta si fa commit e push su `sviluppo`.
  - Gli autori dei commit sono `Claude` e `noreply@anthropic.com`, passati con i flag del singolo comando. Non vanno mai
    scritti nella config, e il nome dell'utente non va mai usato:
    ```
    git -c user.name=Claude -c user.email=noreply@anthropic.com commit -m "..."
    ```
  - Nei commit si aggiungono solo i file toccati, con percorsi espliciti: niente `git add -A` sui file dell'utente.
- **Dopo "pubblica":** non si fa push su `main` mentre una pubblicazione è ancora in corso; dopo il push si fa **un solo**
  controllo ritardato (attesa di qualche minuto, poi si legge `https://lorenzvittori.github.io/AeonsEnd_CompanionApp/`: l'`index.html`
  deve caricare il file `app/main-<hash>.js`, che contiene la versione `v0.4.N` appena pubblicata). L'API `api.github.com` a volte non risponde: basta il sito.
- **Verifiche:** **niente screenshot** per verificare (costano troppi token). Si verifica con JS e testo: misure con
  `getBoundingClientRect`, classi, stato.
- **Fare solo ciò che è chiesto.** Se una richiesta è ambigua si chiede: l'utente non ama le interpretazioni
  sbagliate. Se l'utente non risponde, si sceglie l'opzione più sensata e lo si dice.
  - Le correzioni brevi di una riga di solito si riferiscono all'ultima cosa toccata.
- **Pacchetti e librerie:** installabili se pesano meno di 1 GB.
- **Modifiche grandi:** prima di farle si crea un **tag git di ripristino**, così l'utente può tornare indietro.
- **Versione dell'app (v0.4.x) automatica:** è l'ultimo tag `vX.Y.Z` (tre numeri) raggiungibile da HEAD, calcolato da `vite.config.ts`
  a ogni `dev` e `build`, e mostrato in alto a destra nel menu iniziale. Non si scrive mai a mano.
  - HEAD è il tag (il sito pubblicato): `v0.4.0`. Commit dopo il tag (lavoro su `sviluppo`): `v0.4.0-dev`. Nessun tag `vX.Y.Z`
    ancora: `v0.4.0-dev`. Senza git: `v0.4.?`.
  - La x cresce di 1 **a ogni pubblicazione**, non a ogni commit: la skill `pubblica` crea il tag annotato `v0.4.N` su HEAD e lo
    spinge insieme a `main` in un solo push atomico (`git push --atomic origin sviluppo:main refs/tags/v0.4.N`). La prima
    pubblicazione, `v0.4.0`, è del 04/12/2026; l'ultima si vede con `git tag -l "v0.4.*" --sort=-v:refname`. Il vecchio tag
    `v0.3` resta ma non conta più. Passare a 0.5 lo decide l'utente (primo tag `v0.5.0`).
  - Il sito scarica la storia intera e i tag (`.github/workflows/pages.yml`, `fetch-depth: 0`, `fetch-tags: true`).
- **Chiavi del browser:** restano `aeonsend-app-0.2-...` (salvataggio, lingua, preferenze) anche dopo il cambio di nome del repo:
  se cambiassero, si perderebbero partite e preferenze. Non si cambiano.
- **Messaggi di chiusura:** in italiano, chiari. Si dice cosa non è stato verificato (per esempio l'aspetto visivo o il
  telefono vero).
- **Documentazione:** quando cambia un comportamento visibile, si aggiorna questo file (sezioni 4 e 5). La storia delle
  modifiche sta nel git log, non nei commenti del codice.

## 4. Comandi

Da lanciare dalla cartella del repo (PowerShell).

| Comando | Cosa fa |
|---|---|
| `npm install` (o `npm ci`) | la prima volta |
| `npm run dev` | prova l'app su <http://localhost:5173/AeonsEnd_CompanionApp/>, si aggiorna a ogni modifica; la pagina delle misure (scheletro) è su `.../AeonsEnd_CompanionApp/scheletri/` (anche con `npm run preview`) |
| `npm run build` | costruisce il sito in `dist/` (file con l'hash nel nome, codice in `dist/app/`) |
| `npm run preview` | serve il sito costruito, come sarà pubblicato: <http://localhost:4173/AeonsEnd_CompanionApp/> |
| `npm run check` | `tsc` su `src/` e `tests/`, `tools/check-moduli.mjs` (livelli, cicli, `any`, testi, README...), Stylelint dei colori (`npm run colori`), `tools/check-docs.mjs` (percorsi, link e diagrammi di `docs/`, `npm run docs`) |
| `npm test` | i test con Vitest (`tests/`) |
| `npm run confronta -- <tag o commit> [--solo prova,...]` | confronta la versione attuale con un tag o un commit nel browser senza finestra |
| `npm run screenshot [-- --scala 1] [-- --lingua en] [-- --solo a,b]` | screenshot dell'app a 360×720 in tutte le fasi (per Figma e Stitch) in `screenshot/360x720/` (non su GitHub), con `indice.html`; riusa `tools/confronto/dati/schermate.mjs` ([tools/screenshot/README.md](tools/screenshot/README.md)) |
| `node tools/check-moduli.mjs --conta` | quanti `any`, eccezioni ai tipi, file `.js`, usi di `G` (attesi 0) |
| `python tools/import-db.py` | rigenera `cards_nemesis.json`, `cards_supply.json`, `cards_treasure.json`, `products.json` e le immagini dal DataBase (serve openpyxl e Pillow). Legge `DB_<CodeBox>_<BoxName>.xlsx`; le immagini stanno in cartelle `<CodeBox>_<BoxName>` (es. `1.1_The_Depths`) in `Data/` e `thumbs/` per Nemesis, Supply e Treasure |

`check`, `test` e `build` devono essere verdi prima di ogni commit. Dettagli: [tools/README.md](tools/README.md),
[tools/confronto/README.md](tools/confronto/README.md), [tests/README.md](tests/README.md).

## 4b. Tornare alla v273 in emergenza

La v273 (il sito senza build, com'era prima dell'unione) è conservata nel branch `main-v273` e nel tag `main-v273` (commit `d3b65b1`). Per
rimetterla online bisogna riscrivere `main`: serve un **push forzato**, e si fa **SOLO con il sì esplicito dell'utente** (mai di propria iniziativa).
Esistono un branch e un tag con lo stesso nome: nei comandi si usa sempre il nome completo `refs/tags/main-v273`. I comandi, da lanciare dalla cartella del repo (la cartella `AeonsEnd_App_0.2-main` ha `main-v273` in uso, non `main`):

```powershell
git fetch origin
git tag -a main-prima-ripristino origin/main -m "main prima del ripristino della v273"
git push origin refs/tags/main-prima-ripristino
git push --force-with-lease=refs/heads/main:<hash di origin/main appena letto> origin refs/tags/main-v273^{}:refs/heads/main
```

Il tag `main-prima-ripristino` conserva la `main` che si sta sostituendo. Dopo il push il workflow della v273 (anche lui in
`.github/workflows/pages.yml`, Source = "GitHub Actions" invariata) ripubblica il sito senza build. Poi `git fetch origin` e
`git branch -f main origin/main`. Per tornare alla versione con la build si riporta il commit salvato nel tag
`main-prima-ripristino` con un nuovo commit (`git checkout main-prima-ripristino -- .` e commit), senza altri push forzati.

## 5. Terminologia (usata con l'utente)

| Termine | Significato |
|---|---|
| **Turno giocatori** (nel codice *VistaCoda*, `data-turno="giocatori"`, coda `#queue`) | Vista delle carte in gioco tra un turno nemesi e l'altro. |
| **Turno nemesi** (nel codice *VistaRisoluzione*, `data-turno="nemesi"` / `pesca`, carosello `#focus`) | Risoluzione delle carte in gioco, poi pesca della nuova carta. |
| **Coda** (`queue`) | Le carte nemesi in gioco, in ordine di arrivo. |
| **Vista piccola / fascia** (`.ae-compact-rail`) | Striscia in alto con tutte le carte in piccolo: `#queue-rail` nel turno giocatori, `#rail` (dentro `.ae-rail-row`) nel turno nemesi. |
| **Vista grande** | Le carte grandi: lista scorrevole nel turno giocatori, carosello nel turno nemesi. |
| **Carosello** (`#focus`, `.ae-focus-track`, `.ae-focus-slide`) | Turno nemesi: tutte le carte in fila, scroll-snap nativo, ai lati si vede un pezzo delle vicine. |
| **Carta da risolvere** | La carta indicata da `currentIndex`. |
| **Carta mostrata / in anteprima** | La carta al centro (`ui.viewedUid`). Se non è quella da risolvere compare "Torna alla carta da risolvere". |
| **Passo Pesca** (`isDrawStep()`, `DRAW_UID = -1`) | Dopo l'ultima carta risolta: dorso al centro e pulsante dorato "Pesca". |
| **Carta nuova** | Carta appena pescata: etichetta NUOVA e bagliore dorato; un attacco lampeggia di rosso. |
| **Banner Tier** (`showBanner`) | Scritta "Tier 2" / "Tier 3" alla prima carta di quel Tier pescata; la stessa animazione serve per "Partita iniziata". Il carattere Cinzel si carica all'avvio (`preloadBannerFont`); la scritta entra ferma (`is-preparing`) e parte quando il carattere è pronto (max 300 ms) e dopo due fotogrammi. L'animazione muove solo trasformazione e opacità. Un tocco sullo schermo la finisce subito (anche in Vittoria e Sconfitta: `END_SCREEN_ANIM_MS`). |
| **Fine turno / Pesca nuovo turno** (`closeTurn`, `openDrawTurn`, `turnOrder.waiting`) | "Fine turno" dei giocatori e dell'ultima carta nemesi ("Effetto risolto · Fine turno", "Metti in gioco · Fine turno nemesi") chiudono il turno ma **non pescano** la carta dopo: il turno è in attesa, lo sfondo va al centro (`data-fondo="centro"`) e si apre la finestra "Pesca nuovo turno" (`ui/componenti/pesca-turno.ts`): il dorso delle carte turno, che toccandolo si gira e pesca (`pescaCartaTurno`, un passo di undo). Sotto: "Turno del giocatore x", "Turno Nemesi" o, con le carte 1/2 e 3/4, "Chi gioca questo turno?" con i due token. Si esce toccando fuori; chiusa senza pescare, il pulsante diventa "Pesca carta turno" e la riapre. Se esce la nemesi il turno nemesi parte a schermo alla chiusura. |
| **Lampeggio rosso** (`.is-to-resolve`, `.is-attack-drawn`) | Turno nemesi: carta da risolvere (non i poteri con più di un token) e attacco appena pescato. |
| **Box mazzo / box scarti** (`.ae-header-piles`, `.ae-pile`) | In testata, a sinistra, in entrambi i turni. |
| **Banco del mazzo nemesi** (`openDeckDraw`) | Toccando il mazzo in testata si apre "Pesca carta", ancorato al bordo inferiore dello schermo e adattato al contenuto. Ogni tocco aggiunge la cima al banco, aggiorna subito il conteggio e porta in vista la nuova carta. Quando tutte le carte sono state scelte, la finestra si chiude da sola. Nell'intestazione la X è centrata e sotto "Mazzo nemesi" compare in corsivo il conteggio totale delle carte rivelate. Le carte scorrono a destra e sinistra, senza barra, con un pallino piccolo per ognuna (quello attivo è bianco); ogni carta occupa al massimo l'82% della larghezza per lasciare intravedere la successiva. Rimetti nel mazzo usa icona e testo, si adatta al loro ingombro, ha sfondo e alone scuri e si sovrappone alla carta per il 30% della propria altezza; la carta rimessa vola alla pila in testata. Gioca usa l'icona Play, Scarta l'icona cestino; i due pulsanti sotto la carta ne coprono tutta la larghezza. Una linea grigia separa i pallini dal pulsante "Pesca carta", con uguale distanza dal separatore e dal bordo inferiore. Rimetti nel mazzo rimette la carta coperta in cima; la prima rimessa sarà vista per ultima. Scarta fa volare la carta negli scarti. Chiudendo, le carte senza scelta tornano coperte in cima, rispettando l'ordine iniziale; la chiusura conferma le modifiche con un solo passo di undo. |
| **Bozza** (`ui.drafts`) | Turno giocatori: vita e costi pagati non ancora salvati. "Salva modifiche" / "Annulla modifiche". |
| **Token automatico** (`.is-auto-token`) | Turno nemesi: sul potere da risolvere un token pulsa e diventa grigio da solo, su una copia sopra la pagina (`token-volo.ts`; solo visivo: lo toglie il tocco sul pulsante). |
| **Preparazione** (fase 3 della Nuova partita; nel codice *Crea mazzo*: `crea-mazzo*.ts`, `#deck-build`, pagina di `#start`, `startMode = 'preparazione'`) | Dopo **Continua** della Configurazione. Testata del flusso 3/3, riepilogo (nemesi, Spedizione · Battaglia N o Standard, giocatori, ritratto), Regole aggiuntive (solo Spedizione), mazzo nemesi a griglia 3 × 3 (i tipi non usati al 18%), riquadri **Tesori** (solo Spedizione; Lv1-Lv4 con ×quantità, i non attivi al 18%) e **Mercato**, in basso Indietro (solo chevron) e cursore (`deckSlider`). Tutti i numeri vengono da `preparazionePartita` (`regole/nuova-partita-preparazione.ts`). **La partita nasce solo a fine cursore** (`nuovaPartitaDaConfigurazione`): entrare, uscire, Indietro o aprire la Biblioteca non creano niente né fanno partire il tempo. Il tocco su Tesori o Mercato apre la Biblioteca con ambito = Box della partita (si può restringere, non allargare; temporaneo). Salvate nelle scelte, tutte obbligatorie: `nemesisUid` (la nemesi si trova **solo per uid**: `nemesiDellaPartita()`), `mode`, `battle`, `boxPartita`, `moduli` (`SAVE_VERSION` = 3). Dettagli: [docs/16](docs/16-nuova-partita-fase-3.md). |
| **Menu iniziale** (`startMode = 'home'`) | Titolo "Game Companion", lingua in alto a sinistra, box "Partita in corso" (Riprendi, cestino con conferma: `cancellaPartitaSalvata`), Nuova partita, Collezione, Opzioni e Biblioteca. La fase 1 di Nuova partita e le schermate Collezione, Opzioni, Biblioteca e Test entrano con la stessa dissolvenza di 200 ms, con la voce selezionata in oro; la fase 1 resta interattiva mentre si sovrappone al menu e quest'ultimo si chiude al termine dell'animazione. Riprendi partita entra nel gioco con uno scorrimento laterale. Collezione apre l'editor dei prodotti posseduti; Nuova partita è disattivata se la collezione è vuota. Opzioni usa l'estetica del menu in partita e ha la sottosezione Personalizzazione; la lingua resta nel selettore in alto a sinistra. "Nuova partita" apre la **fase 1 "Gestione digitale"** (tre moduli accesi e bloccati, X torna al menu; [docs/14](docs/14-nuova-partita-fase-1.md)). Continua apre la **fase 2 "Configurazione"** (`Inizio = 'configurazione'`, `ui/schermate/configurazione*.ts`: giocatori, modalità Standard/Spedizione con pannello descrittivo e caratteristiche incluse/escluse, toggle delle carte turno 1/2 e 3/4 solo con 4 giocatori, Box della partita scelti dalla collezione, nemesi raggruppate per Box con tag di battaglia, popup casuale e avviso "Carte insufficienti"; la decide `regole/nuova-partita-vista.ts`; Indietro torna alla fase 1; **Continua apre la fase 3**; [docs/15](docs/15-nuova-partita-fase-2.md)). Non esiste più una Nuova partita fuori da queste tre fasi. |
| **Menu laterale** (`openSideMenu`) | In partita: tempo di gioco (si ferma a menu aperto) al centro della seconda riga, barra a tacche del mazzo nemesi con i Tier (un tocco sul blocco apre le carte scartate), sezioni Partita (Annulla, Statistiche) / Personalizzazione / Fine partita ("Nemesi sconfitta" da tenere premuto), Esci in fondo. In preparazione è ridotto. |
| **Biblioteca** (`openLibrary`) | Archivio delle carte a tutto schermo, sezioni **Nemesi** (Carte Base, Carte Base Potenziate, Nemesis ancora vuota), **Mercato**, **Tesori** (livelli 1-4), **Preferiti** (carte con la stella). Le carte usano sempre l'immagine completa WebP a qualità 90, anche in griglie e caroselli. Il filtro **Box** (espansioni) è unico, in testata: salvato se si apre dal menu iniziale (senza salvataggio il predefinito è la collezione, o tutte le scatole se la collezione è vuota; 0 scatole selezionate = Biblioteca vuota), temporaneo dalla preparazione (qui anche con ambito = Box della partita: il menu dei Box mostra solo quelli); il suo menu è un albero per wave (Standalone Box, espansioni indentate, Select all / Deselect all, conteggio scelte/totale). Dati: `cards_nemesis.json`, `cards_supply.json`, `cards_treasure.json`, `mechanics.json`. Dettagli: [docs/12](docs/12-biblioteca.md). |
| **Collezione** | Prodotti posseduti (wave e mini espansioni), scelti in "La mia collezione". |
| **Sfondo unico** (`--ae-battle-bg`, `BACKGROUNDS`) | Un'immagine sola su tutta l'app: maga a sinistra (turno giocatori), nemesi a destra (turno nemesi). Si sceglie nel Menu tra le anteprime (senza nomi): ogni `battle-bg*.webp` di `public/Assets/ui/decor/` è uno sfondo (elenco letto da `vite.config.ts`; un file nuovo si vede riavviando `npm run dev`). |
| **BannerInfoNemesi** | Tolto in v105, recuperabile dal tag `v104-banner-info-nemesi`. |

## 6. Mappa delle cartelle

Ogni cartella di codice ha un `README.md`: a cosa serve, il livello, cosa può importare, una riga per file, cosa sapere prima di modificarla.
`npm run check` controlla che ogni file `.ts` di `src/` sia citato nel README della sua cartella.

| Cartella | Cosa c'è |
|---|---|
| [`src/`](src/README.md) | `main.ts` (avvio, `window.app`) e `avvio.ts`; livelli e regole generali |
| [`src/tipi/`](src/tipi/README.md) | i tipi dei dati, della partita e del salvataggio (livello 0) |
| [`src/regole/`](src/regole/README.md) | le regole del gioco, funzioni pure (livello 0); anche i filtri della Biblioteca (`biblioteca*.ts`, `tesori.ts`) e la preparazione (`preparazione.ts`) |
| [`src/stato/`](src/stato/README.md) | catalogo, preferenze, partita con le azioni e l'undo, salvataggio (livello 1) |
| [`src/dati/`](src/dati/README.md) | caricamento e controllo dei JSON, collezione, rete; formato dei dati di `public/` (livello 1) |
| [`src/ui/`](src/ui/README.md) | base dell'interfaccia, coordinatore, agganci, testi e lingue; come si aggiunge una schermata, una finestra, un testo |
| [`src/ui/componenti/`](src/ui/componenti/README.md) | testata, barra dei turni, vite, carte, scarti, dialoghi, sfondi (livello 3) |
| [`src/ui/finestre/`](src/ui/finestre/README.md) | menu laterale (con tempo di gioco e barra del mazzo), Opzioni, Biblioteca (`biblioteca*.ts`, [docs/12](docs/12-biblioteca.md)), scheda carta, vita, statistiche, Modalità test e Regolazioni (livello 4) |
| [`src/ui/schermate/`](src/ui/schermate/README.md) | menu, Nuova partita in tre fasi (Gestione digitale, Configurazione, Preparazione: `gestione-digitale.ts`, `configurazione*.ts`, `crea-mazzo*.ts`), turni, mazzo dei turni; la schermata "partita" a 7 zone (livello 5) |
| [`src/stili/`](src/stili/README.md) | palette dei colori, token, ordine di tutti i CSS |
| [`tests/`](tests/README.md) | i test (Vitest) |
| [`tools/`](tools/README.md) | controllo dei moduli, ponte DataBase → app, icone, pubblicazione |
| [`tools/confronto/`](tools/confronto/README.md) | lo strumento di confronto tra due versioni |
| [`docs/`](docs/00-leggimi.md) | spiegazioni con diagrammi Mermaid, dal quadro generale al dettaglio (16 file, partenza `00-leggimi.md`; il 13 è il motore della Nuova partita in tre fasi; il 14, il 15 e il 16 sono le sue fasi 1, 2 e 3) |
| `public/` | file serviti così come sono: `Data/`, `thumbs/`, `Assets/`, JSON, `manifest.webmanifest`, `sw.js` |
| `scheletri/` | la pagina delle misure (seconda pagina di Vite, di sviluppo; [README](scheletri/README.md)) |

## 7. Livelli in breve

0 `tipi/`, `regole/`, `stili/` · 1 `stato/`, `dati/` · 2 `ui/` base · 3 `ui/componenti/` · 4 `ui/finestre/` · 5 `ui/schermate/` ·
6 `ui/navigazione.ts` · 7 `avvio.ts` · 8 `main.ts`. **Un file importa solo da livelli più bassi** (nei livelli 0-3 anche dallo stesso livello,
senza cicli; nei livelli 4-5 solo i file di supporto `<nome>-*.ts` della stessa schermata o finestra). Un livello basso che deve far
succedere qualcosa deciso più in alto chiama un **aggancio** (`ui/ridisegno.ts`) o riceve una funzione come argomento. Nessun ciclo di
import, nessun `any`, nessun file sopra 500 righe. Dettagli in [src/ui/README.md](src/ui/README.md).

## 8. Come si lavora

- **Prima di ogni fase o modifica grande:** `git status` pulito (a parte `ToDo.md`), tag `ts-prima-<fase>` e push del tag, così si può tornare indietro.
- **`ToDo.md` è dell'utente:** non si tocca e non entra nei commit. Nei commit solo i file toccati, con percorsi espliciti.
- **Per ogni passo:** `npm run check`, `npm test`, `npm run build` verdi; poi commit con gli autori della sezione 3, `git show --stat HEAD` per
  controllare che ci siano tutti i file (nuovi e spostati compresi), poi push su `sviluppo`. `main` si aggiorna solo con "pubblica" (sezione 3).
- **A fine lavoro:** `npm run confronta -- <tag della fase>`: deve dare TUTTO IDENTICO, salvo le differenze volute (un testo, un valore), che
  si dichiarano. Il confronto non prova animazioni, gesti a più dita, telefono vero, rete (elenco in `tools/confronto/README.md`).
- **Documentazione:** cambia un comportamento visibile → si aggiorna il README della cartella; un file `.ts` nuovo va citato nel README
  della sua cartella (e messo in `levelOf` di `tools/check-moduli.mjs`). Nei commenti niente storia: solo il perché, al presente.
- **Documentazione per capire (`docs/`):** chi cambia la struttura (file, flussi, zone, campi dello stato) aggiorna anche `docs/` (partenza:
  [docs/00-leggimi.md](docs/00-leggimi.md)). `tools/check-docs.mjs`, lanciato da `npm run check`, controlla che i percorsi citati esistano, che
  i link funzionino e che ogni diagramma Mermaid si disegni; che dicano il vero lo verifica chi scrive.
- **Report finale** in italiano semplice e corto: cosa è cambiato, esito dei controlli e del confronto, cosa non è stato verificato.

## 9. Bug noti (annotati, non corretti)

- **Rotella sulla fascia piccola:** sul desktop la rotella del mouse scorre la fascia delle carte piccole solo nel turno nemesi, non nel
  turno giocatori (quando le fasce erano due, solo quella del turno nemesi aveva l'ascoltatore). Il limite è tenuto apposta
  (`navigazione.ts`, ascoltatore `wheel`).
- **Misure uguali nei due turni (risolto):** la zona 6 c'è sempre (spazio riservato, vuoto e invisibile; i comandi della carta stanno sotto ogni carta
  grande), la misura della carta grande è una sola regola senza riserve e la carta ha la stessa misura e posizione nei due turni (lo prova `npm run
  confronta -- <ref> --solo misure`, a 375×812, 390×844 e 1280×800); ogni variabile di `partita-misure.css` è una misura vera e per ogni cosa c'è una
  variabile sola (`--carte-grandi-spazio`, `--carte-piccole-altezza`, `--carte-piccole-margine`). La carta da pescare / pescata è la più grande che ci
  sta, con `--carta-pescata-spazio-sopra` e `--carta-pescata-margine-lati`. Dal passo Pesca alla carta pescata messa in gioco le carte piccole non si
  toccano. Le animazioni dei token stanno su una copia sopra la pagina (`ui/componenti/token-volo.ts`).

## 10. Idee e cose aperte

- **Difese per l'`index.html` vecchio ancora in cache** (pagina della v273): `public/script.js` (ricarica la pagina) e
  `tools/pubblicazione-precedente.mjs` (tiene in `dist/app/` i file delle ultime pubblicazioni). Si possono togliere quando non servono più.
- Un solo modo di creare il DOM (tutto in `index.html` o tutto da JS), senza le difese per l'`index.html` vecchio ancora in cache.
- Doppioni da unire: i due editor della vita del minion (comandi sotto la carta e finestra), le animazioni di volo (`flyToDiscard`, `animateDrawIn`).
- Le immagini delle altre nemesi (wave diverse da The New Age e dalla 1) mancano: l'utente le fornisce come scansioni della carta nemesi, fronte e
  retro. Per ora si possono scegliere in collezione solo le wave 1, 2, 4 e 5 (`COLLECTION_WAVES`).
- Il Core Set non ha carte Upgraded: con i soli Box della wave 1, dalla battaglia 2 le carte non bastano: la Configurazione mostra l'avviso "Carte insufficienti" e non si continua (il mazzo non viene mai fatto più corto).
- `public/manifest.webmanifest` è statico (la descrizione è in italiano): renderlo per lingua vorrebbe un manifest generato. Terza lingua:
  procedura in [src/ui/README.md](src/ui/README.md).
- Il repo originale `AeonsEnd_APP` ha lo stesso problema di pubblicazione bloccata; lì non c'è ancora il workflow con i tentativi.

## 11. Punti di ripristino (tag git)

Per tornare a un tag si ripubblica quello stato con un nuovo commit, senza riscrivere la storia. Elenco (`git tag -l`):
- Unione di `ts` in `main`: `main-v273` (branch e tag: la v273 senza build, com'era `main`), `ts-prima-unione` (`ts` un attimo prima).
- Branch `ts`: `ts-prima-fase-B`, `ts-prima-fase-C`, `ts-prima-fase-D`, `ts-prima-porting-273`, `ts-prima-fase-E`, `ts-prima-fase-E2`,
  `ts-prima-fase-G`, `ts-prima-fase-H`, `ts-prima-confronto`, `ts-prima-inglese`, `ts-prima-fase-F`.
- Cartelle delle scatole `[CodeBox]_[BoxName]` (Nemesis, Supply, Treasure): `ts-prima-nomi-cartelle` (prima del cambio, `sviluppo` com'era) e
  `ts-prima-nomi-cartelle-prove` (lo stesso stato più il solo commit degli scenari di prova con Morbid Gyre della scatola 4: serve come punto di
  partenza di `npm run confronta`, perché senza quel commit quattro scenari non partono; non è un punto dove tornare).
- Prima del passaggio a Vite: `v268-prima-ts`, `v268-prima-mazzo-turni-fix`, `v266-prima-riga-equispaziata`, `v253-prima-vite`,
  `v228-old-turn`, `v226-prima-refactoring-1`, `v221-prima-storia-turni`, `v219-prima-memoria-coppie`, `v214-prima-modalita-test`,
  `v212-prima-opzioni-mazzo`, `v211-prima-ritocchi-turni`, `v210-prima-finestra-turni`, `v209-prima-del-ponte-db`.
- Più vecchi: `v190-prima-annullo-spazi`, `v188-prima-spazi-uguali`, `v167-prima-mazzo-turni`, `v162-prima-voci-semplici`,
  `v157-prima-nuova-partita-e-dorsi`, `v156-prima-menu-e-slider`, `v154-prima-mobile`, `v152-prima-layout-tablet-desktop`,
  `v147-prima-della-pulizia`, `v123-prima-sfondo-unico`, `v113-prima-test-banner`, `v104-banner-info-nemesi`, `v98-prima-del-carosello`,
  `v86-prima-dei-comandi-sotto-le-carte`, `refactoring-prima-fase-2`, `refactoring-prima-fase-3`, `refactoring-prima-fase-4`.
