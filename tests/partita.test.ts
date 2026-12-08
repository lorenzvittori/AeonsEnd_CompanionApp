// Il modulo della partita (src/stato/partita.ts) con i dati veri, il caso e l'orologio fissati: la partita nuova dà sempre
// lo stesso stato; due partite di fila con lo stesso caso danno lo stesso risultato (anche dopo un'altra partita); ogni
// azione è un solo passo di undo; salvataggio → ripresa = stesso stato (save e readSave con un localStorage finto).
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { caricaCatalogo } from '../src/stato/catalogo.ts';
import { preferenze } from '../src/stato/preferenze.ts';
import * as P from '../src/stato/partita.ts';
import { SAVE_KEY, opzioniSalvataggio, readSave, statoSalvataggio } from '../src/stato/salvataggio.ts';
import { isDrawStep } from '../src/regole/turno-nemesi.ts';
import { cards, deckSetup, nemeses, products, seeded, must } from './aiuto.ts';
import { nuovaPartitaDiProva, scelte } from './aiuto-partita.ts';

const { partita } = P;

// Caso e orologio come nelle prove del browser: Math.random ripetibile, Date.now che avanza di 1 s a ogni lettura
function fissa(seed: number): void {
  vi.spyOn(Math, 'random').mockImplementation(seeded(seed));
  let now = 1700000000000;
  vi.spyOn(Date, 'now').mockImplementation(() => (now += 1000));
}

// localStorage finto (in Node non c'è)
function localStorageFinto(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: k => (m.has(k) ? String(m.get(k)) : null),
    key: i => [...m.keys()][i] ?? null,
    removeItem: k => { m.delete(k); },
    setItem: (k, v) => { m.set(k, String(v)); }
  };
}

// Un passo di gioco con le sole azioni del modulo (come i tocchi dell'app): restituisce il nome dell'azione
function passo(i: number): string {
  if (P.awaitingTurnCard()) { P.pescaCartaTurno(); return 'pesca carta turno'; }
  if (!partita.resolving) {
    const cur = P.currentTurn();
    if (cur && P.isPairCard(cur.kind) && !cur.player) { P.scegliGiocatoreCoppia(P.pairOptions(cur.kind)[i % 2]); return 'scelta'; }
    const m = partita.queue.find(e => e.data.type === 'Minion' && !P.hpUnset(e) && Number(e.hp) > 0);
    if (i % 3 === 0 && m) { P.salvaModifiche(new Map([[m.uid, { hp: Number(m.hp) - 1 }]])); return 'salva modifiche'; }
    if (i % 7 === 0 && partita.deck.length > 2) { P.scartaCimaDelMazzo(); return 'scarta dal mazzo'; }
    P.fineTurnoGiocatore();
    return 'fine turno';
  }
  if (isDrawStep(partita)) { P.pescaCarta(); return 'pesca'; }
  const a = must(partita.queue[partita.currentIndex], 'carta da risolvere');
  if (P.hpUnset(a)) { P.cambiaVitaMinion(a, 5, true); return 'vita'; }
  if (i % 5 === 0) { P.cambiaVita('nemesis', Math.max(0, partita.nemesisLife - 2)); return 'vita nemesi'; }
  P.risolviCarta();
  return 'risolvi';
}

// Una partita intera da nuovaPartitaDaConfigurazione(): le fotografie dopo ogni azione, fino a `n` azioni o al turno giocatori dopo
// almeno `n` azioni
function gioca(nemesis: string, players: number, seed: number, n: number): string[] {
  fissa(seed);
  nuovaPartitaDiProva(nemesis, players);
  const out = [JSON.stringify(P.snapshot())];
  for (let i = 0; i < n || partita.resolving; i++) {
    if (partita.deck.length === 0 && P.isVictory()) break;
    const before = partita.undoStack.length;
    const what = passo(i);
    // Un'azione = un solo passo di undo
    expect(partita.undoStack.length, `${what} (passo ${i})`).toBe(before + 1);
    out.push(what + ' ' + JSON.stringify(P.snapshot()));
  }
  return out;
}

describe('stato/partita.ts: la partita in corso', () => {
  beforeAll(() => {
    caricaCatalogo({ cards, nemeses, deckSetup, products, nemesisArt: {} });
    preferenze.collection = new Set(Object.keys(products));
  });
  beforeEach(() => { vi.stubGlobal('localStorage', localStorageFinto()); });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('la partita nuova dà sempre lo stesso stato con lo stesso caso, anche dopo un\'altra partita', () => {
    fissa(7);
    nuovaPartitaDiProva('Maggoth', 4);
    const first = JSON.stringify(P.snapshot());
    expect(partita.queue).toEqual([]);
    expect(partita.undoStack).toEqual([]);
    expect(partita.turn).toBe(0);
    expect(partita.nemesisLife).toBe(45);
    // Un'altra partita giocata in mezzo (altra nemesi, altri giocatori), poi di nuovo da zero
    gioca('Rageborne', 2, 3, 40);
    expect(partita.undoStack.length).toBeGreaterThan(0);
    vi.restoreAllMocks();
    fissa(7);
    nuovaPartitaDiProva('Maggoth', 4);
    expect(JSON.stringify(P.snapshot())).toBe(first);
    expect(partita.undoStack).toEqual([]);
  });

  it('due partite di fila con lo stesso caso danno lo stesso risultato (anche con un\'altra partita in mezzo)', () => {
    const a = gioca('Maggoth', 4, 11, 120);
    vi.restoreAllMocks();
    const b = gioca('Maggoth', 4, 11, 120);
    vi.restoreAllMocks();
    gioca('Carapace Queen', 3, 5, 60);
    vi.restoreAllMocks();
    const c = gioca('Maggoth', 4, 11, 120);
    expect(a.length).toBeGreaterThan(100);
    expect(b).toEqual(a);
    expect(c).toEqual(a);
  });

  it('un\'azione = un solo passo di undo, anche per la finestra del mazzo dei turni e la fine della partita', () => {
    gioca('Fenrix', 4, 21, 80); // dentro: ogni azione aggiunge un passo
    const steps = partita.undoStack.length;
    const before = P.snapshot();
    // Finestra del mazzo dei turni: le modifiche si scrivono senza undo, il passo è uno alla chiusura
    const d = { left: partita.turnOrder.left.slice().reverse(), known: partita.turnOrder.left.map(() => true), drawn: partita.turnOrder.drawn.slice(),
      picks: {}, pairNext: P.emptyPairNext(partita.turnOrder.pairNext), history: partita.turnOrder.history.slice(), waiting: false };
    P.applicaBozzaTurni(d);
    expect(partita.undoStack.length).toBe(steps);
    P.aggiungiPassoUndo(before);
    expect(partita.undoStack.length).toBe(steps + 1);
    // Fine della partita (Vittoria / Sconfitta): solo l'ora di fine, senza undo
    P.segnaFinePartita();
    expect(partita.undoStack.length).toBe(steps + 1);
    expect(partita.stats.endedAt).not.toBe(null);
  });

  it('salvataggio → ripresa = stesso stato (save e readSave, poi il ripristino da zero)', () => {
    gioca('The Wailing', 4, 27, 90);
    expect(partita.resolving).toBe(false);
    expect(partita.turn).toBeGreaterThan(0);
    const snap = JSON.stringify(P.snapshot());
    const undo = JSON.stringify(partita.undoStack);
    P.save();
    const text = must(localStorage.getItem(SAVE_KEY), 'salvataggio scritto');
    // Si gioca un'altra partita (che salva a ogni azione), poi si rimette il salvataggio di prima e lo si riprende
    gioca('Maggoth', 2, 99, 30);
    localStorage.setItem(SAVE_KEY, text);
    const saved = must(readSave(), 'salvataggio');
    preferenze.settings = saved.settings;
    P.applicaRipristino(P.preparaRipristino(saved.state).game);
    P.impostaUndo(saved.undo || []);
    expect(JSON.stringify(P.snapshot())).toBe(snap);
    expect(JSON.stringify(partita.undoStack)).toBe(undo);
  });

  // Gioca finché la partita è al passo Pesca con carte in coda (turno nemesi, tutte risolte, resta da pescare)
  function finoAlPassoPescaConCoda(): void {
    for (let i = 0; i < 400 && !(partita.resolving && partita.queue.length > 0 && isDrawStep(partita)); i++) passo(1);
    expect(partita.resolving && partita.queue.length > 0 && isDrawStep(partita)).toBe(true);
  }

  it('Undo dopo la pesca al passo Pesca con carte in coda: si torna a pescare, non all\'ultima carta', () => {
    fissa(11);
    nuovaPartitaDiProva('Rageborne', 2);
    finoAlPassoPescaConCoda();
    const prima = JSON.stringify(P.snapshot());
    const coda = partita.queue.length;
    P.pescaCarta();
    expect(partita.queue.length).toBe(coda + 1);
    // Undo come in componenti/ripristino.ts: l'ultimo passo tolto e la partita ripristinata da quello
    const passo = must(P.togliPassoUndo(), 'passo di undo');
    const ripristino = P.preparaRipristino(passo);
    P.applicaRipristino(ripristino.game);
    expect(ripristino.view.viewed).toBe('draw');
    expect(isDrawStep(partita)).toBe(true);
    expect(partita.currentIndex).toBe(coda);
    expect(JSON.stringify(P.snapshot())).toBe(prima);
  });

  it('il banco nemesi riordina, scarta e mette in gioco con un solo passo di undo', () => {
    fissa(31);
    nuovaPartitaDiProva('Maggoth', 2);
    const prima = JSON.stringify(P.snapshot());
    const undoPrima = partita.undoStack.length;
    P.iniziaInterazioneMazzoNemesi();
    const primaCarta = must(P.pescaNelBancoMazzoNemesi(), 'prima carta del banco');
    const secondaCarta = must(P.pescaNelBancoMazzoNemesi(), 'seconda carta del banco');
    const terzaCarta = must(P.pescaNelBancoMazzoNemesi(), 'terza carta del banco');
    const quartaCarta = must(P.pescaNelBancoMazzoNemesi(), 'quarta carta del banco');
    P.rimettiDalBancoMazzoNemesi(primaCarta);
    P.rimettiDalBancoMazzoNemesi(secondaCarta);
    P.scartaDalBancoMazzoNemesi(terzaCarta);
    const inGioco = P.mettiInGiocoDalBancoMazzoNemesi(quartaCarta);
    P.confermaInterazioneMazzoNemesi();

    expect(partita.deck.slice(-2)).toEqual([primaCarta, secondaCarta]);
    expect(partita.discard.at(-1)).toBe(terzaCarta);
    expect(partita.queue.at(-1)).toEqual(inGioco);
    expect(partita.undoStack).toHaveLength(undoPrima + 1);
    const undo = must(P.togliPassoUndo(), 'fotografia iniziale del banco');
    P.applicaRipristino(P.preparaRipristino(undo).game);
    expect(JSON.stringify(P.snapshot())).toBe(prima);
  });

  it('annulla il banco senza undo e rimette in cima le carte rimaste quando si conferma', () => {
    fissa(32);
    nuovaPartitaDiProva('Maggoth', 2);
    const prima = JSON.stringify(P.snapshot());
    const top = partita.deck.at(-1);
    const undoPrima = partita.undoStack.length;
    P.iniziaInterazioneMazzoNemesi();
    const carta = must(P.pescaNelBancoMazzoNemesi(), 'carta del banco');
    P.scartaDalBancoMazzoNemesi(carta);
    P.annullaInterazioneMazzoNemesi();
    expect(JSON.stringify(P.snapshot())).toBe(prima);
    expect(partita.undoStack).toHaveLength(undoPrima);

    expect(P.pescaNelBancoMazzoNemesi()).toBe(top);
    P.confermaInterazioneMazzoNemesi();
    expect(JSON.stringify(P.snapshot())).toBe(prima);
    expect(partita.undoStack).toHaveLength(undoPrima);
  });

  it('ripresa al passo Pesca con carte in coda: la partita riparte da lì', () => {
    fissa(11);
    nuovaPartitaDiProva('Rageborne', 2);
    finoAlPassoPescaConCoda();
    const snap = JSON.stringify(P.snapshot());
    P.save();
    const text = must(localStorage.getItem(SAVE_KEY), 'salvataggio scritto');
    gioca('Maggoth', 2, 99, 30);
    localStorage.setItem(SAVE_KEY, text);
    const saved = must(readSave(), 'salvataggio');
    preferenze.settings = saved.settings;
    const ripristino = P.preparaRipristino(saved.state);
    P.applicaRipristino(ripristino.game);
    expect(ripristino.view.viewed).toBe('draw');
    expect(isDrawStep(partita)).toBe(true);
    expect(JSON.stringify(P.snapshot())).toBe(snap);
  });

  it('Preparazione: nessun salvataggio finché non compare "Partita iniziata"; resta la partita di prima', () => {
    fissa(5);
    statoSalvataggio.gameSaved = false;
    localStorage.setItem(SAVE_KEY, 'vecchia');
    nuovaPartitaDiProva('Maggoth', 2);
    P.save();
    P.scartaCimaDelMazzo();
    expect(localStorage.getItem(SAVE_KEY)).toBe('vecchia');
    expect(statoSalvataggio.gameSaved).toBe(false);
  });

  it('"Partita iniziata": si salva al turno 0, prende il posto della vecchia e si riprende com\'era', () => {
    fissa(5);
    statoSalvataggio.gameSaved = false;
    localStorage.setItem(SAVE_KEY, 'vecchia');
    nuovaPartitaDiProva('Maggoth', 2);
    P.salvaInizioPartita();
    expect(statoSalvataggio.gameSaved).toBe(true);
    expect(partita.turn).toBe(0);
    const snap = JSON.stringify(P.snapshot());
    const saved = must(readSave(), 'salvataggio');
    expect(saved.undo).toEqual([]);
    // Un'altra partita, poi si riprende quella salvata
    gioca('Rageborne', 4, 7, 20);
    localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
    const letto = must(readSave(), 'salvataggio');
    preferenze.settings = letto.settings;
    P.applicaRipristino(P.preparaRipristino(letto.state).game);
    P.impostaUndo(letto.undo || []);
    expect(JSON.stringify(P.snapshot())).toBe(snap);
    expect(partita.turn).toBe(0);
    expect(P.awaitingTurnCard()).toBe(true);
    expect(partita.undoStack).toEqual([]);
    // La prima carta turno dopo la ripresa è un passo di undo che torna a questo stato
    P.pescaCartaTurno();
    expect(partita.undoStack.length).toBe(1);
  });

  it('"Partita iniziata" nella Modalità test o con noSave: non scrive niente', () => {
    fissa(5);
    statoSalvataggio.gameSaved = false;
    localStorage.removeItem(SAVE_KEY);
    nuovaPartitaDiProva('Maggoth', 2);
    opzioniSalvataggio.noSave = true;
    try { P.salvaInizioPartita(); } finally { opzioniSalvataggio.noSave = false; }
    expect(localStorage.getItem(SAVE_KEY)).toBe(null);
    expect(statoSalvataggio.gameSaved).toBe(false);
    P.iniziaProva({ id: 'x', name: 'prova', pairs: null, turnCards: null });
    P.salvaInizioPartita();
    expect(localStorage.getItem(SAVE_KEY)).toBe(null);
    P.esciDalTest();
  });

  it('Modalità test: all\'uscita tornano le scelte di prima e la partita riparte da zero', () => {
    fissa(1);
    nuovaPartitaDiProva('Maggoth', 4);
    const vera = JSON.stringify(preferenze.settings);
    P.iniziaProva({ id: 'x', name: 'prova', pairs: null, turnCards: null });
    preferenze.settings = scelte('Rageborne', 2);
    P.esciDalTest();
    expect(JSON.stringify(preferenze.settings)).toBe(vera);
    expect(partita.testRun).toBe(null);
    expect(partita.deck).toEqual([]);
    expect(partita.undoStack).toEqual([]);
  });
});
