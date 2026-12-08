# src/ui/finestre/

Ciò che si apre sopra una schermata (con `openModal` della pila di `componenti/dialoghi.ts`: Esc, Indietro e l'inerte valgono da soli).
Livello 4: importa da livelli 0-3; niente import tra finestre (se serve, un aggancio di `ui/ridisegno.ts`); la apre chi la usa.
Ogni finestra con stile ha il suo `.css` accanto.

## File
- `menu-laterale.ts` + `.css`: il menu della partita (pannello all'80%; il blocco del mazzo Nemesi apre gli scarti; entra da destra, esce in `SIDE_MENU_OUT_MS` 0,22s, si chiude
  anche trascinandolo a destra: `swipeToClose`; il pulsante Menu diventa X: `menuCloseToggle`).
- `opzioni.ts` + `.css`: Opzioni del menu iniziale (stile del menu in partita, Personalizzazione), schermata La mia collezione e finestra "nemesi non più in collezione" (`openMissingNemesis`).
- `biblioteca.ts` + `.css` + `biblioteca-icone.ts` (icone), `biblioteca-carte.ts` (carte e pannelli), `biblioteca-zoom.ts` (zoom),
  `biblioteca-filtri.ts` (box, menu e chip dei filtri), `biblioteca-box.ts` (albero del menu Box), `biblioteca-stella.ts` (stella dei preferiti), `biblioteca-preferiti.ts`
  (preferiti in `localStorage`, un solo posto), `biblioteca-dati.ts` (carte, meccaniche, categoria): la Biblioteca a tutto schermo
  (`openLibrary`, dal menu iniziale). Testata "BIBLIOTECA · sezione ⌄" (tendina Nemesi/Mercato/Tesori/Preferiti). A destra, prima della X, il filtro **Box** (espansioni)
  è globale: una sola selezione per tutte le sezioni e sottoschede, con il contatore sull'icona (nascosto a zero); l'elenco
  sono tutte le espansioni dei dati (`espansioniBiblioteca`), mostrate come **albero per wave** (`biblioteca-box.ts`, regole in
  `regole/biblioteca-box.ts`): ogni wave è un gruppo che si apre e si chiude (tutte aperte all'inizio, lo stato resta finché la Biblioteca è
  aperta) con "Standalone Box", le espansioni indentate con i rami, "Select all / Deselect all" e il conteggio scelte/totale; scelte
  indipendenti, valgono solo con Applica, "n selected" in testata. Salvato in localStorage dal menu principale (`boxGlobaliSalvati`
  scarta gli identificativi non più validi; senza scelta salvata `boxInizialiBiblioteca` parte dalla collezione, oppure da tutte le
  scatole se la collezione è vuota; applicando 0 scatole la Biblioteca resta vuota); aperto dal setup della partita, la scelta vale solo per quell'apertura.
  Mercato: una riga di filtri (lente con campo di ricerca sovrapposto per nome, ID o effetto; box Meccaniche, Costo con menu
  a selezione multipla, Azzera/Applica, in sovrapposizione; stella = solo preferite), chip dei filtri attivi con la X; caroselli per
  costo (carta al 47%) o griglia (un costo solo); tutte le carte nella Biblioteca usano l'immagine completa WebP a qualità 90, anche
  nelle griglie e nei caroselli; sotto ogni carta il box e le meccaniche come tag (`ui/colori-meccaniche.ts`), la stella nell'angolo
  in alto a sinistra; zoom a tutto schermo; barra inferiore con le icone SVG della specifica. Preferiti: griglia
  delle carte con la stella (Mercato e Tesori), filtrabile per sezione, set, meccaniche, costo e ricerca. Tesori: filtri di
  ricerca, espansione e preferite; barra superiore delle categorie del livello (Gemme e Incantesimi al Livello 1, Gemme,
  Reliquie e Incantesimi al 4, nessuna al 2 e al 3; logica in `regole/tesori.ts`); carte in griglia a due colonne in ordine
  alfabetico; barra inferiore con i quattro livelli. Nemesi: tre schede in basso, Carte Base, Carte Base Potenziate (Basic e Upgraded Basic del mazzo nemesi,
  Tier 1-3, Attack/Minion/Power; le carte vengono da `catalogo.allCards`, logica in `regole/biblioteca-nemesi.ts`; stesso
  componente, cambia solo la categoria): filtri ricerca, tipologia (OR), Tier (una scelta, Tutti di base), preferite, che restano
  scelti passando dall'una all'altra; caroselli per Tier, o una griglia con un Tier solo. La scheda Nemesis resta vuota (da progettare). Legge `cards_supply.json`, `cards_treasure.json` e
  `mechanics.json` alla prima apertura; l'ordine è fisso. Preferenza (categoria del Mercato) in `localStorage`.
- `scheda-carta.ts`: la scheda della carta in gioco toccata. `vita.ts`: la finestra della vita di Gravehold o della nemesi.
- `statistiche.ts` + `.css`: Vittoria, Sconfitta (`showEndScreen`, `showDefeat`) e Statistiche. `test.ts` + `.css`: Modalità test e scenari.
- `test-regolazioni.ts` + `.css`: pannello "Regolazioni" della Modalità test; `test-regolazioni-lettura.ts`: la sua parte pura (la legge anche la pagina `scheletri/`: `MISURE` e i disegni delle zone, `DISEGNI`).

## Cosa fanno
- **Menu:** turno nemesi e carte nel mazzo; *Annulla ultima azione* (chiude il menu e lascia un pulsante sospeso, ripetibile: il
  primo toglie le modifiche non salvate); gli scarti si aprono dal blocco del mazzo Nemesi (nessuna voce a parte); *Statistiche in corso* (apre le Statistiche, aggancio `apriStatistiche`); *Nemesi uccisa* (apre la Vittoria); Sfondo, Dorso, Sfondo Gravehold (pulsanti con
  anteprima); *Esci dalla partita* (rosso, conferma "Uscire dalla partita?" con `openExitConfirm`; i pulsanti
  da tenere premuto usano `holdToConfirm`, `HOLD_EXIT_MS`). Nella Modalità test: "Ricomincia lo scenario", "Esci dal test".
- **Opzioni:** menu con stile e intestazioni di sezione uguali al menu in partita; contiene solo Personalizzazione e l'interruttore
  *Carte turno 1/2 e 3/4* (attivo di default, vale dal prossimo giro). La collezione si apre dal pulsante dedicato nel menu iniziale;
  dorso e sfondo sono nel menu in partita. La lingua resta nel selettore in alto a sinistra del menu iniziale. Il menu mostra "Modalità test" in fondo.
- **Scheda carta:** minion = vita in bozza (−5 −1 +1, senza tetti: oltre la vita massima il numero diventa dorato e compare un avviso, `hpOverMax`; il
  minimo è 0; i comandi sotto la carta grande restano con il +1 solo fino alla vita di inizio turno), potere = token e rimozione pagando il
  costo. Minion a vita variabile ("?"): "Imposta la vita" con −5 −1 +1 +5 da 0; `unsetHpClick` apre la scheda dal box "?".
  Il pulsante principale diventa *Salva modifiche* (un solo passo di undo; minion a 0 e poteri pagati vanno negli scarti) con *Annulla modifiche*.
- **Vita** (`openLifeDialog`): pillola al centro con numero grande, −5 −1 · +1 +5, cambio "+x"/"−y"; esce dal box e si ingrandisce
  (`LIFE_ZOOM_MS` 280ms); si chiude toccando fuori, con Esc o Indietro e la vita si applica una volta sola (un passo di undo, senza cambi nessuno).
  Gravehold non ha minimo (`lifeFloor`): può andare nei negativi; la Sconfitta scatta quando arriva a 0 o meno da sopra.
- **Statistiche** (`openStats`, anche da *Statistiche in corso* del menu): in cima i tempi e la tabella dei maghi, poi le righe con le carte, in fondo i
  turni in gioco dei minion (una fila di miniature con la clessidra e i turni, come le altre carte). Turni nemesi, carte giocate (mazzo iniziale − rimaste), rimanenti (per Tier), minion uccisi (con la vita della carta,
  "*" se variabile), poteri scartati pagando e risolti, Æ spesi (solo costi "Spend N Æ"), attacchi risolti, turni in gioco di ogni minion;
  elenchi in `stats.cards` / `stats.minions` (id; i salvataggi vecchi non li hanno). **Maghi**: `stats.mages` (`p1`…`p4`, `wild`),
  contati in `saveAllDrafts` per il giocatore del turno: danni ai minion (le cure nello stesso salvataggio li riducono), minion
  uccisi, poteri scartati e **costo pagato** (Æ = `removalCost` della carta); in `cambiaVita` i punti tolti alla nemesi (**Danni nemesi**) e
  dati a Gravehold (**Vita a Gravehold**) nel turno di un giocatore; non contano le vite del turno nemesi. La tabella ha il token del
  giocatore e "P1"…"P4". **Tempi** (`statsTimes`): `startedAt`, `tierAt` (prima carta di ogni Tier), `endedAt`;
  è l'orologio, pause comprese; partite iniziate prima mostrano "—". Vittoria = mazzo vuoto e niente potere o minion in gioco,
  o *Nemesi uccisa*; vita a 0: nemesi → Vittoria, Gravehold (0 o meno) → Sconfitta, con "Continua" che torna alla partita; chiusa la
  schermata, Undo rimette la vita. Un tocco durante l'animazione di entrata di Vittoria e Sconfitta (e dei banner Tier e "Partita iniziata")
  la finisce subito.
- **Modalità test:** dal menu iniziale, elenco degli **scenari** (`SCENARI`, `startScenario`); uno scenario non parte se una carta non è
  in `cards_nemesis.json` (o il nome è di più carte senza `boxCode`) e dice il motivo. Nella testata "TEST · <scenario>". **Isolamento:** con un test in
  corso (`testRun`) niente si salva e la collezione non conta; lo scenario sostituisce solo, finché dura, le carte 1/2 e 3/4 e il
  mazzo dei turni dei giri nuovi. Scenari: turni, minion a vita variabile, cambio Tier, coda piena, Vittoria, carte 1/2 e 3/4, memoria
  1/2, Wild e fine giro, statistiche piene, mazzo nemesi vuoto, vite quasi a zero. **Aggiungere uno scenario:** un oggetto in più in
  `SCENARI` (campi nel commento sopra: `id`, `name`, `desc`, `players`, `nemesis`, `phase`, `deck`, `queue`, `discard`, `turnOrder`,
  facoltativi `turnCards`, `pairs`, `turn`, `maxTier`, `stats`, `graveLife`, `nemesisLife`); carte per nome, `{ name, boxCode }` se
  il nome è di più carte; `buildScenarioState` lo trasforma in fotografia. Poi la prova `scenari` di `tools/confronto` lo apre da sola.
- **Regolazioni** (solo in uno scenario; salvate a parte in `aeonsend-app-0.2-regolazioni`, mai nel salvataggio): pannello a metà
  schermo con **Colori** (colori base di `palette.css`) e **Misure** (variabili di `partita-misure.css`, non quelle con `calc()`);
  **Ripristina tutto**, **Copia** (le sole variabili cambiate, con il file in cui vanno). Per renderle definitive: Copia, si cambiano i
  valori nel file indicato, Ripristina tutto, poi `npm run check`, `npm test`, `npm run confronta -- <tag>`. Etichette e gruppi si
  leggono dai commenti dei CSS (`--nome: valore; /* etichetta */`, `/* --- titolo --- */`); `test-regolazioni-lettura.ts` è il solo
  modulo che può importare CSS come testo (`?raw`).

## Da sapere prima di modificare
- Una finestra nuova: un file qui con la funzione che la apre; niente import da altre finestre.
- Prove: `tests/regolazioni.test.ts` (lettura pura, ogni ruolo punta a un colore base), `tests/navigazione.test.ts` (Indietro).

- **Menu partita (supporto)**: `menu-laterale-icone.ts` (icone lineari SVG del menu), `menu-laterale-mazzo.ts` (barra del mazzo Nemesi: una tacca per carta, geometria fissa in percentuale), `menu-laterale-tempo.ts` (tempo di gioco: conta a partita in corso e pagina visibile, salvato per ora di inizio).
