// La scheda Carte generiche della Nemesi (regole/biblioteca-nemesi.ts) con le carte vere di public/cards_nemesis.json:
// quali carte entrano (Basic e Upgraded Basic, mazzo nemesi, Tier 1-3, Attack/Minion/Power), filtri in OR dentro la
// tipologia e in AND tra i filtri, un solo Tier, preferite con la chiave della sezione Nemesi, gruppi per Tier crescente.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkCards } from '../src/dati/controllo.ts';
import type { Carta } from '../src/tipi/dati.ts';
import { CATEGORIE_GENERICHE, SEZIONE_NEMESI, TIER_NEMESI, TIPI_NEMESI, cartaGenerica, carteGeneriche, filtraNemesi,
  raggruppaPerTier } from '../src/regole/biblioteca-nemesi.ts';
import type { FiltriNemesi } from '../src/regole/biblioteca-nemesi.ts';
import { chiaveCarta } from '../src/regole/biblioteca.ts';

const carte: Carta[] = checkCards(JSON.parse(readFileSync(join(process.cwd(), 'public', 'cards_nemesis.json'), 'utf8'))).value;

const nessuno = new Set<string>();
const tutti: FiltriNemesi = { ricerca: '', set: null, tipi: nessuno, tier: null, preferite: null };

// Una carta per id (il test fallisce chiaramente se il dato non c'è più)
function carta(id: string): Carta {
  const trovata = carte.find(c => c.id === id);
  if (!trovata) throw new Error(`carta ${id} non trovata in cards_nemesis.json`);
  return trovata;
}

describe('quali carte entrano', () => {
  it('solo Basic e Upgraded del mazzo nemesi, di Tier 1-3 e tipo Attack, Minion o Power', () => {
    const attese = carte.filter(c => (c.category === 'Basic' || c.category === 'Upgraded') && c.inNemesisDeck
      && typeof c.tier === 'number' && c.tier >= 1 && c.tier <= 3
      && (c.type === 'Attack' || c.type === 'Minion' || c.type === 'Power'));
    expect(carteGeneriche(carte, null).map(c => c.id).sort()).toEqual(attese.map(c => c.id).sort());
    expect(attese.length).toBeGreaterThan(0);
  });

  it('nessuna carta Specifica, speciale, di Tier 0, 4 o senza Tier', () => {
    const generiche = carteGeneriche(carte, null);
    expect(generiche.every(c => c.category !== 'Specific')).toBe(true);
    expect(generiche.every(c => typeof c.tier === 'number' && TIER_NEMESI.includes(c.tier))).toBe(true);
    expect(generiche.every(c => TIPI_NEMESI.some(t => t === c.type))).toBe(true);
  });

  it('Basic e Upgraded restano separate', () => {
    for (const categoria of CATEGORIE_GENERICHE) {
      const solo = carteGeneriche(carte, categoria);
      expect(solo.length).toBeGreaterThan(0);
      expect(solo.every(c => c.category === categoria)).toBe(true);
    }
    expect(carteGeneriche(carte, 'Basic').length + carteGeneriche(carte, 'Upgraded').length)
      .toBe(carteGeneriche(carte, null).length);
  });

  it('una carta Specifica non passa anche se ha Tier 1 e tipo Power', () => {
    const specifica = carte.find(c => c.category === 'Specific' && c.tier === 1 && c.type === 'Power');
    expect(specifica).toBeDefined();
    if (specifica) expect(cartaGenerica(specifica)).toBe(false);
  });
});

describe('filtri', () => {
  it('la ricerca guarda nome, id ed effetto, senza maiuscole', () => {
    const agony = carta('AE204');
    const perNome = filtraNemesi(carte, 'Basic', { ...tutti, ricerca: 'agony field' });
    expect(perNome.map(c => c.id)).toContain('AE204');
    const perId = filtraNemesi(carte, null, { ...tutti, ricerca: 'ae204' });
    expect(perId.map(c => c.id)).toEqual(['AE204']);
    const perEffetto = filtraNemesi(carte, null, { ...tutti, ricerca: agony.effect.slice(0, 20) });
    expect(perEffetto.some(c => c.id === 'AE204')).toBe(true);
  });

  it('le espansioni si scelgono in più: basta una delle scelte (OR)', () => {
    const scelti = new Set(['1', '4']);
    const risultati = filtraNemesi(carte, 'Basic', { ...tutti, set: scelti });
    expect(risultati.length).toBeGreaterThan(0);
    expect(risultati.every(c => scelti.has(c.boxCode))).toBe(true);
    expect(filtraNemesi(carte, 'Basic', { ...tutti, set: nessuno })).toEqual([]);
  });

  it('le tipologie sono in OR: Attack e Power, mai Minion', () => {
    const scelti = new Set(['Attack', 'Power']);
    const risultati = filtraNemesi(carte, 'Basic', { ...tutti, tipi: scelti });
    const attese = carteGeneriche(carte, 'Basic').filter(c => c.type === 'Attack' || c.type === 'Power');
    expect(risultati.map(c => c.id).sort()).toEqual(attese.map(c => c.id).sort());
    expect(risultati.some(c => c.type === 'Minion')).toBe(false);
  });

  it('un solo Tier: mostra solo quel Tier', () => {
    const risultati = filtraNemesi(carte, 'Upgraded', { ...tutti, tier: 2 });
    expect(risultati.length).toBeGreaterThan(0);
    expect(risultati.every(c => c.tier === 2)).toBe(true);
  });

  it('i filtri si combinano (AND) e la ricerca vale insieme agli altri', () => {
    const risultati = filtraNemesi(carte, 'Basic', {
      ricerca: '', set: new Set(['1']), tipi: new Set(['Minion']), tier: 1, preferite: null
    });
    expect(risultati.every(c => c.boxCode === '1' && c.type === 'Minion' && c.tier === 1)).toBe(true);
    const conRicerca = filtraNemesi(carte, 'Basic', {
      ricerca: 'zzzz-non-esiste', set: nessuno, tipi: nessuno, tier: null, preferite: null
    });
    expect(conRicerca).toEqual([]);
  });

  it('le preferite usano la chiave della sezione Nemesi', () => {
    const agony = carta('AE204');
    const chiave = chiaveCarta(SEZIONE_NEMESI, agony);
    expect(chiave).not.toBe(chiaveCarta('mercato', agony));
    const risultati = filtraNemesi(carte, null, { ...tutti, preferite: new Set([chiave]) });
    expect(risultati.map(c => c.id)).toEqual(['AE204']);
  });
});

describe('gruppi per Tier', () => {
  it('ordine crescente dei Tier e nomi in ordine alfabetico dentro ogni Tier; solo i Tier con carte', () => {
    const gruppi = raggruppaPerTier(carteGeneriche(carte, 'Basic'));
    const tier = gruppi.map(g => g.tier);
    expect(tier).toEqual([...tier].sort((a, b) => a - b));
    for (const g of gruppi) {
      const nomi = g.carte.map(c => c.name);
      expect(nomi).toEqual([...nomi].sort((a, b) => a.localeCompare(b, 'en')));
      expect(g.carte.every(c => c.tier === g.tier)).toBe(true);
    }
  });

  it('un gruppo vuoto non compare', () => {
    expect(raggruppaPerTier([])).toEqual([]);
  });
});
