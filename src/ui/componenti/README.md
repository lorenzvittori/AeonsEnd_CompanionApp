# src/ui/componenti/

Pezzi riusabili dell'interfaccia, o sempre presenti nella partita. Livello 3: importa da livelli 0-2 e, senza cicli, da altri
componenti. Ogni pezzo con stile ha il suo `.css` accanto (importato da `stili/indice.ts`).

## File
- `flusso-casella.ts`, `flusso-selettori.ts`, `flusso-nemesi.ts` (fase 2): casella con spunta; intestazione di sezione, selettore compatto dei giocatori (icone `players-N.svg`) e della modalità; ritratto, lucchetto, tag della battaglia e riquadro nemesi. La descrizione della modalità sta nel pannello della schermata Configurazione. Stili in `flusso.css`.
- `flusso-testata.ts`, `flusso-titolo.ts`, `flusso-interruttore.ts`, `flusso-pulsante.ts`, `flusso-icone.ts` + `flusso.css`: i pezzi del flusso Nuova partita in tre fasi: testata con numero della fase, X e avanzamento a tre segmenti; titolo di fase con ornamento; interruttore (oggi solo acceso e bloccato, pronto per gli stati modificabili); pulsante principale in basso; le icone SVG approvate dal designer (non si ridisegnano e non si usa `vector-effect`).
- `animazioni.ts`: `lockFor(ms)` (blocca i tocchi e ridisegna alla fine), `fastScrollTo` (scorrimenti animati del 50% più veloci,
  260ms, interrompibili), gesti (`trackDrag`), `buzz` (vibrazione Android), `shakeApp`, durate (`MORPH_MS`, `ENTER_MS`, `BG_SLIDE_MS`).
- `banner.ts`: la scritta al centro ("Tier 2", "Tier 3", "Partita iniziata"; `showBanner`); il carattere Cinzel si carica
  all'avvio (`preloadBannerFont`) e l'animazione muove solo trasformazione e opacità. Un tocco sullo schermo la finisce subito
  (`onDone`, facoltativa, si chiama alla fine naturale o per il tocco).
- `barra-turni.ts` + `.css`: la barra dei turni sotto la testata (zona 2). `componenti.ts` + `.css`: le carte disegnate.
- `dialoghi.ts` + `.css`: la pila delle finestre (`openModal`, Esc, Tab, resto inerte), pulsanti, toast, annunci, immagini.
- `misure.ts`: `misura()` legge le variabili di `schermate/partita-misure.css` (proporzioni della carta, riga vita/token, comandi,
  spazi, colonna del desktop `sizeColumn`, `sharedCardWidth` unica per i due turni (senza riserve: la zona 6 c'è sempre), `altezzaArea` (altezza
  dell'area delle carte senza lo spazio dell'alone), `spazioVicine()`).
- La pesca del turno non è una finestra a parte: si fa nella schermata del mazzo dei turni (`schermate/mazzo-turni-pesca.ts`, `openDrawTurn`), vedi [schermate/README.md](../schermate/README.md).
- `qr-code.ts`: generazione offline di QR Code SVG (`creaQrSvgStringa`, usa `qrcode`) per il codice Base85 della partita.
- `condividi-dialogo.ts` + `.css`: finestre "Esporta partita" (`openExportGame`) e "Importa partita" (`openImportGame`) con box per copia-incolla del codice Base85.
- `pesca-undo.ts` + `.css`: toccando il mazzo in alto si apre il banco "Pesca carta", ancorato al bordo inferiore dello
  schermo e adattato al contenuto senza ridimensionarlo. Mostra una carta alla volta, scorribile a destra e sinistra;
  ogni nuova pesca porta automaticamente in vista la carta appena pescata. Quando tutte le carte sono state scelte, la
  finestra si chiude da sola. I pallini di posizione sono piccoli (come quelli delle Specifiche in Preparazione: il
  selezionato è bianco) e non c'è barra di scorrimento. Nell'intestazione la X è centrata e sotto "Mazzo nemesi" compare in corsivo il conteggio totale delle
  carte rivelate.
  Sopra la carta c'è Rimetti nel mazzo, dimensionato su icona e testo e sovrapposto alla carta per il 30% della sua
  altezza, con sfondo scuro e alone; la carta occupa al massimo l'82% della larghezza per lasciare intravedere la
  successiva. Sotto, Gioca e Scarta insieme occupano tutta la larghezza della carta.   una linea separa i pallini dal pulsante "Pesca carta" in fondo, con uguale spazio sopra e sotto. Le icone SVG dedicate sono `deck-return-top.svg`,
  `deck-play.svg` e `deck-discard.svg`. Una carta rimessa nel mazzo vola alla pila in testata; alla chiusura le carte
  senza scelta tornano coperte in cima e tutte le modifiche sono un solo passo di undo. Contiene anche
  Annulla sospeso e la conferma di uscita.
- `pulsante-principale.ts`: zona 7, l'unico pulsante e "Annulla modifiche"; disegnato dal coordinatore e dal carosello.
- `ripristino.ts`: `restore`/`undo` lato interfaccia (animazioni ferme, finestre chiuse, carta da mostrare, `chiudiCreaMazzo`).
- `scarti.ts` + `.css`: la pila degli scarti `#discard` (dalla più recente, tocco = carta grande in sola lettura).
- `sfondi.ts`: sfondo dell'app (ogni `battle-bg*.webp` di `public/Assets/ui/decor/`, elenco letto da `vite.config.ts`: `BACKGROUNDS`, senza nomi), sfondo del box di Gravehold (`GRAVEHOLD_BGS`: Città o Torre) e dorso delle carte
  (21, `CARD_BACKS` in `ui/pagina.ts`, `setCardBack`): pulsanti con anteprima usati dal menu laterale. Scelte nel browser, mai nell'undo.
- `token-volo.ts`: le animazioni dei token (il potere da risolvere che pulsa e diventa grigio, i token della carta pescata che compaiono)
  su una copia del token messa sul `body`, sopra tutta la pagina (`avviaVolo`, `riallineaVoli`; fotogrammi in `componenti.css` e
  `schermate/turno-nemesi.css`): il carosello e la fascia piccola scorrono di lato e taglierebbero ciò che sborda.
- `testata.ts` + `.css`: la testata (zona 1). `vite-scrub.ts`: conti puri dello scrubbing. `vite.ts` + `.css`: la riga delle vite (zona 4).

## Da sapere prima di modificare
- **Testata:** a sinistra nome della nemesi, fiamma con la battaglia, giocatori, "Turno N"; a destra mazzo, scarti, Menu. **Turno N**
  conta i giri del mazzo dei turni (`turnOrder.round`), non i turni nemesi (`turn`, per le statistiche). `fitPhaseName` riduce il
  carattere del nome (da 18px, senza minimo) finché sta nella colonna: si ricalcola a ogni `render`, al `resize` e dopo
  `document.fonts.ready`; è la stessa funzione per la copia della testata nel mazzo dei turni.
  Mazzo e scarti si toccano su 44×44. Il volo delle carte verso gli scarti è `flyToDiscard`; quello delle carte rimesse nel mazzo è `flyToDeck`.
- **Barra dei turni:** `renderTurnTrack` disegna la **storia del giro** (`turnOrder.history`: turni giocati, turno in corso, carte
  del mazzo): anche più di 6 caselle (`--ae-seg-n`). Casella accesa 122px (pulsa una volta quando cambia giocatore); sotto, "Giocatore N",
  "Wild · N" o "Nemesi · Risolvi/Pesca"; nei turni passati la sigla (N, 1-4, W, 1/2). Le carte note hanno il colore tenue
  (`.is-known`). Colori dei giocatori: `--ae-turn-p1…p4` in `barra-turni.css`. Contiene la scelta
  "Chi gioca questo turno?" (`renderPairChoice`: sfumatura dei due colori, tutto oscurato tranne la barra, `animatePairToDock` la
  riduce in due pulsanti in basso; il giocatore scelto si annulla con l'undo).
- **Carte** (`componenti.ts`): poteri con 4-5 token rimpiccioliti (`zoom` 3/n), con più di 5 un token e il numero (`.is-count`); poteri non
  rimovibili: simbolo di divieto (`.ae-ban-badge`). Minion con danno in corso: "x/X" con X = vita prima del danno.
- **Vite** (`vite.ts`): `renderLives` riscrive il numero solo se cambia (`data-shown`); `lifeScrub`: trascinando in verticale la
  vita cambia di 1 ogni 30px (`LIFE_SCRUB_PX`, parte dopo 6px, `touch-action: none`), al rilascio una sola `cambiaVita`
  (un passo di undo); a 0 Vittoria o Sconfitta (`mostraFinePartita`); cifre che scorrono con `renderLifeDigits`.
- **Misure:** per cambiare una misura si edita `partita-misure.css`; due variabili (`-giocatori` / `-nemesi`) dove i turni differiscono.
- Un `render()` ricostruisce le carte del turno giocatori e interrompe le loro animazioni: `lockFor` deve durare almeno quanto
  le animazioni avviate. La colonna desktop (`sizeColumn`) è una sola per i due turni.
