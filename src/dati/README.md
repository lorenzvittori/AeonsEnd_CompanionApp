# src/dati/

Caricamento dei dati e uso della rete. Livello 1: importa da `tipi/`, `regole/` e `stato/`, mai da `ui/`.

## File
- `dati.ts`: lettura dei JSON di `public/` (senza cache del browser, il contenuto è `unknown`), caso del browser
  (`shuffle`), battaglia della nemesi.
- `schede-nemesi.ts`: `caricaSchedeNemesi()` legge `nemeses.json` (solo quando serve, alla Configurazione della Nuova partita), lo controlla e lo tiene in memoria; `schedeNemesiLette()` lo dà se già letto.
- `controllo.ts` (controlla anche, nei test, `nemeses.json` e `mages.json` della Biblioteca): controllo dei JSON all'avvio (chiamato da `avvio.ts`): campi obbligatori, tipi, valori ammessi. Una carta o
  una nemesi sbagliata si scarta con `console.error("Dati non validi: ...")` (id e campo); un file con la forma sbagliata, o un
  `deck-setup.json` sbagliato, ferma l'avvio. I messaggi sono in italiano, solo per la console.
- `collezione.ts`: la collezione (wave e prodotti posseduti, salvata nel browser), nemesi giocabili, `waveLabel` (cifre romane
  + nome in `products.json`). `COLLECTION_WAVES`: sono selezionabili le wave 1, 2, 4 e 5; i prodotti delle altre già
  salvati si tolgono all'avvio (`loadCollection`). Le chiavi del formato vecchio ("4 - The New Age|Shattered Dreams") si
  convertono nei codici ("4.1") e si risalvano (`convertCollectionKey`). Collezione vuota = Nuova partita non disponibile.
- `rete.ts`: schermo sempre acceso (Screen Wake Lock, `keepScreenOn`: all'avvio, al ritorno in primo piano, al primo tocco),
  registrazione del service worker `public/sw.js`, immagini delle carte del mazzo scaricate all'inizio o alla ripresa
  (`prefetchDeckImages`, non con "Risparmio dati").

## Formato dei dati (in `public/`, generati da `tools/import-db.py`: non si modificano a mano)
- `cards_nemesis.json`: `id` (testo del DataBase, es. `"NA-1b-02"`: solo identificatore, mai nei nomi dei file), `name`, `boxCode`
  (prodotto: `"1"`, `"4"`, `"4.2"`), `category`, `nemesis` (solo Specific), `tier` (0…8, `"9+"`, null), `inNemesisDeck` (solo
  queste entrano nel mazzo), `type` (Attack | Power | Minion), `subType`, `hp`, `hpVariable`, `shield`, `powerTokens`,
  `quantity`, `removalCost` (Æ per scartare il potere), `removable`, `image` (`Data/Nemesis/<CodeBox>_<BoxName>/.../Tier_N/<Nome>.webp`, es. `Data/Nemesis/1_Aeons_End_Core_Box/...`).
  `effect` (testo intero, usato dalla ricerca della biblioteca), `toDiscardSpend` (X di "TO DISCARD: Spend X Æ", null se assente).
- `cards_supply.json` e `cards_treasure.json` (per la biblioteca: **non si leggono all'avvio**, li controlla `controllo.ts` nei
  test): `id` (copiato dal DataBase così com'è, es. `"[AE055, AE061]"`), `name`, `boxCode`, `box` (scatola grande, colonna Box,
  es. `"The New Age"`), `miniExpansion` (colonna MiniExpansion, es. `"Shattered Dreams"`; null se è della scatola grande), `type`
  (supply: Gem | Relic | Spell; tesori: Treasured Gem | Treasured Spell | Treasured Relic | Treasure Level 1-3), `level` (solo tesori:
  1 per i Treasured, N per "Treasure Level N"), `cost` (numero in Æ; nei tesori può essere null), `mechanics` (elenco di testi: la
  colonna Mechanics divisa su `;`, es. `["Pulse Token", "Recall"]`; `[]` se nessuna), `effect` (testo, a capo con `\n`), `image`
  (`Data/Supply/<CodeBox>_<BoxName>/<Gem | Relic | Spell>/<Nome>.webp`, tesori: `Data/Treasure/<CodeBox>_<BoxName>/Level_N/<Nome>.webp`,
  es. `Data/Supply/1.1_The_Depths/Gem/...`), `thumb` (stesso percorso sotto `thumbs/`). Entrano solo le carte con l'immagine.
  `controllo.ts` verifica che la cartella della scatola cominci con `boxCode_`.
- Tutti e tre i file delle carte hanno `box`, `miniExpansion`, `boxCode` coerenti con `products.json` (la mini espansione, o la
  scatola grande, dà il nome del prodotto di `boxCode`); le incoerenze del DataBase vanno nelle segnalazioni dello script.
  Le nemesi non hanno la colonna Mechanics: `mechanics` è sempre `[]` in `cards_nemesis.json`.
- `uid` (in `cards_nemesis.json`, `cards_supply.json`, `cards_treasure.json`): la chiave del DataBase della carta (`"The Depths|page:Night Raid"`),
  unica tra tutte le carte. Collega le carte a `nemeses.json` e `mages.json`.
- `nemeses.json` (73 nemesi) e `mages.json` (104 maghi), per la futura scheda Nemesis della Biblioteca: **non si leggono all'avvio** (si leggeranno
  all'apertura della scheda); li controllano `checkSchedeNemesi` e `checkSchedeMaghi` (campi, uid unici, immagini nella cartella giusta con la
  miniatura corrispondente) nei test. Stessa struttura del DataBase, con questi cambi: i percorsi sono quelli dell'app, `expansion` è `miniExpansion`,
  `boxCode` è `null` se il DataBase non lo ha, e ogni immagine ha la sua miniatura (`thumb`, `thumbBack`, `portraitThumb`).
  - Nemesi: `uid`, `name`, `box`, `miniExpansion`, `boxCode`, `life`, `lifeVariable`, `difficulty`, `battles`, `unleash`, `increasedDifficulty`,
    `rules`, `setup`, `portrait`, `mat` (`{ uid, image, imageBack }` con le miniature), `mats` (mat in più: tracciati, plance), `tokens`
    (`{ uid, name, quantity, image }`), `cards` (`{ uid, id, name, tier, section, campaign, image }`: **le stesse immagini di `cards_nemesis.json`**,
    trovate per `uid`), `expeditionModifiers`, `errata`, `rulings`.
  - Maghi: `uid`, `name`, `title`, `box`, `miniExpansion`, `boxCode`, `complexity` (CR), `portrait`, `mat`, `breaches` (posizioni dei varchi di partenza),
    `uniqueBreaches` (varchi unici: `image` = lato aperto, `imageBack` = chiuso), `ability`, `rules`, `startingHand` e `startingDeck`
    (`{ uid, name, quantity }`), `cards` (carte proprie del mago, con immagini nuove in `Data/Mages/`), `tokens`, `errata`, `rulings`.
  - **Segni nei testi:** `{carta:uid}`, `{token:uid}`, `{mat:uid}` (il `uid` si cerca nelle carte dell'app o nelle voci dei due file) e `**grassetto**`.
    Un testo mancante è `null`.
  - **Immagini solo per le scatole della collezione** (wave 1, 2, 4, 5): per le altre i campi immagine sono `null`, ma i dati ci sono.
  - **Cose aperte (orfani):** Crystal e Spark (mano e mazzo iniziale dei maghi) sono carte base comuni che nessun JSON dell'app ha: restano citate
    senza immagine e senza collegamento (non si importano). Rip, Help! (Into The Wild), Entwined Amethyst (Outcasts) e Mazra's Studies (The
    Ancients) sono carte uniche di maghi che i testi citano ma che il DataBase non mette tra le `cards` del mago: nessuna immagine. Nel DataBase
    anche `complexity` null per molti maghi, token senza uid, uid null in mano e mazzo, e `boxCode` vuoto per Kusiciele Okazji, Szalony
    Kotokronikarz e Xae (nessuna immagine): non corretti nell'app.
- `mechanics.json`: le meccaniche delle carte **supply** del DataBase (tutte le righe, anche senza immagine), in ordine alfabetico
  del nome nell'app. Ogni voce: `name` (il nome nell'app, quello che hanno le carte in `cards_supply.json`), `dbName` (il nome nel
  DataBase: uguale a `name` tranne per i rinomini), `it` (nome italiano, ancora `null`), `cards` (quante carte di `cards_supply.json`
  la hanno, cioè quelle entrate nell'app; `0` se nessuna), es. `{"name": "Dual Breach", "dbName": "Dual Breach Spell", "it": null,
  "cards": 2}`. Non letto all'avvio: la Biblioteca lo legge alla prima apertura insieme alle carte, e il suo filtro per meccanica
  (solo le voci con `cards` > 0) sparisce se il file manca o è rotto. Le meccaniche dei tesori non sono qui (sono in `cards_treasure.json`).
- I **rinomini** delle meccaniche (lato app, il DataBase non si tocca): la tabella `RINOMINI_MECCANICHE` in cima a
  `tools/import-db.py`, nome del DataBase → nome nell'app. Si applica alla colonna Mechanics di tutte le carte che il ponte scrive e a
  `mechanics.json`. Per aggiungere una voce: una riga nella tabella, poi rilanciare il ponte. Una voce che non trova nessuna riga del
  DataBase va nelle segnalazioni dello script.
- `products.json`: `{ codice: nome }` (`"4": "The New Age"`, `"4.1": "Shattered Dreams"`). Il codice senza punto è la
  scatola base della wave; la wave è la parte prima del punto (`waveOfCode`).
- `nemesis.json`: `name`, `boxCode` (null per le Promo, mai giocabili), `waveOrder`, `battle`, `flagBattle5`, `life` (vita
  iniziale, solo le 14 giocabili), `owned` (non più usato). `deck-setup.json`: tabella del Nemesis Deck Setup.
- Immagini: `Data/Nemesis/...` (WebP q90, max 1640px), `thumbs/Nemesis/...` (264×369, stesso albero con `thumbs/` al posto di
  `Data/`), `Assets/nemesis/` (`<slug>.webp`, `-back`, `-portrait`, `nemesis-art.json`), `Assets/ui/` (dorsi in `backs/`
  con `-thumb`, sfondi in `decor/`, Gravehold in `gravehold/`, carte e token dei turni, icone).

- Nemesi giocabili (14): The New Age (Maggoth 45, Arachnos 70, Ageless Walker 80, Fenrix 60 della scatola base; The Wailing 50, The Wanderer 40,
  Necroswarm 70 mini espansioni) e wave 1 (Rageborne 70, Crooked Mask 70, Horde-Crone 60, Blight Lord 70, Wayward One 60, Carapace Queen 60,
  Prince of Gluttons 70; gli ultimi due hanno un minion a vita variabile). Il numero è la vita iniziale (`life`).
- I dorsi in `Assets/ui/backs/` sono 20 più quello predefinito (`decor/card-back-logo.webp`); le carte dei turni in `Assets/ui/turn-cards/<carta>.webp`
  (p1…p4, p12, p34, nemesis, wild, back; 252×352) e i token dei giocatori in `Assets/ui/turn-tokens/pN.webp` e quello della nemesi in `Assets/ui/turn-tokens/N.webp` (232×232).

## Da sapere prima di modificare
- Un'immagine già pubblicata sostituita con lo **stesso nome**: i telefoni tengono la vecchia; si cambia `MEDIA_CACHE` in
  `public/sw.js` (oggi `ae-media-v2`). Codice e dati: prima la rete, poi l'ultima copia; immagini e font: prima la copia.
- Il Core Set non ha Upgraded: con la sola wave 1, dalla battaglia 2 il mazzo è più corto di `deck-setup.json` (domanda aperta).
- Prova: `tests/dati-json.test.ts` passa `controllo.ts` sui veri `public/*.json`.
