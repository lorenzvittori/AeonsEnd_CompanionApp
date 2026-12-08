# Project memory

## Product intent & audience

- App per gestire partite del gioco da tavolo "Nemesis" (compagno digitale di gioco).
- Obiettivo corrente: modificare l'interazione con il mazzo carte nemesi e gli scarti durante la partita, per abilitare funzionalità oggi non implementate.
- Utente chiede di studiare prima contesto_Sviluppo e i readme del repo prima di pianificare; spiegherà il lavoro concreto a seguire.

## Brand personality & voice

- (Non ancora inferito.)

## Visual design & UX direction

- Struttura attuale rilevante per il lavoro in corso:
  - Testata: pila del mazzo (dorso + conteggio) con azioni "Pesca carta", "Rimetti nel mazzo", "Scarta"; pila degli scarti che apre una finestra in sola lettura con carta ingrandita.
  - Menu laterale: barra del mazzo con tacche Tier (indicatore carte pescate) e pulsanti di manipolazione.
  - Carosello del turno nemesi come contesto per azioni del nemico.
- Limiti attuali identificati (candidati al miglioramento): solo pesca dalla cima; scarti non navigabili per riprendere/spostare carte; impossibile vedere il contenuto del mazzo o scegliere una carta specifica.

## Decisions, constraints & rationale

- Stato di partita centralizzato in `stato/partita.ts` con tre liste: `deck` (pesca dalla cima), `queue` (carte in gioco), `discard` (scarti); solo azioni dedicato le mutano; ogni azione = un passo di Annulla.
- Il mazzo non si rimescola: esaurito blocca le pesche ed è condizione di Vittoria.
- Azioni esistenti su mazzo/scarti: Pesca (top → in gioco), Risolvi (attacchi/poteri risolti → scarti), scartaCimaDelMazzo (top del mazzo → scarti), più flussi automatici di fine turno.
- Scarti alimentati solo automaticamente (risoluzione, carte grigie) e da scartaCimaDelMazzo.
- Regole di progetto citate: "prima il tipo, poi il compilatore"; un'azione = un passo di undo; test e controlli verdi prima di ogni commit.
- L'app è stata studiata leggendo contesto_Sviluppo e i readme del repo; quelle fonti restano il riferimento per dettagli.

## Open questions & assumptions

- Quali funzionalità nuove servono (vedere il mazzo? riprendere carte dagli scarti? pescare una carta scelta? regole speciali di certe nemesi?).
- Le nuove operazioni devono essere azioni normali (annullabili/persistenti) o manovre "da arbitro" fuori dal flusso?
- Dove collocaarle nell'UI: pile in testata, menu laterale, nuove finestre, carosello turno nemesi?
- Nessun `.bolt/prompt` autorevole presente al momento.