// regole/codice-partita.ts: codifica e decodifica compatta della partita (Impostazioni + Fotografia)
// Oltre 500 righe: contiene codifica e decodifica v1 di tutte le sezioni dello stato in un solo file coeso.
// in stringa Base85 sicura per copia-incolla e QR Code, con versione esplicita del formato e CRC-16.
// ATTENZIONE: ogni modifica ai campi di Impostazioni/Fotografia o al formato richiede di aggiornare
// CODEC_VERSION (mantenendo i decoder precedenti per retrocompatibilita).
// Riceve Fotografia, Impostazioni, DatiCodifica o la stringa Base85; non modifica cio' che riceve.
// Dipende da: regole/codice-partita-math.ts, regole/nuova-partita-mazzo.ts, regole/nemesi-ammesse.ts,
// regole/mazzo-turni.ts, tipi/.
// Usato da: test in tests/codice-partita.test.ts (e futura UI di condivisione).

import {
  binomiale, combinadicsDecode, combinadicsEncode, crc16BigInt, fattoriale, fromBase85, lehmerDecode,
  lehmerEncode, LettoreHorner, ScrittoreHorner, toBase85
} from './codice-partita-math.ts';
import { emptyPairNext } from './mazzo-turni.ts';
import { battagliaEffettiva } from './nemesi-ammesse.ts';
import { composizioneMazzo, poolGeneriche, specificDellaNemesi } from './nuova-partita-mazzo.ts';
import type { Carta, CodiceProdotto, DeckSetup, Prodotti, SchedaNemesi } from '../tipi/dati.ts';
import type {
  CartaTurno, Giocatore, GruppoStatistiche, Impostazioni, MinionUcciso,
  Statistiche, StatisticheMago, TurnoStoria
} from '../tipi/partita.ts';
import type { Fotografia, MazzoTurniFotografia, VoceFotografia } from '../tipi/salvataggio.ts';

// Incrementare ad ogni cambio del formato binario o aggiunta di nuovi campi/dinamiche allo stato
export const CODEC_VERSION = 1;
const VERSION_BASE = 16;

const TIERS = [1, 2, 3] as const;
const GIOCATORI: readonly Giocatore[] = ['p1', 'p2', 'p3', 'p4'];
const CARTE_TURNO: readonly CartaTurno[] = ['p1', 'p2', 'p3', 'p4', 'wild', 'p12', 'p34', 'nemesis'];
const GRUPPI_STATS: readonly GruppoStatistiche[] = [
  'minionsKilled', 'powersPaid', 'powersResolved', 'attacksResolved'
];

// Dati statici del catalogo necessari per mappare gli indici in modo deterministico
export interface DatiCodifica {
  readonly cards: readonly Carta[];
  readonly nemeses: readonly SchedaNemesi[];
  readonly products: Prodotti;
  readonly deckSetup: DeckSetup;
}

export interface OpzioniCodifica {
  readonly pairMode?: boolean;
}

export interface RisultatoDecodifica {
  readonly version: number;
  readonly settings: Impostazioni;
  readonly state: Fotografia;
  readonly pairMode: boolean;
}

interface IndiceCatalogo {
  readonly cardsSorted: Carta[];
  readonly cardIndexById: Map<string, number>;
  readonly cardById: Map<string, Carta>;
  readonly nemesesSorted: SchedaNemesi[];
  readonly nemesisIndexByUid: Map<string, number>;
  readonly productsSorted: CodiceProdotto[];
  readonly productIndexByCode: Map<CodiceProdotto, number>;
}

function creaIndice(dati: DatiCodifica): IndiceCatalogo {
  const cardsSorted = [...dati.cards].sort((a, b) => a.id.localeCompare(b.id));
  const cardIndexById = new Map<string, number>();
  const cardById = new Map<string, Carta>();
  cardsSorted.forEach((c, i) => {
    cardIndexById.set(c.id, i);
    cardById.set(c.id, c);
  });
  const nemesesSorted = [...dati.nemeses].sort((a, b) => a.uid.localeCompare(b.uid));
  const nemesisIndexByUid = new Map<string, number>();
  nemesesSorted.forEach((n, i) => nemesisIndexByUid.set(n.uid, i));
  const productsSorted = Object.keys(dati.products).sort();
  const productIndexByCode = new Map<CodiceProdotto, number>();
  productsSorted.forEach((p, i) => productIndexByCode.set(p, i));
  return { cardsSorted, cardIndexById, cardById, nemesesSorted, nemesisIndexByUid, productsSorted, productIndexByCode };
}

// --- Codifica ---

export function codificaPartita(
  foto: Fotografia,
  impostazioni: Impostazioni,
  dati: DatiCodifica,
  opz: OpzioniCodifica = {}
): string {
  const idx = creaIndice(dati);
  const w = new ScrittoreHorner();

  w.push(CODEC_VERSION, VERSION_BASE);
  scriviImpostazioni(w, impostazioni, !!opz.pairMode, idx);

  const nemesi = idx.nemesesSorted[idx.nemesisIndexByUid.get(impostazioni.nemesisUid) ?? -1];
  const piano = nemesi ? preparaPianoCombinatorio(foto, impostazioni, nemesi, dati, idx) : null;

  if (piano) {
    w.pushBool(true);
    scriviCarteCombinatorie(w, foto, piano, idx);
  } else {
    w.pushBool(false);
    scriviCarteGeneriche(w, foto, idx);
  }

  scriviStatoCoda(w, foto.queue, idx);
  scriviScalari(w, foto);
  scriviMazzoTurni(w, foto.turnOrder);
  scriviStatistiche(w, foto.stats, foto.discard, idx);

  const payload = w.impacchetta();
  const crc = BigInt(crc16BigInt(payload));
  return toBase85((payload << 16n) | crc);
}

export function decodificaPartita(codice: string, dati: DatiCodifica): RisultatoDecodifica {
  const idx = creaIndice(dati);
  const raw = fromBase85(codice);
  const crcLetto = Number(raw & 0xffffn);
  const payload = raw >> 16n;
  if (crcLetto !== crc16BigInt(payload)) {
    throw new Error('Checksum del codice non valido');
  }

  const r = new LettoreHorner(payload);
  const version = r.pop(VERSION_BASE);
  if (version !== CODEC_VERSION) {
    throw new Error(`Versione codice non supportata: ${version}`);
  }
  return decodificaV1(r, dati, idx, version);
}

// --- Impostazioni ---

function scriviImpostazioni(w: ScrittoreHorner, imp: Impostazioni, pairMode: boolean, idx: IndiceCatalogo): void {
  w.push(imp.players - 1, 4);
  w.pushBool(imp.mode === 'expedition');
  if (imp.mode === 'expedition') w.push((imp.battle ?? 1) - 1, 4);

  const nemIdx = idx.nemesisIndexByUid.get(imp.nemesisUid);
  if (nemIdx === undefined) throw new Error('Nemesi sconosciuta: ' + imp.nemesisUid);
  w.push(nemIdx, idx.nemesesSorted.length);

  let mask = 0n;
  for (const code of imp.boxPartita) {
    const pIdx = idx.productIndexByCode.get(code);
    if (pIdx !== undefined) mask |= 1n << BigInt(pIdx);
  }
  w.push(mask, 1n << BigInt(idx.productsSorted.length));
  w.pushBool(imp.moduli.nemesisDeck);
  w.pushBool(imp.moduli.turnOrder);
  w.pushBool(imp.moduli.lifeCounters);
  w.pushBool(pairMode);
}

function leggiImpostazioni(
  r: LettoreHorner,
  idx: IndiceCatalogo
): { imp: Impostazioni; pairMode: boolean; nemesi: SchedaNemesi } {
  const players = r.pop(4) + 1;
  const mode = r.popBool() ? 'expedition' : 'standard';
  const battle = mode === 'expedition' ? r.pop(4) + 1 : null;
  const nemesi = idx.nemesesSorted[r.pop(idx.nemesesSorted.length)];
  const mask = r.popBig(1n << BigInt(idx.productsSorted.length));
  const boxPartita: CodiceProdotto[] = [];
  for (let i = 0; i < idx.productsSorted.length; i++) {
    if ((mask & (1n << BigInt(i))) !== 0n) boxPartita.push(idx.productsSorted[i]);
  }
  const moduli = { nemesisDeck: r.popBool(), turnOrder: r.popBool(), lifeCounters: r.popBool() };
  const pairMode = r.popBool();
  return {
    imp: { players, nemesis: nemesi.name, nemesisUid: nemesi.uid, mode, battle, boxPartita, moduli },
    pairMode,
    nemesi
  };
}

// --- Carte (Combinatorio per Tier / Fallback generico) ---

interface PianoCombinatorioTier {
  readonly tier: 1 | 2 | 3;
  readonly poolBasic: Carta[];
  readonly poolUpg: Carta[];
  readonly scelteBasic: number[];
  readonly scelteUpg: number[];
  readonly perm: number[];
  readonly nDeck: number;
  readonly nQueue: number;
}

function preparaPianoCombinatorio(
  foto: Fotografia,
  imp: Impostazioni,
  nemesi: SchedaNemesi,
  dati: DatiCodifica,
  idx: IndiceCatalogo
): PianoCombinatorioTier[] | null {
  const boxSet = new Set(imp.boxPartita);
  const { riga, plan } = composizioneMazzo(
    { cards: idx.cardsSorted, deckSetup: dati.deckSetup },
    nemesi,
    { players: imp.players, mode: imp.mode, boxPartita: boxSet }
  );
  if (!riga) return null;
  if (imp.mode === 'expedition' && imp.battle !== battagliaEffettiva(nemesi, imp.mode)) return null;

  let ultimoTier = 3;
  for (const id of foto.deck) {
    const c = idx.cardById.get(id);
    if (!c || typeof c.tier !== 'number' || c.tier < 1 || c.tier > 3 || c.tier > ultimoTier) return null;
    ultimoTier = c.tier;
  }
  const tutte = [...foto.deck, ...foto.queue.map(q => q.id), ...foto.discard];
  if (new Set(tutte).size !== tutte.length) return null;

  const piani: PianoCombinatorioTier[] = [];
  for (const tier of TIERS) {
    const poolBasic = poolGeneriche(idx.cardsSorted, boxSet, 'Basic', tier);
    const poolUpg = poolGeneriche(idx.cardsSorted, boxSet, 'Upgraded', tier);
    const spec = specificDellaNemesi(idx.cardsSorted, nemesi, tier);
    const kBas = plan.find(p => p.tier === tier && p.kind === 'basic')?.count ?? 0;
    const kUpg = plan.find(p => p.tier === tier && p.kind === 'upgraded')?.count ?? 0;

    const deckT = foto.deck.filter(id => idx.cardById.get(id)?.tier === tier);
    const queueT = foto.queue.map(q => q.id).filter(id => idx.cardById.get(id)?.tier === tier);
    const discT = foto.discard.filter(id => idx.cardById.get(id)?.tier === tier);
    const uniteT = [...deckT, ...queueT, ...discT];
    if (uniteT.length !== kBas + kUpg + spec.length) return null;

    const mapBasic = new Map(poolBasic.map((c, i) => [c.id, i]));
    const mapUpg = new Map(poolUpg.map((c, i) => [c.id, i]));
    const setSpec = new Set(spec.map(c => c.id));
    const scelteBasic: number[] = [];
    const scelteUpg: number[] = [];
    let trovateSpec = 0;

    for (const id of uniteT) {
      if (setSpec.has(id)) trovateSpec++;
      else if (mapBasic.has(id)) scelteBasic.push(mapBasic.get(id)!);
      else if (mapUpg.has(id)) scelteUpg.push(mapUpg.get(id)!);
      else return null;
    }
    if (trovateSpec !== spec.length || scelteBasic.length !== kBas || scelteUpg.length !== kUpg) return null;

    scelteBasic.sort((a, b) => a - b);
    scelteUpg.sort((a, b) => a - b);
    const canoniche = [
      ...scelteBasic.map(i => poolBasic[i].id),
      ...scelteUpg.map(i => poolUpg[i].id),
      ...spec.map(c => c.id)
    ];
    const posCanonica = new Map(canoniche.map((id, i) => [id, i]));
    piani.push({
      tier, poolBasic, poolUpg, scelteBasic, scelteUpg,
      perm: uniteT.map(id => posCanonica.get(id)!),
      nDeck: deckT.length, nQueue: queueT.length
    });
  }
  return piani;
}

function scriviCarteCombinatorie(
  w: ScrittoreHorner,
  foto: Fotografia,
  piani: readonly PianoCombinatorioTier[],
  idx: IndiceCatalogo
): void {
  for (const p of piani) {
    const nTot = p.perm.length;
    if (p.scelteBasic.length > 0 && p.scelteBasic.length < p.poolBasic.length) {
      w.push(combinadicsEncode(p.scelteBasic), binomiale(p.poolBasic.length, p.scelteBasic.length));
    }
    if (p.scelteUpg.length > 0 && p.scelteUpg.length < p.poolUpg.length) {
      w.push(combinadicsEncode(p.scelteUpg), binomiale(p.poolUpg.length, p.scelteUpg.length));
    }
    if (nTot > 1) w.push(lehmerEncode(p.perm), fattoriale(nTot));
    w.push(p.nDeck, nTot + 1);
    w.push(p.nQueue, nTot - p.nDeck + 1);
  }
  scriviInterleavingTier(w, foto.queue.map(q => q.id), piani.map(p => p.nQueue), idx);
  scriviInterleavingTier(w, foto.discard, piani.map(p => p.perm.length - p.nDeck - p.nQueue), idx);
}

function scriviInterleavingTier(
  w: ScrittoreHorner,
  ids: readonly string[],
  residuiInit: readonly number[],
  idx: IndiceCatalogo
): void {
  const rem = [...residuiInit];
  for (const id of ids) {
    const attivi: number[] = [];
    for (let t = 0; t < 3; t++) if (rem[t] > 0) attivi.push(t);
    const tierIdx = (Number(idx.cardById.get(id)?.tier) || 1) - 1;
    if (attivi.length > 1) w.push(attivi.indexOf(tierIdx), attivi.length);
    rem[tierIdx]--;
  }
}

function leggiCarteCombinatorie(
  r: LettoreHorner,
  imp: Impostazioni,
  nemesi: SchedaNemesi,
  dati: DatiCodifica,
  idx: IndiceCatalogo
): { deck: string[]; queueIds: string[]; discard: string[] } {
  const boxSet = new Set(imp.boxPartita);
  const { plan } = composizioneMazzo(
    { cards: idx.cardsSorted, deckSetup: dati.deckSetup },
    nemesi,
    { players: imp.players, mode: imp.mode, boxPartita: boxSet }
  );

  const deckPerTier: Record<number, string[]> = { 1: [], 2: [], 3: [] };
  const queuePerTier: Record<number, string[]> = { 1: [], 2: [], 3: [] };
  const discPerTier: Record<number, string[]> = { 1: [], 2: [], 3: [] };

  for (const tier of TIERS) {
    const poolBasic = poolGeneriche(idx.cardsSorted, boxSet, 'Basic', tier);
    const poolUpg = poolGeneriche(idx.cardsSorted, boxSet, 'Upgraded', tier);
    const spec = specificDellaNemesi(idx.cardsSorted, nemesi, tier);
    const kBas = plan.find(p => p.tier === tier && p.kind === 'basic')?.count ?? 0;
    const kUpg = plan.find(p => p.tier === tier && p.kind === 'upgraded')?.count ?? 0;

    const scelteBasic = kBas === 0 ? []
      : kBas === poolBasic.length ? poolBasic.map((_, i) => i)
        : combinadicsDecode(r.popBig(binomiale(poolBasic.length, kBas)), kBas, poolBasic.length);
    const scelteUpg = kUpg === 0 ? []
      : kUpg === poolUpg.length ? poolUpg.map((_, i) => i)
        : combinadicsDecode(r.popBig(binomiale(poolUpg.length, kUpg)), kUpg, poolUpg.length);

    const canoniche = [
      ...scelteBasic.map(i => poolBasic[i].id),
      ...scelteUpg.map(i => poolUpg[i].id),
      ...spec.map(c => c.id)
    ];
    const nTot = canoniche.length;
    const perm = nTot > 1 ? lehmerDecode(r.popBig(fattoriale(nTot)), nTot) : [0];
    const uniteT = perm.map(i => canoniche[i]);
    const nDeck = r.pop(nTot + 1);
    const nQueue = r.pop(nTot - nDeck + 1);

    deckPerTier[tier] = uniteT.slice(0, nDeck);
    queuePerTier[tier] = uniteT.slice(nDeck, nDeck + nQueue);
    discPerTier[tier] = uniteT.slice(nDeck + nQueue);
  }

  const deck = [...deckPerTier[3], ...deckPerTier[2], ...deckPerTier[1]];
  const queueIds = leggiInterleavingTier(r, queuePerTier);
  const discard = leggiInterleavingTier(r, discPerTier);
  return { deck, queueIds, discard };
}

function leggiInterleavingTier(r: LettoreHorner, perTier: Record<number, string[]>): string[] {
  const copie: string[][] = [perTier[1].slice(), perTier[2].slice(), perTier[3].slice()];
  const totale = copie[0].length + copie[1].length + copie[2].length;
  const out: string[] = [];
  for (let i = 0; i < totale; i++) {
    const attivi: number[] = [];
    for (let t = 0; t < 3; t++) if (copie[t].length > 0) attivi.push(t);
    const scelto = attivi.length > 1 ? attivi[r.pop(attivi.length)] : attivi[0];
    out.push(copie[scelto].shift()!);
  }
  return out;
}

function scriviCarteGeneriche(w: ScrittoreHorner, foto: Fotografia, idx: IndiceCatalogo): void {
  const totale = idx.cardsSorted.length;
  const scriviLista = (ids: readonly string[]) => {
    w.pushVarUint(ids.length, 4);
    for (const id of ids) {
      const i = idx.cardIndexById.get(id);
      if (i === undefined) throw new Error('Carta sconosciuta: ' + id);
      w.push(i, totale);
    }
  };
  scriviLista(foto.deck);
  scriviLista(foto.queue.map(q => q.id));
  scriviLista(foto.discard);
}

function leggiCarteGeneriche(
  r: LettoreHorner,
  idx: IndiceCatalogo
): { deck: string[]; queueIds: string[]; discard: string[] } {
  const totale = idx.cardsSorted.length;
  const leggiLista = () => {
    const len = r.popVarUint(4);
    const out: string[] = [];
    for (let i = 0; i < len; i++) out.push(idx.cardsSorted[r.pop(totale)].id);
    return out;
  };
  return { deck: leggiLista(), queueIds: leggiLista(), discard: leggiLista() };
}

// --- Stato della coda, scalari, mazzo turni, statistiche ---

function scriviStatoCoda(w: ScrittoreHorner, queue: readonly VoceFotografia[], idx: IndiceCatalogo): void {
  for (const v of queue) {
    const c = idx.cardById.get(v.id);
    w.pushBool(v.tokens !== null);
    if (v.tokens !== null) w.pushVarUint(v.tokens, 3);
    w.pushBool(v.hp !== null);
    if (v.hp !== null) w.pushVarUint(v.hp, 4);
    w.pushBool(v.turnHp !== null);
    if (v.turnHp !== null) w.pushVarUint(v.turnHp, 4);
    w.pushBool(v.isNew);
    w.pushBool(v.paid);
    w.pushVarUint(v.bornTurn, 4);
    if (c?.hpVariable) {
      w.pushBool(!!v.hpSet);
      w.pushBool(typeof v.hpMax === 'number');
      if (typeof v.hpMax === 'number') w.pushVarUint(v.hpMax, 4);
    }
  }
}

function leggiStatoCoda(r: LettoreHorner, queueIds: readonly string[], idx: IndiceCatalogo): VoceFotografia[] {
  return queueIds.map(id => {
    const c = idx.cardById.get(id);
    const tokens = r.popBool() ? r.popVarUint(3) : null;
    const hp = r.popBool() ? r.popVarUint(4) : null;
    const turnHp = r.popBool() ? r.popVarUint(4) : null;
    const isNew = r.popBool();
    const paid = r.popBool();
    const bornTurn = r.popVarUint(4);
    const base: VoceFotografia = { id, tokens, hp, turnHp, isNew, paid, bornTurn };
    if (c?.hpVariable) {
      const hpSet = r.popBool();
      const hpMax = r.popBool() ? r.popVarUint(4) : null;
      return { ...base, hpSet, hpMax };
    }
    return base;
  });
}

function scriviScalari(w: ScrittoreHorner, foto: Fotografia): void {
  w.pushVarUint(foto.turn, 4);
  w.pushBool(foto.resolving);
  if (foto.resolving) {
    w.push(foto.currentIndex, foto.queue.length + 1);
    w.push(foto.newIndex + 1, foto.queue.length + 1);
  }
  w.push(foto.maxTierDrawn, 4);
  w.pushVarInt(foto.graveLife, 5);
  w.pushVarUint(foto.nemesisLife, 5);
}

function leggiScalari(r: LettoreHorner, qLen: number) {
  const turn = r.popVarUint(4);
  const resolving = r.popBool();
  const currentIndex = resolving ? r.pop(qLen + 1) : 0;
  const newIndex = resolving ? r.pop(qLen + 1) - 1 : -1;
  const maxTierDrawn = r.pop(4);
  const graveLife = r.popVarInt(5);
  const nemesisLife = r.popVarUint(5);
  return { turn, resolving, currentIndex, newIndex, maxTierDrawn, graveLife, nemesisLife };
}

function scriviMazzoTurni(w: ScrittoreHorner, t: MazzoTurniFotografia): void {
  w.pushVarUint(t.left.length, 3);
  for (const c of t.left) w.push(CARTE_TURNO.indexOf(c), CARTE_TURNO.length);
  const hasKnown = t.known.some(Boolean);
  w.pushBool(hasKnown);
  if (hasKnown) for (const k of t.known) w.pushBool(k);

  w.pushVarUint(t.drawn.length, 3);
  for (const c of t.drawn) w.push(CARTE_TURNO.indexOf(c), CARTE_TURNO.length);
  w.pushVarUint(t.round, 4);
  w.push(t.wild ?? 0, 4);
  w.push(t.pairNext.p12 === 'p1' ? 1 : t.pairNext.p12 === 'p2' ? 2 : 0, 3);
  w.push(t.pairNext.p34 === 'p3' ? 1 : t.pairNext.p34 === 'p4' ? 2 : 0, 3);

  const picks = Object.entries(t.picks);
  w.pushVarUint(picks.length, 3);
  for (const [pos, sc] of picks) {
    w.pushVarUint(Number(pos), 3);
    w.push(GIOCATORI.indexOf(sc.player), 4);
    w.pushBool(sc.forced);
  }
  w.pushVarUint(t.history.length, 3);
  for (const h of t.history) {
    w.push(CARTE_TURNO.indexOf(h.kind), CARTE_TURNO.length);
    w.push(h.player ? GIOCATORI.indexOf(h.player) + 1 : 0, 5);
    w.pushBool(h.forced);
    w.pushVarUint(h.pos === null ? 0 : h.pos + 1, 3);
  }
  w.pushBool(t.waiting);
}

function leggiMazzoTurni(r: LettoreHorner): MazzoTurniFotografia {
  const leftLen = r.popVarUint(3);
  const left: CartaTurno[] = [];
  for (let i = 0; i < leftLen; i++) left.push(CARTE_TURNO[r.pop(CARTE_TURNO.length)]);
  const hasKnown = r.popBool();
  const known = new Array<boolean>(leftLen).fill(false);
  if (hasKnown) for (let i = 0; i < leftLen; i++) known[i] = r.popBool();

  const drawnLen = r.popVarUint(3);
  const drawn: CartaTurno[] = [];
  for (let i = 0; i < drawnLen; i++) drawn.push(CARTE_TURNO[r.pop(CARTE_TURNO.length)]);
  const round = r.popVarUint(4);
  const wildRaw = r.pop(4);
  const wild = wildRaw === 0 ? null : wildRaw;
  const p12 = r.pop(3);
  const p34 = r.pop(3);
  const pairNext = emptyPairNext({
    p12: p12 === 1 ? 'p1' : p12 === 2 ? 'p2' : null,
    p34: p34 === 1 ? 'p3' : p34 === 2 ? 'p4' : null
  });

  const picksLen = r.popVarUint(3);
  const picks: MazzoTurniFotografia['picks'] = {};
  for (let i = 0; i < picksLen; i++) {
    const pos = r.popVarUint(3);
    const player = GIOCATORI[r.pop(4)];
    const forced = r.popBool();
    picks[pos] = { player, forced };
  }
  const histLen = r.popVarUint(3);
  const history: TurnoStoria[] = [];
  for (let i = 0; i < histLen; i++) {
    const kind = CARTE_TURNO[r.pop(CARTE_TURNO.length)];
    const pRaw = r.pop(5);
    const player = pRaw === 0 ? null : GIOCATORI[pRaw - 1];
    const forced = r.popBool();
    const posRaw = r.popVarUint(3);
    history.push({ kind, player, forced, pos: posRaw === 0 ? null : posRaw - 1 });
  }
  const waiting = r.popBool();
  return { left, drawn, round, wild, picks, pairNext, history, known, waiting };
}

function scriviStatistiche(
  w: ScrittoreHorner,
  s: Statistiche,
  discard: readonly string[],
  idx: IndiceCatalogo
): void {
  const startSec = s.startedAt !== null ? Math.floor(s.startedAt / 1000) : null;
  w.pushBool(startSec !== null);
  if (startSec !== null) w.push(BigInt(startSec), 1n << 33n);

  const scriviTimestamp = (ms: number | null) => {
    w.pushBool(ms !== null);
    if (ms !== null) {
      const sec = Math.floor(ms / 1000);
      w.pushVarInt(startSec !== null ? sec - startSec : sec, 6);
    }
  };
  const tierKeys = Object.keys(s.tierAt).map(Number).sort((a, b) => a - b);
  w.pushVarUint(tierKeys.length, 2);
  for (const t of tierKeys) {
    w.pushVarUint(t, 3);
    scriviTimestamp(s.tierAt[t]);
  }
  scriviTimestamp(s.endedAt);

  w.pushVarUint(s.deckSize, 5);
  w.pushVarUint(s.minionsKilled, 4);
  w.pushVarUint(s.powersPaid, 4);
  w.pushVarUint(s.powersResolved, 4);
  w.pushVarUint(s.aetherSpent, 4);
  w.pushVarUint(s.attacksResolved, 4);

  const discPos = new Map(discard.map((id, i) => [id, i]));
  const scriviIdCarta = (id: string) => {
    const pos = discPos.get(id);
    if (pos !== undefined && discard.length > 0) {
      w.pushBool(true);
      w.push(pos, discard.length);
    } else {
      w.pushBool(false);
      w.push(idx.cardIndexById.get(id) ?? 0, idx.cardsSorted.length);
    }
  };

  w.pushVarUint(s.minions.length, 4);
  for (const m of s.minions) {
    scriviIdCarta(m.id);
    w.pushVarUint(m.turns, 4);
  }
  for (const g of GIOCATORI) {
    const m = s.mages[g];
    w.pushBool(!!m);
    if (m) {
      w.pushVarUint(m.damage, 5);
      w.pushVarUint(m.powers, 3);
      w.pushVarUint(m.kills, 3);
      w.pushVarUint(m.aether, 4);
      w.pushVarUint(m.nemesisDamage, 5);
      w.pushVarUint(m.graveHeal, 5);
    }
  }
  for (const grp of GRUPPI_STATS) {
    const lista = s.cards[grp];
    w.pushVarUint(lista.length, 4);
    for (const id of lista) scriviIdCarta(id);
  }
}

function leggiStatistiche(r: LettoreHorner, discard: readonly string[], idx: IndiceCatalogo): Statistiche {
  const startSec = r.popBool() ? Number(r.popBig(1n << 33n)) : null;
  const startedAt = startSec !== null ? startSec * 1000 : null;
  const leggiTimestamp = (): number | null => {
    if (!r.popBool()) return null;
    const val = r.popVarInt(6);
    return (startSec !== null ? startSec + val : val) * 1000;
  };
  const tierAt: Record<number, number> = {};
  const tierCount = r.popVarUint(2);
  for (let i = 0; i < tierCount; i++) {
    const t = r.popVarUint(3);
    const ts = leggiTimestamp();
    if (ts !== null) tierAt[t] = ts;
  }
  const endedAt = leggiTimestamp();

  const deckSize = r.popVarUint(5);
  const minionsKilled = r.popVarUint(4);
  const powersPaid = r.popVarUint(4);
  const powersResolved = r.popVarUint(4);
  const aetherSpent = r.popVarUint(4);
  const attacksResolved = r.popVarUint(4);

  const leggiIdCarta = (): string => {
    if (r.popBool()) return discard[r.pop(discard.length)];
    return idx.cardsSorted[r.pop(idx.cardsSorted.length)].id;
  };

  const minionsLen = r.popVarUint(4);
  const minions: MinionUcciso[] = [];
  for (let i = 0; i < minionsLen; i++) {
    const id = leggiIdCarta();
    const turns = r.popVarUint(4);
    minions.push({ id, name: idx.cardById.get(id)?.name ?? id, turns });
  }
  const mages: Partial<Record<Giocatore, StatisticheMago>> = {};
  for (const g of GIOCATORI) {
    if (r.popBool()) {
      mages[g] = {
        damage: r.popVarUint(5),
        powers: r.popVarUint(3),
        kills: r.popVarUint(3),
        aether: r.popVarUint(4),
        nemesisDamage: r.popVarUint(5),
        graveHeal: r.popVarUint(5)
      };
    }
  }
  const cards: Record<GruppoStatistiche, string[]> = {
    minionsKilled: [], powersPaid: [], powersResolved: [], attacksResolved: []
  };
  for (const grp of GRUPPI_STATS) {
    const len = r.popVarUint(4);
    for (let i = 0; i < len; i++) cards[grp].push(leggiIdCarta());
  }
  return {
    deckSize, minionsKilled, powersPaid, powersResolved, aetherSpent, attacksResolved,
    minions, mages, cards, startedAt, tierAt, endedAt
  };
}

function decodificaV1(
  r: LettoreHorner,
  dati: DatiCodifica,
  idx: IndiceCatalogo,
  version: number
): RisultatoDecodifica {
  const { imp, pairMode, nemesi } = leggiImpostazioni(r, idx);
  const usaCombinatorio = r.popBool();
  const { deck, queueIds, discard } = usaCombinatorio
    ? leggiCarteCombinatorie(r, imp, nemesi, dati, idx)
    : leggiCarteGeneriche(r, idx);
  const queue = leggiStatoCoda(r, queueIds, idx);
  const scalari = leggiScalari(r, queue.length);
  const turnOrder = leggiMazzoTurni(r);
  const stats = leggiStatistiche(r, discard, idx);
  if (r.residuo !== 0n) throw new Error('Dati residui imprevisti nel codice');

  return {
    version,
    settings: imp,
    pairMode,
    state: { ...scalari, deck, discard, queue, stats, turnOrder }
  };
}
