# src/stato/

Lo stato dell'app, diviso in tre pezzi con un solo compito ciascuno (lo stato dell'interfaccia sta in `ui/`).
Livello 1: importa da `tipi/` e `regole/`, mai da `ui/`.

## File
- `flusso-nuova-partita.ts`: lo stato temporaneo del flusso Nuova partita in tre fasi: `moduliDigitali` (mazzo nemesi, turni, vite: oggi sempre `true`), `MODULI_BLOCCATI`, `azzeraFlusso`. Non è salvato e non tocca la partita.
- `catalogo.ts`: `catalogo` (sola lettura): `allCards`, `cardsById`, `deckSetup`, `nemeses`, `products`, `nemesisArt`,
  Lo riempie `caricaCatalogo` all'avvio.
- `preferenze.ts`: `preferenze`: `collection` (codici prodotto), `settings` (le scelte della partita, tutte obbligatorie: `players`, `nemesis` (solo il nome da mostrare),
  `nemesisUid` (con cui si trova la nemesi), `mode`, `battle`, `boxPartita`, `moduli`; `scelteVuote()` le dà a una partita non ancora nata), carte 1/2 e 3/4 (`aeonsend-app-0.2-turn-pairs`) e lingua (`lingua()`, `setLingua()`,
  `linguaDelBrowser`). Salvate nel browser; `settings` anche nel salvataggio.
- `partita.ts`: `nemesiDellaPartita()` (**l'unico modo di trovare la nemesi della partita**: per uid, con `schedaNemesiPerUid` di `dati/schede-nemesi.ts`), `nemesisStartLife()`, `arteNemesiDellaPartita()`, `battagliaDellaPartita()`, `nuovaPartitaDaConfigurazione` (la partita nasce solo da qui, con il mazzo di `buildDeckConBox`); `partita` (sola lettura): `queue`, `deck`, `discard`, `turn`, `resolving`, `currentIndex`, `newIndex`,
  `maxTierDrawn`, `graveLife`, `nemesisLife`, `stats`, `turnOrder`, `nextUid`, `undoStack`, `testRun`. **Solo le sue funzioni
  la cambiano.** Contiene le azioni, l'undo e il collegamento con le regole.
- `salvataggio.ts`: la partita nel browser (`scriviPartita`, `scriviInizioPartita`, lettura); `statoSalvataggio.gameSaved` dice se è già scritta.

## Il giro di un'azione
`act`: fotografia per l'undo → modifica (le regole) → salvataggio → ridisegno (lo fa la schermata che ha chiamato l'azione,
subito dopo, perché prima prepara le animazioni). **Un'azione = un passo di undo** (al massimo `UNDO_LIMIT` = 300). Azioni:
`pescaCartaTurno`, `fineTurnoGiocatore`, `scegliGiocatoreCoppia`, `pescaCarta`, `risolviCarta`, `cambiaVita`,
`cambiaVitaMinion`, `salvaModifiche`, `scartaCimaDelMazzo`. Eccezioni dichiarate: l'interazione col mazzo nemesi
(`iniziaInterazioneMazzoNemesi`, modifiche temporanee, `confermaInterazioneMazzoNemesi` un passo alla chiusura o
`annullaInterazioneMazzoNemesi` senza undo), la schermata del mazzo dei turni (`applicaBozzaTurni` senza undo a ogni modifica,
`aggiungiPassoUndo` un passo alla chiusura) e la fine della partita (`segnaFinePartita`: ora di fine, senza undo).
`pescaCarta`, `risolviCarta` e `cambiaVitaMinion` (minion a 0 nel turno nemesi) chiudono il turno nemesi quando era l'ultima carta e,
nello stesso passo di undo, chiamano `afterNemesisTurn`. Come `fineTurnoGiocatore` (`endPlayerTurn`), questa **chiude il turno** (`closeTurn`):
il turno dopo è in attesa (`turnOrder.waiting`, a fine giro il mazzo dei turni si mescola) e la carta turno si pesca con un'azione a
parte, `pescaCartaTurno`, dalla finestra "Pesca nuovo turno". `cambiaVita` aggiunge nelle statistiche del giocatore di turno i punti tolti
alla nemesi (`nemesisDamage`) e dati a Gravehold (`graveHeal`). Il passo Pesca si riprende con Undo e ripresa (`restoreGame`).

## Partita da zero e ripristino
- `campiDaZero()` è l'unico punto che costruisce una partita vuota. `iniziaPartita(deck, vita)` = da zero + vita della nemesi + mazzo. La chiama solo `nuovaPartitaDaConfigurazione(nemesi, conf)` (partita dalla Preparazione, solo se il controllo finale passa; scrive tutte le scelte). `applicaRipristino()` (ripresa, undo, scenari) = da zero +
  fotografia (prima `preparaRipristino()` legge le carte senza cambiare niente). `esciDalTest()` = scelte di prima + da zero.
- `nextUid` non riparte mai: le carte della partita di prima ancora nella pagina non si confondono con le nuove.

## Salvataggio e browser
- Chiavi `localStorage` (diverse da quelle della v1, il dominio github.io è condiviso): `aeonsend-app-0.2-save`, `-collection`,
  `-background`, `-card-back`, `-gravehold-bg` (`city` | `tower`), `-turn-pairs`, `-language`, `-regolazioni`.
- La partita si salva da sola, con la cronologia dell'undo, **da "Partita iniziata"** (fine dello slider della Preparazione: `salvaInizioPartita()`
  la scrive al turno 0 e segna `gameSaved`); nella Preparazione `save()` non scrive niente e resta la partita salvata prima. Il formato ha `version` (`SAVE_VERSION`): un salvataggio
  di un'altra versione (oggi la 3) si cancella senza errori. Con un test in corso (`testRun`) `save()` non scrive niente.
- Un campo nuovo della partita: va in snapshot, ripristino, salvataggio, undo (vedi `tipi/salvataggio.ts`) e nella codifica di condivisione (`regole/codice-partita.ts`, incrementando `CODEC_VERSION`).

## Da sapere prima di modificare
- `npm run check` controlla che fuori da `stato/partita.ts` nessuno assegni un campo della partita (anche annidato), cambi
  un suo elenco o la passi a una regola che la modifica; TypeScript lo impedisce già per i campi diretti (`Readonly`).
  L'unica eccezione sono i setter di `window.app`.
- Prova: `tests/partita.test.ts` (stesso caso = stesso stato, un'azione = un passo di undo, salvataggio → ripresa = stesso stato).
