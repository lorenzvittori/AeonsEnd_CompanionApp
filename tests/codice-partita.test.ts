// Prove della codifica/decodifica Base85 della partita e generazione QR Code SVG.
import { describe, expect, it } from 'vitest';
import {
  BASE85_ALFABETO, combinadicsDecode, combinadicsEncode, crc16BigInt, fromBase85, lehmerDecode,
  lehmerEncode, toBase85
} from '../src/regole/codice-partita-math.ts';
import { CODEC_VERSION, codificaPartita, decodificaPartita } from '../src/regole/codice-partita.ts';
import { drawTurnCard, newTurnOrder, playerKinds, shuffleTurnOrder } from '../src/regole/mazzo-turni.ts';
import { buildDeckConBox } from '../src/regole/nuova-partita-mazzo.ts';
import { restoreGame, snapshotGame } from '../src/regole/salvataggio.ts';
import { emptyStats, makeEntry } from '../src/regole/turno-nemesi.ts';
import { creaQrSvgStringa } from '../src/ui/componenti/qr-code.ts';
import { cards, cardsById, deckSetup, products, seeded } from './aiuto.ts';
import { moduliAccesi, schedeNemesi, schedaPerNome } from './aiuto-partita.ts';
import type { DatiCodifica } from '../src/regole/codice-partita.ts';
import type { Impostazioni, Partita } from '../src/tipi/partita.ts';
import type { Fotografia } from '../src/tipi/salvataggio.ts';

const datiCodifica: DatiCodifica = {
  cards,
  nemeses: schedeNemesi,
  products,
  deckSetup
};

describe('codice-partita-math', () => {
  it('Base85 round-trip e alfabeto sicuro (85 caratteri unici senza Markdown)', () => {
    expect(BASE85_ALFABETO.length).toBe(85);
    expect(new Set(BASE85_ALFABETO).size).toBe(85);
    for (const ch of ['*', '_', '~', '`', "'", '"', '\\', '<', '>', ' ']) {
      expect(BASE85_ALFABETO.includes(ch)).toBe(false);
    }
    for (const n of [0n, 1n, 84n, 85n, 123456789012345678901234567890n]) {
      expect(fromBase85(toBase85(n))).toBe(n);
    }
  });

  it('Combinadics e Lehmer sono biiezioni esatte', () => {
    const sub = [0, 3, 7, 12, 19];
    expect(combinadicsDecode(combinadicsEncode(sub), sub.length, 20)).toEqual(sub);
    const perm = [3, 0, 5, 1, 4, 2];
    expect(lehmerDecode(lehmerEncode(perm), perm.length)).toEqual(perm);
    expect(crc16BigInt(123456n)).toBe(crc16BigInt(123456n));
  });
});

describe('codificaPartita / decodificaPartita', () => {
  it('round-trip completo: 4 giocatori, box 4,4.1,4.2,1,1.1,1.2, Battaglia 2, stats piene e coda mista', () => {
    const rng = seeded(42);
    const boxPartita = ['4', '4.1', '4.2', '1', '1.1', '1.2'];
    const nemesi = schedaPerNome('Fenrix'); // Battaglia 2
    const { deck } = buildDeckConBox(
      { cards, deckSetup },
      nemesi,
      { players: 4, mode: 'expedition', boxPartita: new Set(boxPartita) },
      rng
    );

    const imp: Impostazioni = {
      players: 4,
      nemesis: nemesi.name,
      nemesisUid: nemesi.uid,
      mode: 'expedition',
      battle: 2,
      boxPartita,
      moduli: { ...moduliAccesi }
    };

    // Simula meta' partita: sposta carte in queue e discard, aggiunge minion variabile e stats
    const mazzoRestante = deck.slice(0, deck.length - 10);
    const uscite = deck.slice(deck.length - 10);
    const inCoda = uscite.slice(0, 4);
    const scartate = uscite.slice(4);

    let uid = 1;
    const queue = inCoda.map((c, idx) => {
      const e = makeEntry(c, uid++, idx + 1);
      if (e.hp !== null) {
        e.hp = Math.max(1, e.hp - 2);
        e.turnHp = e.hp + 1;
      }
      if (e.tokens !== null) e.tokens = Math.max(1, e.tokens - 1);
      if (idx === 1) e.paid = true;
      if (idx === 3) e.isNew = true;
      return e;
    });

    // Aggiungi un turno in corso con 4 giocatori
    let turnOrder = shuffleTurnOrder(newTurnOrder(), 4, playerKinds(4), rng);
    turnOrder = drawTurnCard(turnOrder, { players: 4, cards: () => playerKinds(4), random: rng }).order;
    turnOrder = drawTurnCard(turnOrder, { players: 4, cards: () => playerKinds(4), random: rng }).order;

    const stats = emptyStats(deck.length);
    stats.startedAt = 1700000000000;
    stats.tierAt = { 2: 1700000600000 };
    stats.minionsKilled = 2;
    stats.powersPaid = 1;
    stats.aetherSpent = 7;
    stats.attacksResolved = scartate.length;
    stats.minions = scartate.slice(0, 2).map(c => ({ id: c.id, name: c.name, turns: 3 }));
    stats.mages = {
      p1: { damage: 8, powers: 1, kills: 1, aether: 7, nemesisDamage: 12, graveHeal: 2 },
      p3: { damage: 5, powers: 0, kills: 1, aether: 0, nemesisDamage: 6, graveHeal: 0 }
    };
    stats.cards.minionsKilled = scartate.slice(0, 2).map(c => c.id);
    stats.cards.attacksResolved = scartate.slice(2).map(c => c.id);

    const partita: Partita = {
      deck: mazzoRestante,
      discard: scartate,
      queue,
      turn: 7,
      resolving: true,
      currentIndex: 2,
      newIndex: 3,
      maxTierDrawn: 2,
      graveLife: -3,
      nemesisLife: 42,
      stats,
      turnOrder
    };

    const foto: Fotografia = snapshotGame(partita);
    const codice = codificaPartita(foto, imp, datiCodifica, { pairMode: true });

    expect(codice.length).toBeLessThanOrEqual(115);
    const dec = decodificaPartita(codice, datiCodifica);
    expect(dec.version).toBe(CODEC_VERSION);
    expect(dec.pairMode).toBe(true);
    expect(new Set(dec.settings.boxPartita)).toEqual(new Set(imp.boxPartita));
    expect({ ...dec.settings, boxPartita: [] }).toEqual({ ...imp, boxPartita: [] });
    expect(dec.state).toEqual(foto);

    // Verifica ripristino completo tramite restoreGame
    let nextUid = 100;
    const restored = restoreGame(dec.state, {
      cardsById,
      newUid: () => nextUid++,
      players: dec.settings.players,
      nemesisLife: nemesi.life ?? 70,
      random: seeded(1),
      cards: () => ['p1', 'p2', 'p3', 'p4', 'nemesis', 'nemesis']
    });
    expect(restored.game.deck.map(c => c.id)).toEqual(foto.deck);
    expect(restored.game.graveLife).toBe(-3);
  });

  it('gestisce minion a vita variabile, 3 giocatori (wild) e fallback generico', () => {
    const rng = seeded(99);
    const nemesi = schedaPerNome('Carapace Queen');
    const boxPartita = [...Object.keys(products)];
    const { deck } = buildDeckConBox(
      { cards, deckSetup },
      nemesi,
      { players: 3, mode: 'standard', boxPartita: new Set(boxPartita) },
      rng
    );
    const imp: Impostazioni = {
      players: 3,
      nemesis: nemesi.name,
      nemesisUid: nemesi.uid,
      mode: 'standard',
      battle: null,
      boxPartita,
      moduli: { ...moduliAccesi }
    };

    const varMinion = cards.find(c => c.hpVariable);
    expect(varMinion).toBeDefined();
    const entry = makeEntry(varMinion!, 1, 2);
    entry.hp = 6;
    entry.turnHp = 8;
    entry.hpSet = true;
    entry.hpMax = 8;

    const turnOrder = shuffleTurnOrder(newTurnOrder(), 3, playerKinds(3), rng);
    const foto: Fotografia = {
      turn: 4,
      deck: deck.slice(0, 5).map(c => c.id), // mazzo ridotto -> attiva fallback generico
      discard: [],
      queue: [{
        id: entry.data.id,
        tokens: entry.tokens,
        hp: entry.hp,
        turnHp: entry.turnHp,
        isNew: false,
        paid: false,
        bornTurn: 2,
        hpSet: true,
        hpMax: 8
      }],
      resolving: false,
      currentIndex: 0,
      newIndex: -1,
      maxTierDrawn: 1,
      graveLife: 21,
      nemesisLife: 55,
      stats: emptyStats(6),
      turnOrder: {
        left: turnOrder.left,
        drawn: turnOrder.drawn,
        round: turnOrder.round,
        wild: turnOrder.wild ?? null,
        picks: turnOrder.picks,
        pairNext: turnOrder.pairNext,
        history: turnOrder.history,
        known: turnOrder.known,
        waiting: turnOrder.waiting
      }
    };

    const codice = codificaPartita(foto, imp, datiCodifica);
    const dec = decodificaPartita(codice, datiCodifica);
    expect(dec.state).toEqual(foto);
    expect(new Set(dec.settings.boxPartita)).toEqual(new Set(imp.boxPartita));
    expect({ ...dec.settings, boxPartita: [] }).toEqual({ ...imp, boxPartita: [] });
  });

  it('rileva corruzione del codice tramite CRC-16', () => {
    const rng = seeded(7);
    const nemesi = schedaPerNome('Maggoth');
    const boxPartita = ['4'];
    const { deck } = buildDeckConBox(
      { cards, deckSetup },
      nemesi,
      { players: 2, mode: 'standard', boxPartita: new Set(boxPartita) },
      rng
    );
    const imp: Impostazioni = {
      players: 2,
      nemesis: nemesi.name,
      nemesisUid: nemesi.uid,
      mode: 'standard',
      battle: null,
      boxPartita,
      moduli: { ...moduliAccesi }
    };
    const foto = snapshotGame({
      deck,
      discard: [],
      queue: [],
      turn: 0,
      resolving: false,
      currentIndex: 0,
      newIndex: -1,
      maxTierDrawn: 0,
      graveLife: 30,
      nemesisLife: nemesi.life ?? 45,
      stats: emptyStats(deck.length),
      turnOrder: newTurnOrder()
    });

    const codice = codificaPartita(foto, imp, datiCodifica);
    const altroChar = codice[0] === 'A' ? 'B' : 'A';
    const corrotto = altroChar + codice.slice(1);
    expect(() => decodificaPartita(corrotto, datiCodifica)).toThrow();
    expect(() => decodificaPartita(codice.slice(0, -1), datiCodifica)).toThrow();
  });

  it('genera QR Code SVG valido offline per il codice Base85', async () => {
    const svg = await creaQrSvgStringa('AeonsEndTestBase85Code1234567890');
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('</svg>');
    expect(svg).toContain('<path');
  });
});
