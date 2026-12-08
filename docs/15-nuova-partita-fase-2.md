# 15 · Nuova partita, fase 2: Configurazione

**Cosa trovi qui.** La seconda schermata della Nuova partita in tre fasi: dove sta, cosa si sceglie, chi decide quali nemesi si possono
usare e quali pezzi la compongono. Lavoro sul branch `nuova-partita`.

> **Continua apre la fase 3.** Quando la configurazione è completa, **Continua** salva gli ultimi Box usati e apre la Preparazione ([16](16-nuova-partita-fase-3.md)). Qui non nasce nessuna partita. La vecchia Nuova partita (giocatori, wave, nemesi) non si raggiunge più da questo flusso; il codice c'è ancora.

## Dal quadro generale

La fase 1 (Gestione digitale) porta qui con **Continua**. Indietro torna alla fase 1, la X torna al menu e azzera tutto il flusso.
Andando avanti e indietro tra le due fasi le scelte non si perdono.

```mermaid
flowchart LR
    MENU["Menu iniziale"] -->|"Nuova partita"| F1["Fase 1<br/>Gestione digitale"]
    F1 -->|"Continua"| F2["Fase 2<br/>Configurazione"]
    F2 -->|"Indietro"| F1
    F2 -->|"X"| MENU
    F2 -->|"Continua"| F3["Fase 3<br/>Preparazione"]
    F2 -->|"Seleziona Nemesi"| ELE["Elenco a tutto schermo"]
    F2 -->|"dado"| POP["Popup Nemesi casuale"]
    F2 -->|"Box della partita"| BOX["Menu dei Box"]
    F2 -.->|"scelte"| ST["Stato temporaneo<br/>stato/flusso-nuova-partita.ts"]
```

Si scelgono **giocatori** (2, 3, 4), **modalità** (Standard o Spedizione), **Box della partita** (di partenza gli ultimi usati che sono
ancora in collezione, altrimenti tutta la collezione), **nemesi** (dall'elenco o a caso). Sotto il selettore, un pannello descrive la modalità scelta
e indica quali carte nemesi e tesori sono inclusi.
Con quattro giocatori si può attivare o disattivare l'uso delle carte turno 1/2 e 3/4 (attivo di default). Nel menu dei Box si sceglie tra quelli della collezione, da cui arrivano maghi, carte mercato, tesori e nemesi. L'elenco delle nemesi è sempre raggruppato per Box e ogni nemesi mostra il tag della propria battaglia. La casella "Includi Nemesi esterne compatibili" aggiunge
le nemesi dei Box che non hai scelto, ma solo quelle che l'app sa gestire (con il lucchetto).

## Chi decide cosa: una sola funzione

Elenco, dado, contatori, casella, avviso e pulsante Continua leggono tutti lo stesso risultato: `valutaConfigurazione` in
`regole/nuova-partita-vista.ts`. Nessuna schermata ha regole sue.

```mermaid
flowchart TD
    SCELTE["Scelte<br/>giocatori, modalità, Box, esterne, nemesi"] --> V["valutaConfigurazione<br/>regole/nuova-partita-vista.ts"]
    DATI["nemeses.json, cards_nemesis.json,<br/>deck-setup.json"] --> V
    V --> AMM["nemesi ammesse<br/>(nemesi-ammesse.ts)"]
    V --> RIGA["riga del mazzo<br/>(nuova-partita-mazzo.ts)"]
    V --> CAR["carenze delle carte generiche"]
    AMM --> ELE["elenco e dado"]
    AMM --> PERSA["nemesi persa:<br/>si toglie la scelta"]
    RIGA --> PRONTA["pronta?"]
    CAR --> AVV["avviso Carte insufficienti"]
    CAR --> PRONTA
    PRONTA --> CONT["Continua acceso o spento"]
```

Passo per passo:

1. Si cambia una scelta (per esempio un Box).
2. `valutaEAllinea` (in `ui/schermate/configurazione-dati.ts`) chiama `valutaConfigurazione`. Se la nemesi scelta non è più ammessa, la scelta si toglie.
3. Se la nemesi è ammessa ma nei Box mancano carte Basic o Upgraded, resta scelta e compare l'avviso **Carte insufficienti** con i conti
   (per esempio "Tier 2 · Basic 0/3"). Continua resta spento.
4. Continua si accende solo con almeno un Box, una nemesi ammessa, la riga di `deck-setup.json` e nessuna carenza.

Regole da ricordare: la **Battaglia 5** compare solo come etichetta (non si gioca e il dado non la estrae; nel popup la riga è visibile ma
spenta). In **Standard** il dado estrae subito; in **Spedizione** apre il popup. L'elenco resta raggruppato per Box in entrambe le modalità.

## Al dettaglio: i pezzi

```mermaid
flowchart TD
    NAV["ui/navigazione.ts<br/>setStartMode configurazione"] --> CFG["schermate/configurazione.ts<br/>disegnaConfigurazione"]
    GD["schermate/gestione-digitale.ts<br/>Continua"] -->|"vaiA configurazione"| NAV
    CFG --> DAT["configurazione-dati.ts<br/>valutazione condivisa"]
    CFG --> BOX["configurazione-box.ts<br/>riquadro e menu Box"]
    CFG --> NEM["configurazione-nemesi.ts<br/>riquadro Nemesi e dado"]
    CFG --> AVV["configurazione-avviso.ts<br/>Carte insufficienti"]
    NEM --> EST["configurazione-esterne.ts<br/>casella esterne"]
    NEM --> RND["configurazione-random.ts<br/>popup Nemesi casuale"]
    NEM --> ELE["configurazione-elenco.ts<br/>Seleziona Nemesi"]
    ELE --> EST
    BOX --> ALB["finestre/biblioteca-box.ts<br/>creaAlberoBox"]
    DAT --> VIS["regole/nuova-partita-vista.ts"]
    DAT --> STA["stato/flusso-nuova-partita.ts"]
    DAT --> SCH["dati/schede-nemesi.ts<br/>nemeses.json"]
    CFG --> COMP["componenti/flusso-*.ts<br/>selettori, casella, riquadro nemesi"]
```

- **Finestre.** Popup, elenco a tutto schermo e menu dei Box sono finestre della pila dei dialoghi (`openModal`): Indietro, Esc e un tocco
  fuori (solo popup e menu) le chiudono e il fuoco torna dove era.
- **Menu dei Box.** Riusa `creaAlberoBox` della Biblioteca con un contesto "Box della partita". Qui una mini espansione si può scegliere
  senza la scatola base; nella collezione no. I filtri della Biblioteca non cambiano.
- **Dati.** `nemeses.json` si legge solo quando serve (`caricaSchedeNemesi`). I nomi dei prodotti vengono da `products.json`.
- **Ritratti.** Quelli già presenti per le nemesi; senza ritratto il riquadro mostra solo il testo.
- **Preferenza.** Gli ultimi Box usati sono in `aeonsend-app-0.2-game-boxes` (si scrivono con Continua quando è tutto pronto).
- **Misure.** Quelle del design (375×812) sono il riferimento; con meno altezza gli spazi si stringono e il contenuto scorre. Su desktop il
  contenuto sta in una colonna da 480 px.
- **Colori.** Tutti da `stili/palette.css` (gruppo `--flusso-*`); i nuovi sono `--colore-nemesi-elenco`, `--colore-testo-disabilitato`,
  `--colore-pulsante-disabilitato`, `--colore-avviso-bordo`.

## Per approfondire

- [13 · Il motore](13-nuova-partita-motore.md) · [14 · Fase 1](14-nuova-partita-fase-1.md) · [12 · La Biblioteca](12-biblioteca.md) (il menu dei Box).
- [src/ui/schermate/README.md](../src/ui/schermate/README.md) · [src/ui/componenti/README.md](../src/ui/componenti/README.md) · [src/regole/README.md](../src/regole/README.md).
