# Project memory

## Product intent & audience

- App per gestire partite del gioco da tavolo "Nemesis" (compagno digitale di gioco).
- Lavoro corrente: implementare effetti nemesi obbligatori appena specificati, riducibili a 4 mosse nuove: (1) mettere in gioco l'ultimo minion scartato; (2) rivelare le prime 2 o 3 carte del mazzo e rimetterle in un ordine a scelta; (3) mettere in gioco la carta in cima al mazzo; (4) rimettere in cima al mazzo una carta in gioco.
- Complessità dichiarata dall'utente: gestire insieme UI e UX di queste funzionalità.

## Brand personality & voice

- (Non ancora inferito.)

## Visual design & UX direction

- Struttura attuale: testata con pila del mazzo (dorso + conteggio, azioni "Pesca carta", "Rimetti nel mazzo", "Scarta") e pila degli scarti (finestra in sola lettura con carta ingrandita); menu laterale con barra del mazzo a tacche Tier; carosello del turno nemesi; menu "Pesca carta" con pesca animata.
- Piano UX per le nuove mosse:
  - Finestra scarti diventa attiva solo per l'ultima carta: pulsante "Metti in gioco" solo se minion.
  - Menu "Pesca carta" del mazzo: nuove voci "Metti in gioco" e "Rivela le prime N carte" (N=2 o 3 scelto all'apertura).
  - Carte in gioco: nuova azione "Rimetti in cima al mazzo" accanto a vita/token/"scarta pagando".
  - Finestra di rivelazione riutilizza stile della finestra "Pesca carta"; riutilizzo animazioni di volo verso scarti/mazzo per coerenza.

## Decisions, constraints & rationale

- Stato di partita centralizzato in `stato/partita.ts` con `deck` (pesca dalla cima), `queue` (in gioco), `discard` (scarti); solo azioni dedicate le mutano; ogni azione = un passo di Annulla; le nuove mosse saranno azioni vere (annullabili, salvate, con statistiche aggiornate).
- Il mazzo non si rimescola: esaurito blocca le pesche ed è condizione di Vittoria.
- Azioni esistenti: Pesca (top → in gioco), Risolvi (→ scarti), scartaCimaDelMazzo (top mazzo → scarti), più flussi automatici di fine turno; scarti alimentati solo da questi.
- Regole di progetto: "prima il tipo, poi il compilatore"; un'azione = un passo di undo; test e controlli verdi prima di ogni commit; dati solo sul dispositivo (niente database online).
- Fonti di riferimento per dettagli: contesto_Sviluppo e readme del repo.

## Open questions & assumptions

- Interpretazione della frase ripetuta "place a card in play from the nemesis deck on top of the nemesis deck": servono entrambe le mosse 3–4 o solo una?
- Se un minion scartato torna in gioco e muore di nuovo, le statistiche (es. "minion uccisi") lo ricontano o si traccia una volta sola?
- La finestra di rivelazione deve ricordare le carte viste (come le "carte note" del mazzo dei turni) o ripartire da zero ogni volta?
- Nessun `.bolt/prompt` autorevole presente al momento.