# src/regole/

Le regole del gioco come funzioni pure. Livello 0: importano solo da `regole/` e, come `import type`, da `tipi/`.
Non toccano DOM, `localStorage`, stato, `Math.random` né l'orologio: ricevono tutto come argomenti (il caso come `random`,
l'ora come `now()`, gli uid come `newUid()`) e restituiscono il risultato, oppure modificano solo l'oggetto che ricevono
(lo dice l'intestazione della funzione). `npm run check` lo controlla. Le chiama `stato/partita.ts`, che passa la partita,
`Math.random` e `Date.now`; l'interfaccia le chiama solo per leggere (`isDrawStep`, `canDraw`...).

## File
- `caso.ts`: mescolare e scegliere a caso (tipo `Caso` = la funzione del caso).
- `biblioteca.ts`: logica della Biblioteca (mercato): filtri combinabili (ricerca su nome, id ed effetto; set, dove insieme vuoto = nessuna carta e `null` = nessun filtro; meccaniche; costo),
  fasce di costo (8 e oltre in "8+"), raggruppamento a ordine fisso (costo crescente, nome) delle carte supply, set e meccaniche
  presenti, preferenze salvate (lettura da testo; il vecchio campo dell'ordinamento si ignora) e scelta iniziale dei Box (`boxGlobaliSalvati`, `boxInizialiBiblioteca`). Provata in `tests/biblioteca.test.ts` e `tests/biblioteca-box.test.ts`.
- `biblioteca-box.ts`: l'albero del filtro Box della Biblioteca: i codici di `products.json` raggruppati per wave (`"4"` scatola, `"4.1"`
  espansione), conteggi scelte/totale, Select all / Deselect all su una sola wave. Solo presentazione, il filtro delle carte non cambia.
  Provata in `tests/biblioteca-box-wave.test.ts`.
- `biblioteca-nemesi.ts`: le carte generiche della sezione Nemesi della Biblioteca (Basic e Upgraded Basic del mazzo nemesi, Tier 1-3,
  Attack, Minion e Power): filtri (ricerca, espansioni, tipologia in OR, un solo Tier, preferite) e gruppi per Tier. Provata in
  `tests/biblioteca-nemesi.test.ts`.
- `tesori.ts`: logica dei Tesori della Biblioteca: i quattro livelli, le categorie per livello (Gemme e Incantesimi al Livello 1,
  Gemme, Reliquie e Incantesimi al 4, nessuna al 2 e al 3), il filtro (livello, categoria, espansioni, ricerca, preferite) e
  l'ordine alfabetico. Provata in `tests/tesori.test.ts` sui dati veri di `cards_treasure.json`.
- `preparazione.ts`: la barra dei Tesori della preparazione della partita: livelli sbloccati per battaglia (X sblocca i livelli minori di X), quantità per giocatori (Lv2 sempre 1), icona dei giocatori. Provata in `tests/preparazione.test.ts`.
- `nemesi-ammesse.ts`: motore della Nuova partita in tre fasi: nemesi supportate (prodotto, battaglia principale, carte Specific per uid) e compatibili col digitale (niente `section`, `mats`, `tokens`), nemesi ammesse dai Box della partita (con la selezione libera anche le compatibili esterne), ordine e gruppi (Standard per Box, Expedition per battaglia), battaglia effettiva (mai 5), regole aggiuntive Expedition, validità dopo una modifica. Dati: `nemeses.json` + `cards_nemesis.json`. Provata in `tests/nuova-partita-nemesi.test.ts`. Pagina: [docs/13](../../docs/13-nuova-partita-motore.md).
- `nuova-partita-vista.ts`: la funzione unica che decide, per la Configurazione, quali nemesi sono ammesse e se si può continuare (`valutaConfigurazione`: ammesse, esterne disponibili, nemesi scelta o persa, battaglia, riga del mazzo, carenze, `pronta`); percorso del prodotto ("4 · The New Age · The Ancients") e tag Battaglia 5. Provata in `tests/nuova-partita-vista.test.ts`. Pagina: [docs/15](../../docs/15-nuova-partita-fase-2.md).
- `nuova-partita-dado.ts`: il dado di quel motore: contatori per ambito (tutte, battaglie 1-4, la 5 "non disponibile") ed estrazione (la Battaglia 5 non esce mai).
- `nuova-partita-mazzo.ts`: riga di `deck-setup.json` per Standard/Expedition, pool delle carte Basic e Upgraded dei soli Box della partita, validazione del pool (carenze), `buildDeckConBox` (il mazzo nemesi di ogni partita: l'app non ne ha altri). Provata in `tests/nuova-partita-mazzo.test.ts`.
- `nuova-partita-preparazione.ts`: tutto quello che mostra la Preparazione, calcolato in un posto solo (`preparazionePartita`: battaglia effettiva, riga e piano delle 9 pile, totale, Regole aggiuntive, Tesori, carenze, `pronta`) e `pezziGrassetto` (il `**x**` dei testi). Provata in `tests/nuova-partita-preparazione.test.ts`.
- `nuova-partita-config.ts`: Box di partenza (ultimi Box ancora in collezione, altrimenti tutta) (`boxDiPartenza`). Non salva niente. Provata in `tests/nuova-partita-config.test.ts`.
- `json.ts`: copie JSON tipizzate (`jsonCopy`), `parseJson` (restituisce `unknown`), `isRecord`.
- `codici-prodotto.ts`: i codici dei prodotti (`waveOfCode`: la wave di un codice, `isMiniCode`: se è una mini espansione). Provata da `tests/aiuto.ts` e dagli altri test che li usano.
- `mazzo-turni.ts`: mazzo dei turni: carte per numero di giocatori, giri, pesca, wild, coppie 1/2 e 3/4, scarti dei turni,
  storia del giro, bozza della schermata, lettura dei salvataggi vecchi.
- `turno-nemesi.ts`: carte in gioco, risoluzione, pesca, vittoria a mazzo vuoto, statistiche, fine del turno dei giocatori.
- `vite.ts`: vite di Gravehold (`GRAVEHOLD_LIFE` = 30) e della nemesi (il campo `life` della scheda di nemeses.json: la legge `nemesisStartLife()` di `stato/partita.ts`, per uid),
  tetto, minimo (`lifeFloor`: 0 per la nemesi, nessuno per Gravehold), Vittoria a 0 della nemesi e Sconfitta a 0 o meno di Gravehold.
- `salvataggio.ts`: fotografia (salvataggio e undo), ripristino anche dai formati vecchi, controllo di `SAVE_VERSION`.
- `codice-partita-math.ts`: matematica combinatoria su `BigInt` (`ScrittoreHorner`/`LettoreHorner`, Combinadics, Lehmer Code, CRC-16, Base85 sicuro).
- `codice-partita.ts`: codifica e decodifica compatta della partita (`Impostazioni` + `Fotografia`) in stringa Base85 (`codificaPartita`, `decodificaPartita`), con `CODEC_VERSION` e `CRC-16`. Provata in `tests/codice-partita.test.ts`.
- `versione.ts`: la versione dell'app (`componiVersione`: ultimo tag `vX.Y.Z`, con `-dev` se ci sono commit dopo; es. `v0.4.2`, `v0.4.2-dev`; senza tag `v0.4.0-dev`; senza git `v0.4.?`).
  Non è una regola del gioco: è qui perché è una funzione pura e la usa `vite.config.ts` (test in `tests/versione.test.ts`).

## Regole di gioco
- **Mazzo** (`buildDeckConBox`): per ogni Tier 1-3 carte con `inNemesisDeck` e quel `tier`, scelte a caso tra Basic e Upgraded
  dei soli Box della partita, nel numero della riga di `deck-setup.json` (battaglia effettiva della modalità: Standard = battaglia 1 con
  le Upgraded a 0; Expedition = la battaglia scelta; se le carte non bastano la Preparazione lo segnala e la partita non nasce), più le
  Specific della nemesi (per uid). Ogni Tier è mescolato a parte, il Tier 1 in cima.
- **Risoluzione** (`resolveCurrent`): potere con più di 1 token: −1 token e avanti; minion: resta e avanti; attacco o
  potere all'ultimo token: negli scarti. **Pesca** (`drawNewCard`): solo con "Pesca"; il mazzo non si rimescola (vuoto = niente
  pesca); un attacco pescato va negli scarti, le altre carte si mettono in gioco. **Inizio turno nemesi** (`nemesisTurn`):
  `turn` sale di uno e parte la risoluzione (`startResolution`). **Fine del turno di un giocatore** (`endPlayerTurnCards`):
  `turnHp` = vita attuale e le carte grigie (`isGone`) vanno negli scarti; **statistiche dei maghi** (`mageStats`, `emptyMage`): danni ai minion, uccisioni, poteri scartati e Æ pagati (`aetherCost` = `removalCost`) in `applyDrafts`, punti vita tolti alla nemesi e dati a Gravehold in `countLifeChange`; le bozze non salvate non arrivano qui (con bozze il
  pulsante è "Salva modifiche"; `ui.drafts` è dell'interfaccia). **Fine del turno nemesi**: da `resolveCurrent`, `drawNewCard` e
  `removeWhileResolving` (`endResolution`); poi `stato/partita.ts` chiude il turno (`afterNemesisTurn`: il turno dopo è da pescare). **Vittoria** (`isVictory`):
  `turn > 0`, mazzo vuoto, nessun potere né minion in coda.
- **Minion a vita variabile** (`hpVariable`): entra senza vita (`hp` 0, `hpSet` false), mostra "?" finché i giocatori non la
  impostano; quella vita diventa `hpMax` (tetto del +1, con la vita di inizio turno nel turno giocatori); la prima impostazione
  non conta come danno nelle statistiche dei maghi.
- **Mazzo dei turni** (`MazzoTurni`): 2 giocatori G1 G1 G2 G2; 3: G1 G2 G3 e Wild; 4: G1-G4; sempre 2 carte nemesi. `left[0]` è
  la cima; mescolato a ogni giro (`shuffleTurnOrder`, `round` sale, `known` si azzera), si pesca dalla cima (`drawTurnCard`).
  `history` = un turno per carta pescata nel giro (l'ultimo è il turno in corso; `pos` = posto negli scarti, null se la carta è
  tornata nel mazzo); `known` è parallelo a `left`. **Wild** (3 giocatori): `wild` 1-3 passa al giocatore dopo a ogni giro; i suoi
  turni valgono per quel giocatore (`turnCardPlayer`). **Carte 1/2 e 3/4** (4 giocatori, preferenza): `pairNext` dice a chi tocca
  la prossima della coppia (null = si sceglie, poi la memoria diventa l'altro; giocatore = carta obbligata); non si azzera
  a fine giro né mescolando; `picks[pos] = { player, forced }`; `predictedPairPlayers` deduce i giocatori delle carte note.
  Rimettere nel mazzo una carta già giocata non cambia la memoria (`takeFromTurnPile`). `waiting`: il turno è finito e il turno dopo è da pescare (`closeTurn` in `stato/partita.ts`; `currentTurn` è null, `awaitingTurnCard` vero).

## Da sapere prima di modificare
- Una regola nuova prende tutto come argomento; se serve il caso o l'ora, si aggiunge un parametro e lo passa `stato/partita.ts`.
- Le regole che modificano la partita ricevuta sono elencate in `MUTATING_RULES` (`tools/check-moduli.mjs`): se ne aggiungi una, aggiungila lì.
- Prova con i dati veri: `tests/nuova-partita-mazzo.test.ts`, `mazzo-turni.test.ts`, `turno-nemesi.test.ts`, `vite.test.ts`, `salvataggio.test.ts`.
- `restoreGame` (`salvataggio.ts`) riporta al passo Pesca una fotografia con `currentIndex` = lunghezza della coda e mazzo non vuoto; a mazzo vuoto (salvataggi vecchi) `currentIndex` torna sull'ultima carta. Provato da `tests/salvataggio.test.ts` e `tests/partita.test.ts` (Undo e ripresa).
- **Condivisione (`codice-partita.ts`):** ogni aggiunta o modifica ai campi di `Impostazioni`/`Fotografia` o all'elenco di carte/nemesi/prodotti in `public/` deve aggiornare `codice-partita.ts` e incrementare `CODEC_VERSION` (mantenendo i decoder precedenti se serve retrocompatibilità). `tests/codice-partita.test.ts` verifica il round-trip.
