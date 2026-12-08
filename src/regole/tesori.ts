// regole/tesori.ts: la logica pura della sezione Tesori della Biblioteca. I quattro livelli, le categorie di ciascun
// livello (Gemme e Incantesimi al Livello 1, Gemme, Reliquie e Incantesimi al Livello 4, nessuna al 2 e al 3), il filtro
// (livello, categoria, espansioni, ricerca, preferite) e l'ordine alfabetico. Nessun DOM. I Tesori non hanno meccaniche
// né costo: il filtro non ne tiene conto.
// Riceve: le carte tesoro (CartaTesoro[], da cards_treasure.json), il livello e la categoria, e i filtri; restituisce liste.
// Dipende da: tipi/dati.ts, regole/biblioteca.ts (chiaveCarta, normalizza). Usato da: ui/finestre/biblioteca.ts,
// tests/tesori.test.ts.

import type { CartaTesoro, TipoSupply } from '../tipi/dati.ts';
import { chiaveCarta, normalizza } from './biblioteca.ts';

// I livelli dei Tesori (barra inferiore): sempre quattro, anche se un livello non ha carte
export type LivelloTesoro = 1 | 2 | 3 | 4;
export const LIVELLI_TESORO: readonly LivelloTesoro[] = [1, 2, 3, 4];

// Le categorie di un livello (barra superiore): nel Livello 1 Gemme e Incantesimi, nel 4 anche le Reliquie; nel 2 e nel 3
// nessuna, quindi la barra non si mostra
export function categorieTesoro(livello: LivelloTesoro): readonly TipoSupply[] {
  if (livello === 1) return ['Gem', 'Spell'];
  if (livello === 4) return ['Gem', 'Relic', 'Spell'];
  return [];
}

// La categoria di un tesoro dal suo Type ("Treasured Gem" -> Gem...); null per i "Treasure Level N" (nessuna categoria)
export function categoriaDiTesoro(carta: Pick<CartaTesoro, 'type'>): TipoSupply | null {
  switch (carta.type) {
    case 'Treasured Gem': return 'Gem';
    case 'Treasured Relic': return 'Relic';
    case 'Treasured Spell': return 'Spell';
    default: return null;
  }
}

// Filtri dei Tesori: testo (nome, id o effetto), set (codici di products.json; null = tutti, insieme vuoto = nessun tesoro),
// preferite (chiavi di chiaveCarta con sezione 'tesori', null = filtro spento)
export interface FiltriTesori {
  ricerca: string;
  set: ReadonlySet<string> | null;
  preferite: ReadonlySet<string> | null;
}

// Ordine alfabetico per nome, poi per id (come nel Mercato)
function confrontoNome(a: CartaTesoro, b: CartaTesoro): number {
  return a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id, 'en');
}

// I Tesori che passano i filtri: del livello dato (null = tutti i livelli) e della categoria data (null = nessuna
// categoria), in ordine alfabetico. Le condizioni si combinano con AND; dentro le espansioni, con OR
export function filtraTesori(carte: readonly CartaTesoro[], livello: LivelloTesoro | null,
  categoria: TipoSupply | null, filtri: FiltriTesori): CartaTesoro[] {
  const q = normalizza(filtri.ricerca);
  return carte
    .filter(c => (livello === null || c.level === livello)
      && (categoria === null || categoriaDiTesoro(c) === categoria)
      && (filtri.set === null || filtri.set.has(c.boxCode))
      && (filtri.preferite === null || filtri.preferite.has(chiaveCarta('tesori', c)))
      && (q === '' || [c.name, c.id, c.effect ?? ''].some(testo => normalizza(testo).includes(q))))
    .sort(confrontoNome);
}
