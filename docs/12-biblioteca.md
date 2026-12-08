# 12 · La Biblioteca

**Cosa trovi qui.** La Biblioteca è l'archivio di tutte le carte, a tutto schermo: si sfoglia, si filtra, si segnano i preferiti. Qui si
spiega cosa fa ogni sezione, da dove arrivano i dati, cosa l'app ricorda tra una visita e l'altra, e da dove si entra e dove si torna.
In tutte le sezioni, anche nelle griglie e nei caroselli, le carte usano l'immagine completa WebP a qualità 90.

## A cosa serve

La Biblioteca **non fa parte della partita**: aprirla non tocca il mazzo, i turni o il salvataggio. Serve a guardare le carte (anche in
grande, con lo zoom) e, dalla Preparazione, a vedere le carte del Mercato e dei Tesori che servono per giocare. Ha quattro **sezioni**, che si
scelgono dalla tendina in alto ("BIBLIOTECA · Mercato ⌄"):

- **Nemesi**: le carte generiche del mazzo nemesi, divise in Carte Base e Carte Base Potenziate (la scheda Nemesis, con le nemesi vere e
  proprie, è ancora vuota: è da progettare);
- **Mercato**: le carte Supply, cioè Gemme, Reliquie e Incantesimi;
- **Tesori**: i tesori, per livello;
- **Preferiti**: le carte a cui hai messo la stella, di tutte le sezioni.

## Da dove si entra e dove si torna

Il diagramma mostra i due modi di aprire la Biblioteca e cosa la chiude. La differenza importante è il filtro **Box** (le scatole, cioè le
espansioni): dal menu principale è quello che hai salvato, dalla Preparazione sono le scatole della tua collezione, ma solo per quella volta.

```mermaid
flowchart TD
    M["Menu iniziale<br/>pulsante Biblioteca"] -->|"openLibrary senza preselezione"| B["Biblioteca<br/>parte dal Mercato<br/>Box = salvato o collezione"]
    P["Preparazione<br/>barra Tesori o barra Mercato"] -->|"openLibrary con preselezione<br/>sezione + scatole della collezione"| B2["Biblioteca<br/>parte dalla sezione della barra<br/>Box = collezione, temporaneo"]
    B --> S["Sfogliare, filtrare, stella, zoom"]
    B2 --> S
    S -->|"X, Indietro o Esc"| C["La Biblioteca si chiude<br/>chiudiBiblioteca"]
    C -->|"era aperta dal menu"| M
    C -->|"era aperta dalla preparazione"| P
    S -->|"cambia il Box, aperta dal menu"| L["Si salva in localStorage"]
    S -->|"cambia il Box, aperta dalla preparazione"| T["Non si salva:<br/>vale solo per questa apertura"]
```

Passo per passo:

1. **Dal menu principale.** Il pulsante "Biblioteca" chiama `openLibrary()` senza preselezione: si apre il **Mercato** e nel filtro Box c'è
   l'ultima scelta che avevi salvato (se un'espansione non esiste più nei dati, viene scartata). Se non hai mai salvato un filtro Box,
   il **predefinito è la tua collezione** (`preferenze.collection`); se anche la collezione è vuota, vengono selezionate **tutte** le scatole
   disponibili. Selezionando 0 scatole (*Azzera* e poi *Applica*), non viene mostrata nessuna carta.
2. **Dalla Preparazione.** Un tocco sulla barra **Tesori** o sulla barra **Mercato** chiama `openLibrary()` con una preselezione
   (`PreselezioneBiblioteca`): la sezione della barra e, nel Box, le scatole della tua collezione (`scatoleInCollezione()` in
   `ui/schermate/crea-mazzo-barre.ts`). Le puoi cambiare, ma la scelta vale **solo per quell'apertura**: non viene salvata e la selezione salvata
   dal menu principale resta com'era. Anche la categoria del Mercato si legge e si salva come sempre, perché è una preferenza a parte.
3. **Sopra, mai al posto.** La Biblioteca è uno strato sopra la pagina (il menu o la partita): mentre è aperta, quello che sta sotto non
   riceve tocchi né fuoco (`inert`). Per questo chiuderla basta a tornare dov'eri, senza ridisegnare niente.
4. **Come si chiude.** Con la **X** in alto a destra, con il tasto **Indietro** (che per l'app è lo stesso tocco sulla X: `closeTopForBack()` in
   `ui/navigazione.ts` tratta la Biblioteca come le altre schermate a tutto schermo) e con **Esc**, che chiude un livello alla volta: la carta
   ingrandita (che ha anche una sua X), il campo di ricerca, la tendina delle sezioni, un menu di filtro, poi la Biblioteca.
5. **Il Box.** Il filtro Box sta in testata, a destra, con il numero delle scatole scelte sull'icona (nascosto a zero), ed è **uno solo per
   tutte le sezioni**: scegli le scatole una volta e vale per Nemesi, Mercato, Tesori e Preferiti. L'elenco contiene tutte le espansioni che
   compaiono nei dati, in ogni sezione. Toccando l'icona si apre il menu **"Sets and expansions"**, organizzato **per wave**: ogni wave è un
   gruppo con il numero e il nome della scatola principale (per esempio "4 · The New Age"), il conteggio scelte/totale e una freccia per aprirlo o
   chiuderlo (all'inizio sono tutte aperte, si possono tenere aperte più wave insieme). Dentro, "Standalone Box" (la scatola principale) e sotto,
   indentate e unite da rami come in un file manager, le sue espansioni; in fondo "Select all / Deselect all", che agisce solo su quella wave.
   Le caselle sono **indipendenti** (scegliere la scatola non sceglie le espansioni, né il contrario); una wave con almeno una scelta è dorata.
   Come per gli altri filtri le scelte sono una bozza: valgono con "Applica" ("Azzera" le toglie tutte; dal menu principale applicare con
   0 caselle lascia la Biblioteca vuota, dalla Preparazione ripristina tutti i Box della partita) e il numero sull'icona resta quello delle
   singole scatole scelte, non quello delle wave; mentre il menu è aperto segue la bozza (si aggiorna a ogni casella) e, se si chiude senza
   Applica, torna al numero del filtro applicato (il filtro delle carte cambia comunque solo con Applica).

## Le sezioni, una per una

### Mercato

Le carte Supply, in tre categorie nella barra in basso: **Gemme**, **Reliquie**, **Incantesimi** (la categoria scelta si ricorda).

- **Filtri** (una riga): ricerca (lente, per nome, id o effetto), **Meccaniche**, **Costo**, stella (solo preferite). Le scelte diverse si
  combinano (devono valere tutte), dentro la stessa scelta basta una (per esempio due costi: vale l'uno o l'altro).
- **Meccaniche**: il menu elenca *tutte* le meccaniche, con accanto il tipo di carta in cui compaiono; quelle che nella categoria scelta non hanno
  carte restano visibili ma non si possono scegliere.
- **Costo**: dalle fasce presenti; 8 e oltre stanno insieme in "8+".
- **Chip dei filtri attivi** sotto la barra: ognuno si toglie con la sua X; "Azzera tutti" li toglie tutti **tranne il Box**, che si cambia solo dalla
  testata.
- **Le carte** sono in caroselli orizzontali, uno per costo (in ordine crescente, dentro per nome); se scegli **un solo costo** diventano
  una griglia a due colonne. Sotto ogni carta ci sono il box (e la mini espansione) e le meccaniche come tag colorati; la stella è nell'angolo.
  Toccando una carta si apre lo zoom a tutto schermo.

### Tesori

I tesori si scelgono per **livello**, nella barra in basso (Lv. 1, 2, 3, 4).

- Nella barra **in alto** compaiono le categorie del livello: **Gemme** e **Incantesimi** al Livello 1; **Gemme**, **Reliquie** e **Incantesimi** al Livello 4;
  nessuna al 2 e al 3 (la barra non si vede e si mostra tutto il livello). Cambiando livello si sceglie la prima categoria del livello nuovo.
- Le carte sono in una **griglia a due colonne**, in ordine alfabetico. I filtri sono ricerca, Box e stella; i Tesori non hanno meccaniche né costo.

### Nemesi

Le carte **generiche** del mazzo nemesi. Nella barra in basso ci sono tre schede: **Carte Base**, **Carte Base Potenziate** e **Nemesis** (vuota, senza filtri).

- Entrano solo le carte Basic (Base) o Upgraded (Potenziate) del mazzo nemesi, di Tier 1, 2 o 3 e di tipo Attack, Minion o Power.
- **Filtri**: ricerca, **Tipologia** (Attack, Minion, Power, anche più d'uno, con tag colorati), **Tier** (uno solo; "Tutti" di base), stella e Box.
  Passando da Carte Base a Carte Base Potenziate i filtri restano scelti, e ogni scheda ricorda a che punto eri scorrendo.
- **Le carte** sono in caroselli, uno per Tier (con il titolo TIER n in oro); con un Tier solo scelto diventano una griglia a due colonne.

### Preferiti

Una griglia a due colonne con **tutte** le carte con la stella: Mercato, Tesori e Nemesi insieme, con il numero delle carte in cima. Si filtrano con
ricerca, **Sezione** (una o più), Box, Meccaniche e Costo. Meccaniche e Costo non esistono per Tesori e Nemesi: se ne scegli una, quelle carte non compaiono.
Senza preferiti si vede una stella vuota con un messaggio.

La **stella** si mette toccando l'angolo della carta o dentro lo zoom: è la stessa preferita, e tutte le stelle si aggiornano subito.

## Da dove arrivano i dati

La Biblioteca non ha dati suoi: legge i file JSON dell'app, che nascono dal DataBase (vedi [file 01](01-il-progetto.md)).

| File (in `public/`) | Cosa contiene | Per quale sezione | Quando si legge |
|---|---|---|---|
| `cards_nemesis.json` | le carte del mazzo nemesi (anche quelle di gioco) | Nemesi, e le carte nemesi dei Preferiti | all'avvio dell'app, già nel catalogo (`catalogo.allCards`) |
| `cards_supply.json` | le carte del Mercato (Supply) | Mercato, Preferiti | alla prima apertura della Biblioteca |
| `cards_treasure.json` | i Tesori con il livello | Tesori, Preferiti | alla prima apertura, in una lettura a parte |
| `mechanics.json` | le meccaniche, con il nome nell'app | menu e tag delle Meccaniche | alla prima apertura, insieme alle carte Supply |
| `products.json` | i nomi delle scatole (espansioni) | elenco del filtro Box | all'avvio, nel catalogo (`catalogo.products`) |
| `nemeses.json` | le schede di 73 nemesi: vita, regole, plancia, token, carte, ritratto | la futura scheda Nemesis | **non ancora letto**: si leggerà all'apertura della scheda |
| `mages.json` | le schede di 104 maghi: CR, plancia, varchi, abilità, mano e mazzo iniziali, carte | la futura scheda Nemesis | **non ancora letto**, come `nemeses.json` |

**Le schede di nemesi e maghi (per la scheda Nemesis, ancora da fare).** `nemeses.json` e `mages.json` ci sono già in `public/` ma nessuna schermata li usa:
la regola della Biblioteca vale anche per loro (si leggeranno all'apertura della scheda, non all'avvio, e passano dai controlli
`checkSchedeNemesi` e `checkSchedeMaghi`). Ogni carta di `cards_nemesis.json`, `cards_supply.json` e `cards_treasure.json` ha il campo `uid`
(lo stesso del DataBase): è il filo che lega le schede alle carte, perché i testi hanno i segni `{carta:uid}`, `{token:uid}`, `{mat:uid}` e le liste
`cards` delle nemesi puntano alle carte che l'app ha già. Le immagini nuove (plance, varchi, token, ritratti, carte dei maghi) ci sono solo per
le scatole della collezione; per le altre i campi immagine sono `null`.

```mermaid
flowchart LR
    DB["DataBase<br/>nemeses.json, mages.json<br/>NEMESIS/SUPPLY/TREASURE_CARDS.xlsx (colonna UID)"] --> P["tools/import-db.py<br/>il ponte"]
    P --> J["public/nemeses.json, mages.json<br/>uid in cards_nemesis, cards_supply, cards_treasure"]
    P --> I["public/Data/ e thumbs/<br/>Nemesis/…/Mat, Tokens, Portrait<br/>Mages/…/Cards, Mat, Breaches, Tokens, Portrait"]
    J -. "controllo.ts<br/>checkSchedeNemesi, checkSchedeMaghi" .-> S["scheda Nemesis<br/>(da progettare, legge all'apertura)"]
    I -.-> S
```

Le carte Supply, i Tesori e le meccaniche si leggono **una volta sola** e restano in memoria: nel frattempo si vede "Caricamento…", e se la
lettura fallisce un messaggio di errore (la volta dopo si riprova). Le meccaniche sono più "tolleranti": se mancano, il filtro Meccaniche resta
senza voci e basta. Ogni file passa da un controllo (`dati/controllo.ts`) che segnala in console i problemi senza fermare l'app.

## Cosa ricorda l'app (localStorage)

| Cosa | Chiave nel browser | Quando si salva |
|---|---|---|
| filtro Box globale (lista di scatole) | `aeonsend-app-0.2-library-box` | a ogni cambio, **solo** se aperta dal menu principale |
| categoria del Mercato (Gemme, Reliquie, Incantesimi) | `aeonsend-app-0.2-library` | quando la cambi |
| carte preferite (lista di chiavi) | `aeonsend-app-0.2-library-favorites` | a ogni stella messa o tolta |

Tutto il resto (ricerca, meccaniche, costi, tipologia, Tier, stella "solo preferite", livello dei Tesori, scheda scelta) **vale finché la Biblioteca è
aperta**: alla prossima apertura si riparte da zero. Se il browser nega lo storage (navigazione privata, memoria piena) l'app non dà errore: la scelta
vale per quell'apertura e basta. Le **preferite** sono salvate come chiavi `sezione|tipo|scatola|id` (`chiaveCarta()`), perché l'id da solo non basta: la
stessa carta può esserci in più scatole. Cancellare la partita salvata dal menu iniziale **non** tocca niente di tutto questo.

## Dentro il codice: file e funzioni

Il codice della Biblioteca sta in due posti: in `ui/finestre/` (livello 4: tutto ciò che disegna e ascolta i tocchi) e in `regole/` (livello 0: le
regole pure, senza pagina web, che si provano con i test). Il diagramma mostra chi chiama chi: le frecce vanno da chi usa a chi viene usato.

```mermaid
flowchart TD
    subgraph UI["ui/finestre/ · livello 4"]
        BIB["biblioteca.ts<br/>openLibrary: stato, tendina, barre,<br/>disegnaTutto: disegnaFiltri, disegnaAttivi,<br/>disegnaCorpo, disegnaTesori, disegnaPreferite, disegnaNemesi"]
        DAT["biblioteca-dati.ts<br/>caricaCarte, caricaMeccaniche, caricaTesori<br/>leggiBoxGlobali, salvaBoxGlobali<br/>leggiPreferenze, salvaPreferenze"]
        FIL["biblioteca-filtri.ts<br/>creaMenuFiltro, creaChip"]
        BOX["biblioteca-box.ts<br/>creaAlberoBox: wave, rami, Select all"]
        CAR["biblioteca-carte.ts<br/>voceCarta: carta, tag, stella"]
        ZOO["biblioteca-zoom.ts<br/>apriZoomCarta"]
        STE["biblioteca-stella.ts<br/>bottoneStella, aggiornaStelle"]
        PRE["biblioteca-preferiti.ts<br/>preferite, alternaPreferita, ascoltaPreferite"]
    end
    subgraph REG["regole/ · livello 0"]
        RB["biblioteca.ts<br/>filtra, raggruppaPerCosto, chiaveCarta,<br/>meccanicheConTipi, leggiPreferiti,<br/>boxGlobaliSalvati, boxInizialiBiblioteca,<br/>leggiPreferenzeBiblioteca"]
        RN["biblioteca-nemesi.ts<br/>filtraNemesi, raggruppaPerTier"]
        RW["biblioteca-box.ts<br/>raggruppaPerWave, contaSceltiWave, selezionaWave"]
        RT["tesori.ts<br/>categorieTesoro, filtraTesori"]
    end
    JSON["dati/dati.ts e dati/controllo.ts<br/>loadJson, checkSupplyCards, checkTreasureCards, checkMechanics"]
    LS[("localStorage")]
    BIB --> DAT
    BIB --> FIL
    FIL --> BOX
    BOX --> RW
    BIB --> CAR
    BIB --> ZOO
    BIB --> PRE
    BIB --> RB
    BIB --> RN
    BIB --> RT
    CAR --> STE
    ZOO --> STE
    STE --> PRE
    DAT --> JSON
    DAT --> RB
    DAT --> LS
    PRE --> RB
    PRE --> LS
    RN --> RB
    RT --> RB
```

Passo per passo:

1. **`ui/finestre/biblioteca.ts`** è il centro: `openLibrary()` crea lo strato, tiene lo **stato di questa apertura** (sezione, ricerca, Box,
   meccaniche, costi, tipologie, Tier, livello...) e costruisce testata, barra dei filtri, chip e barre in basso. Il file è lungo (oltre 500
   righe) apposta: tutti i disegni condividono quello stato e dividerli vorrebbe dire passarselo.
2. **`disegnaTutto()`** ridisegna in ordine: i filtri (cosa è acceso, cosa è nascosto in questa sezione), la barra delle categorie dei Tesori, i chip
   e infine il corpo. `disegnaCorpo()` sceglie il disegno giusto: il Mercato (nella stessa funzione), `disegnaTesori()`, `disegnaPreferite()`,
   `disegnaNemesi()`. Ogni tocco su un filtro cambia lo stato e richiama `disegnaTutto()`.
3. **`regole/biblioteca.ts`** decide *quali* carte mostrare nel Mercato (`filtra()`), come raggrupparle (`raggruppaPerCosto()`, fasce di costo, "8+"),
   quali meccaniche offrire (`meccanicheConTipi()`), la chiave di una carta preferita (`chiaveCarta()`) e come leggere dal testo salvato le preferenze,
   il Box (`boxGlobaliSalvati()`, `boxInizialiBiblioteca()`) e i preferiti (`leggiPreferiti()`). `regole/tesori.ts` e `regole/biblioteca-nemesi.ts` fanno lo stesso per i Tesori
   (`categorieTesoro()`, `filtraTesori()`) e per le carte generiche (`filtraNemesi()`, `raggruppaPerTier()`); riusano da `regole/biblioteca.ts` la chiave e la
   ricerca senza accenti. Sono provate in `tests/biblioteca.test.ts`, `tests/tesori.test.ts` e `tests/biblioteca-nemesi.test.ts`.
4. **`ui/finestre/biblioteca-dati.ts`** è l'unico che parla con il browser per i dati: legge i JSON (una volta sola, con `loadJson()` e i controlli),
   aggiunge il percorso delle immagini e scrive e legge `localStorage` (categoria, Box). Le funzioni di lettura passano il testo salvato a quelle
   pure di `regole/biblioteca.ts`, che lo ripuliscono.
5. **`ui/finestre/biblioteca-filtri.ts`** costruisce i pezzi della barra dei filtri: il box con icona e freccia, il menu a selezione multipla (le scelte sono una
   *bozza*: valgono solo con "Applica"; un tocco fuori o Esc chiudono senza applicare) e il chip di un filtro attivo. Per il Box (`albero: true`) l'elenco lo disegna **`src/ui/finestre/biblioteca-box.ts`** (`creaAlberoBox()`): raggruppa i codici di
   `products.json` per wave con `raggruppaPerWave()` di `src/regole/biblioteca-box.ts` (`"4"` è la scatola, `"4.1"` una sua espansione: l'appartenenza viene
   dai dati, nessun elenco scritto a mano), lavora sulla stessa bozza del menu e ridisegna conteggi, colori e Select all a ogni tocco. Le wave chiuse
   dall'utente restano chiuse finché la Biblioteca è aperta. Prova: `tests/biblioteca-box-wave.test.ts`.
6. **`ui/finestre/biblioteca-carte.ts`** disegna una carta (miniatura, box, tag delle meccaniche, stella) e `ui/finestre/biblioteca-zoom.ts` lo zoom. Tutte le stelle passano da
   **`ui/finestre/biblioteca-stella.ts`** e da **`ui/finestre/biblioteca-preferiti.ts`**, l'unico posto che conosce i preferiti: `alternaPreferita()` aggiunge o toglie la
   chiave, salva e **avvisa chi ascolta** (`ascoltaPreferite()`), così carta, zoom e griglia dei Preferiti restano allineati.

## Per approfondire

- Prima: [11 · Glossario](11-glossario.md) (le parole della Biblioteca e della Preparazione). Dove nasce la Preparazione: [06 · La schermata della partita](06-schermata-partita.md).
- I file uno per uno: [src/ui/finestre/README.md](../src/ui/finestre/README.md) e [src/regole/README.md](../src/regole/README.md).
- Il formato dei file JSON: [src/dati/README.md](../src/dati/README.md).
