// regole/biblioteca-nemesi.ts: le carte generiche della sezione Nemesi della Biblioteca (Basic e Upgraded Basic del mazzo
// nemesi). Entrano solo le carte del mazzo nemesi di Tier 1-3 e tipo Attack, Minion o Power; i filtri (ricerca, espansioni,
// tipologia in OR, un solo Tier, preferite) si combinano in AND; le carte si raggruppano per Tier in ordine crescente.
// Riceve le carte del catalogo (Carta[]) e i filtri; restituisce liste. Nessun DOM, nessuno stato della partita.
// Dipende da: tipi/dati.ts, regole/biblioteca.ts (chiave delle preferite, ricerca normalizzata).
// Usato da: ui/finestre/biblioteca.ts, tests/biblioteca-nemesi.test.ts.

import type { Carta } from '../tipi/dati.ts';
import { chiaveCarta, normalizza } from './biblioteca.ts';

// Le due categorie della scheda (selettore Basic / Upgraded Basic): nessuna categoria Specifiche
export type CategoriaGenerica = 'Basic' | 'Upgraded';
export const CATEGORIE_GENERICHE: readonly CategoriaGenerica[] = ['Basic', 'Upgraded'];

// Le tipologie offerte dal filtro (in inglese anche con l'app in italiano)
export type TipoNemesi = 'Attack' | 'Minion' | 'Power';
export const TIPI_NEMESI: readonly TipoNemesi[] = ['Attack', 'Minion', 'Power'];

// Il colore di ciascuna tipologia (il tag nel menu Tipologia; lo sfondo e il bordo sono percentuali dello stesso colore)
export const COLORE_TIPO_NEMESI: Readonly<Record<TipoNemesi, string>> = {
  Attack: '#BA9FBF',
  Minion: '#96DBE2',
  Power: '#F0D78D',
};

// I Tier delle carte generiche (0, 4 e le carte senza Tier non entrano)
export const TIER_NEMESI: readonly number[] = [1, 2, 3];

// Chiave delle preferite delle carte nemesi (le preferite del Mercato e dei Tesori hanno sezioni proprie)
export const SEZIONE_NEMESI = 'nemesi';

// I filtri della scheda. Vuoto (tipi) o null (set, tier, preferite) = filtro spento; set vuoto = nessuna carta;
// una tipologia qualsiasi tra quelle scelte basta (OR); i filtri diversi si combinano (AND)
export interface FiltriNemesi {
  ricerca: string;
  set: ReadonlySet<string> | null;
  tipi: ReadonlySet<string>;
  tier: number | null;
  preferite: ReadonlySet<string> | null;
}

// Una carta generica: Basic o Upgraded, nel mazzo nemesi, di Tier 1-3 e di tipo Attack, Minion o Power
export function cartaGenerica(carta: Carta): boolean {
  return (carta.category === 'Basic' || carta.category === 'Upgraded')
    && carta.inNemesisDeck
    && typeof carta.tier === 'number' && TIER_NEMESI.includes(carta.tier)
    && TIPI_NEMESI.some(t => t === carta.type);
}

// Le carte generiche di una categoria (null = Basic e Upgraded insieme, per le preferite)
export function carteGeneriche(carte: readonly Carta[], categoria: CategoriaGenerica | null): Carta[] {
  return carte.filter(c => cartaGenerica(c) && (categoria === null || c.category === categoria));
}

// Le carte generiche che passano tutti i filtri (categoria null = entrambe le categorie)
export function filtraNemesi(carte: readonly Carta[], categoria: CategoriaGenerica | null, filtri: FiltriNemesi): Carta[] {
  const q = normalizza(filtri.ricerca);
  return carteGeneriche(carte, categoria).filter(c =>
    (filtri.set === null || filtri.set.has(c.boxCode))
    && (filtri.tipi.size === 0 || filtri.tipi.has(c.type))
    && (filtri.tier === null || c.tier === filtri.tier)
    && (filtri.preferite === null || filtri.preferite.has(chiaveCarta(SEZIONE_NEMESI, c)))
    && (q === '' || [c.name, c.id, c.effect].some(testo => normalizza(testo).includes(q))));
}

// Confronto per nome (poi per id), in inglese come le altre carte della Biblioteca
function confrontoNome(a: Carta, b: Carta): number {
  return a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id, 'en');
}

// Un gruppo di Tier: il Tier e le sue carte, già in ordine alfabetico
export interface GruppoTier {
  tier: number;
  carte: Carta[];
}

// Raggruppa per Tier crescente (solo i Tier con almeno una carta); dentro ogni Tier, ordine alfabetico
export function raggruppaPerTier(carte: readonly Carta[]): GruppoTier[] {
  return TIER_NEMESI
    .map(tier => ({ tier, carte: carte.filter(c => c.tier === tier).sort(confrontoNome) }))
    .filter(g => g.carte.length > 0);
}
