# tests/

I test con Vitest (`npm test`), scritti in TypeScript e controllati da `tsc` (`tests/tsconfig.json`, con i tipi di Node).
Importano direttamente i moduli di `src/` (al caricamento non toccano il DOM). Provano la logica; l'aspetto lo prova `tools/confronto/`.

## File
- `aiuto.ts`: aiuti comuni: i dati veri di `public/` già controllati e tipizzati, `seeded` (caso ripetibile), `must`.
- `nuova-partita-mazzo.test.ts`: ogni nemesi × 1-4 giocatori × Standard/Expedition con tutta la collezione: il mazzo segue il piano ed è lo stesso a parità di caso.
- `aiuto-partita.ts`: aiuti per i test che hanno bisogno di una partita vera (scelte complete per uid, `nuovaPartitaDiProva`).
- `nuova-partita-preparazione.test.ts`, `nuova-partita-salvataggio.test.ts`: la Preparazione (composizione dei 9 mazzi uguale al mazzo vero, Tesori, Regole aggiuntive, controllo finale, ambito della Biblioteca) e la partita che nasce con il suo salvataggio (Box della partita propri, controllo finale che non passa non crea niente).
- `nuova-partita-nemesi.test.ts`, `nuova-partita-mazzo.test.ts`, `nuova-partita-config.test.ts`: il motore della futura Nuova partita in tre fasi (29 supportate, 5 compatibili, Box, dado, pool, mazzo identico al vecchio con tutta la collezione, confronto delle battaglie tra `nemesis.json` e `nemeses.json`).
- `mazzo-turni.test.ts`: carte per 2/3/4 giocatori, wild, carte 1/2 e 3/4, memoria delle coppie, mescola, giro nuovo, salvataggi vecchi.
- `mazzo-turni-riga.test.ts`: la riga della schermata del mazzo dei turni (spazi, metà tra carte, centratura, `it.on`, zone di rilascio).
- `turno-nemesi.test.ts`: risoluzione, pesca, vittoria, fine del turno giocatori, statistiche, con le carte vere di `cards_nemesis.json`.
- `vite.test.ts`: vite di Gravehold e della nemesi (valori iniziali, tetto, passi, Gravehold nei negativi, Sconfitta). `vite-scrub.test.ts`: scrubbing (partenza, passi da 30px, limiti).
- `salvataggio.test.ts`: fotografia e ripristino, formati vecchi (con un salvataggio vero di main v228 in `tests/dati/`), versione, scrittura.
- `codice-partita.test.ts`: codifica/decodifica Base85 della partita (`codificaPartita`, `decodificaPartita`), matematica combinatoria, rilevamento errori CRC-16 e QR Code SVG.
- `versione.test.ts`: la composizione della versione (tag esatto, `-dev` con commit dopo il tag, `v0.4.0-dev` senza tag, `v0.4.?` senza git).
- `fine-turno-nemesi.test.ts`: la fine del turno nemesi da tutte le strade: un minion portato a 0 dalla scheda (appena pescato, o con altre carte da pescare) estrae o no la carta turno come `risolviCarta`.
- `pesca-turno.test.ts`: "Fine turno" (giocatori e nemesi) lascia il turno da pescare, `pescaCartaTurno` lo pesca (undo a parte), a fine giro il mazzo dei turni si mescola, i punti vita tolti alla nemesi e dati a Gravehold vanno alle statistiche del giocatore.
- `partita.test.ts`: `nuovaPartita()` dà sempre lo stesso stato, un'azione = un passo di undo, salvataggio → ripresa = stesso stato, Undo e ripresa al passo Pesca con carte in coda,
  banco del mazzo nemesi (scarta, rimetti in ordine, metti in gioco, annulla tutto e undo unico), uscita dalla Modalità test (caso e orologio fissati, `localStorage` finto).
- `partita-variante.test.ts`: `variantePartita()` nei vari momenti, in italiano e inglese; la funzione non cambia niente; `actionText` ("Effetto risolto · Fine turno" per un attacco appena pescato).
- `navigazione.test.ts`: `schermataAttuale()` (compreso il mazzo dei turni) e cosa chiude Indietro con e senza finestre, senza la pagina.
- `regolazioni.test.ts`: lettura pura del pannello Regolazioni e coerenza di `palette.css` (ogni ruolo punta a un colore base).
- `testi.test.ts`: dizionari it/en con le stesse chiavi, nessun valore vuoto, funzioni per 0/1/2, testi di `index.html`.
- `lingua.test.ts`: preferenza della lingua (lingua del browser al primo avvio, scelta salvata).
- `dati-json.test.ts`: i veri `public/*.json` rispettano i tipi e `dati/controllo.ts` (se `import-db.py` produce dati sbagliati, lo dice), e tutte le immagini (carte, miniature, `nemesis-art.json`, `Assets/ui/`) e gli `uid` citati nei JSON esistono (salvo gli orfani noti).
- `moduli.test.ts`: i moduli si importano senza effetti, le regole sono pure, niente `.js` in `src/`, ogni file ha l'intestazione.
- `dati/`: file di prova (salvataggi veri). `tsconfig.json`: configurazione dei test.

## Da sapere prima di modificare
- Si aggiunge un test con un file nuovo o un blocco `it('cosa controlla', () => { ... })`. I test delle regole usano i JSON veri di
  `public/` e un caso ripetibile; con `Math.random` e `Date.now` finti (`vi.spyOn`) e `localStorage` finto quando serve.
- Un test che cambia testi italiani o inglesi deve restare d'accordo con `src/ui/testi-it.ts` e `testi-en.ts`.
- `vite.config.ts` dice a Vitest di non svuotare i `.css?raw` (servono a `regolazioni.test.ts`).
- Quello che richiede un browser (disegno, animazioni, gesti) non si prova qui: è `npm run confronta` ([tools/confronto/](../tools/confronto/README.md)).
