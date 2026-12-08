// tests/tesori.test.ts: la sezione Tesori della Biblioteca (regole/tesori.ts) sui dati veri di public/cards_treasure.json:
// livelli, categorie per livello, filtri (livello, categoria, espansioni, ricerca, preferite) e ordine alfabetico.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkTreasureCards } from '../src/dati/controllo.ts';
import { categorieTesoro, categoriaDiTesoro, filtraTesori, LIVELLI_TESORO } from '../src/regole/tesori.ts';
import { chiaveCarta } from '../src/regole/biblioteca.ts';
import type { CartaTesoro } from '../src/tipi/dati.ts';

const grezzo: unknown = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'public', 'cards_treasure.json'), 'utf8'));
const letto = checkTreasureCards(grezzo);
const tesori: CartaTesoro[] = letto.value;
const nessunFiltro = { ricerca: '', set: null, preferite: null };

describe('Tesori: dati reali', () => {
  it('tutte le carte di cards_treasure.json passano il controllo', () => {
    expect(letto.problems).toEqual([]);
    expect(tesori).toHaveLength(91);
  });

  it('i livelli sono quattro; nei dati reali il Livello 4 non ha carte', () => {
    expect(LIVELLI_TESORO).toEqual([1, 2, 3, 4]);
    const perLivello = LIVELLI_TESORO.map(l => tesori.filter(c => c.level === l).length);
    expect(perLivello).toEqual([33, 26, 32, 0]);
  });
});

describe('Tesori: categorie per livello', () => {
  it('Livello 1: Gemme e Incantesimi; Livello 2 e 3: nessuna; Livello 4: Gemme, Reliquie e Incantesimi', () => {
    expect(categorieTesoro(1)).toEqual(['Gem', 'Spell']);
    expect(categorieTesoro(2)).toEqual([]);
    expect(categorieTesoro(3)).toEqual([]);
    expect(categorieTesoro(4)).toEqual(['Gem', 'Relic', 'Spell']);
  });

  it('la categoria di un tesoro viene dal suo Type; i Treasure Level non ne hanno', () => {
    expect(categoriaDiTesoro({ type: 'Treasured Gem' })).toBe('Gem');
    expect(categoriaDiTesoro({ type: 'Treasured Spell' })).toBe('Spell');
    expect(categoriaDiTesoro({ type: 'Treasured Relic' })).toBe('Relic');
    expect(categoriaDiTesoro({ type: 'Treasure Level 2' })).toBeNull();
  });
});

describe('Tesori: filtri', () => {
  it('il Livello 1 con la categoria Gemme mostra solo le gemme del livello, in ordine alfabetico', () => {
    const gemme = filtraTesori(tesori, 1, 'Gem', nessunFiltro);
    expect(gemme).toHaveLength(21);
    expect(gemme.every(c => c.level === 1 && c.type === 'Treasured Gem')).toBe(true);
    const nomi = gemme.map(c => c.name);
    expect(nomi).toEqual([...nomi].sort((a, b) => a.localeCompare(b, 'en')));
  });

  it('nei Livelli 2 e 3 (senza categorie) si passa la categoria null e si vedono tutte le carte del livello', () => {
    expect(filtraTesori(tesori, 2, null, nessunFiltro)).toHaveLength(26);
    expect(filtraTesori(tesori, 3, null, nessunFiltro)).toHaveLength(32);
  });

  it('il Livello 4 non mostra nulla (nessuna carta nei dati)', () => {
    expect(filtraTesori(tesori, 4, 'Relic', nessunFiltro)).toEqual([]);
  });

  it('la ricerca guarda nome, id ed effetto, senza maiuscole né accenti', () => {
    const perId = filtraTesori(tesori, null, null, { ...nessunFiltro, ricerca: 'na-1d-02' });
    expect(perId.map(c => c.id)).toEqual(['NA-1d-02']);
    const perEffetto = filtraTesori(tesori, null, null, { ...nessunFiltro, ricerca: 'cast: deal 1 damage' });
    expect(perEffetto.length).toBeGreaterThan(0);
    expect(perEffetto.every(c => (c.effect ?? '').toLowerCase().includes('cast: deal 1 damage'))).toBe(true);
  });

  it('le espansioni si combinano con OR; la ricerca e la categoria con AND', () => {
    const solo = filtraTesori(tesori, 1, null, { ...nessunFiltro, set: new Set(['4.1']) });
    const due = filtraTesori(tesori, 1, null, { ...nessunFiltro, set: new Set(['4.1', '4.2']) });
    expect(solo.length).toBeGreaterThan(0);
    expect(due.length).toBeGreaterThan(solo.length);
    expect(due.every(c => c.boxCode === '4.1' || c.boxCode === '4.2')).toBe(true);
    expect(filtraTesori(tesori, 1, null, { ...nessunFiltro, set: new Set() })).toEqual([]);
  });

  it('le preferite sono quelle con la sezione tesori: il Mercato non le conta', () => {
    const prima = tesori.find(c => c.level === 1 && c.type === 'Treasured Spell');
    expect(prima).toBeDefined();
    if (!prima) return;
    const daTesori = new Set([chiaveCarta('tesori', prima)]);
    const daMercato = new Set([chiaveCarta('mercato', prima)]);
    expect(filtraTesori(tesori, null, null, { ...nessunFiltro, preferite: daTesori }).map(c => c.id)).toEqual([prima.id]);
    expect(filtraTesori(tesori, null, null, { ...nessunFiltro, preferite: daMercato })).toEqual([]);
  });
});
