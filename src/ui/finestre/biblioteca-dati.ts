// ui/finestre/biblioteca-dati.ts: i dati della Biblioteca nel browser. Le carte supply (cards_supply.json), i tesori
// (cards_treasure.json) e le meccaniche (mechanics.json) si leggono alla prima apertura e restano in memoria; la
// categoria scelta si salva in localStorage.
// Il percorso di immagini e miniature è relativo alla radice del sito (come per le nemesi, avvio.ts).
// Livello 4 (finestre). Dipende da: dati/dati.ts (lettura), dati/controllo.ts (controllo), tipi/dati.ts,
// regole/biblioteca.ts (preferenze), ui/pagina.ts (radice dei dati). Usato da: ui/finestre/biblioteca.ts.

import { DATA_ROOT } from '../pagina.ts';
import { loadJson } from '../../dati/dati.ts';
import { checkMechanics, checkSupplyCards, checkTreasureCards, reportProblems } from '../../dati/controllo.ts';
import type { CartaSupply, CartaTesoro, Meccanica } from '../../tipi/dati.ts';
import { boxGlobaliSalvati, leggiPreferenzeBiblioteca } from '../../regole/biblioteca.ts';
import type { PreferenzeBiblioteca } from '../../regole/biblioteca.ts';

// Preferenze della Biblioteca nel browser (la categoria; il vecchio campo dell'ordinamento si ignora)
const CHIAVE_PREFERENZE = 'aeonsend-app-0.2-library';
// Il filtro Box globale (le espansioni scelte): una chiave sola per tutte le sezioni
const CHIAVE_BOX = 'aeonsend-app-0.2-library-box';

// Le carte supply, lette la prima volta che si apre la Biblioteca (poi restano in memoria)
let cartePronte: CartaSupply[] | null = null;
let caricamento: Promise<CartaSupply[]> | null = null;

// Le meccaniche (mechanics.json), lette insieme alle carte. Se mancano o sono rotte, il filtro non ha voci
let meccanichePronte: Meccanica[] | null = null;
let caricamentoMeccaniche: Promise<Meccanica[]> | null = null;

// I Tesori (cards_treasure.json), letti come le supply la prima volta che si apre la Biblioteca
let tesoriPronti: CartaTesoro[] | null = null;
let caricamentoTesori: Promise<CartaTesoro[]> | null = null;

// Le carte già lette (null finché non lo sono)
export function carteLette(): CartaSupply[] | null {
  return cartePronte;
}

export function tesoriLetti(): CartaTesoro[] | null {
  return tesoriPronti;
}

export function caricaTesori(): Promise<CartaTesoro[]> {
  if (tesoriPronti) return Promise.resolve(tesoriPronti);
  if (!caricamentoTesori) {
    caricamentoTesori = loadJson(DATA_ROOT + 'cards_treasure.json').then(dati => {
      const controllate = checkTreasureCards(dati);
      reportProblems(controllate.problems);
      tesoriPronti = controllate.value.map(t => ({ ...t, image: DATA_ROOT + t.image, thumb: DATA_ROOT + t.thumb }));
      return tesoriPronti;
    }).catch((err: unknown) => {
      caricamentoTesori = null;
      throw err;
    });
  }
  return caricamentoTesori;
}

export function meccanicheLette(): Meccanica[] {
  return meccanichePronte ?? [];
}

export function caricaCarte(): Promise<CartaSupply[]> {
  if (cartePronte) return Promise.resolve(cartePronte);
  if (!caricamento) {
    caricamento = loadJson(DATA_ROOT + 'cards_supply.json').then(dati => {
      const controllate = checkSupplyCards(dati);
      reportProblems(controllate.problems);
      cartePronte = controllate.value.map(c => ({ ...c, image: DATA_ROOT + c.image, thumb: DATA_ROOT + c.thumb }));
      return cartePronte;
    }).catch((err: unknown) => {
      caricamento = null;
      throw err;
    });
  }
  return caricamento;
}

// Mai rifiuta: un errore si scrive in console e il filtro meccaniche resta senza voci (la prossima apertura riprova)
export function caricaMeccaniche(): Promise<Meccanica[]> {
  if (meccanichePronte) return Promise.resolve(meccanichePronte);
  if (!caricamentoMeccaniche) {
    caricamentoMeccaniche = loadJson(DATA_ROOT + 'mechanics.json').then(dati => {
      const controllate = checkMechanics(dati);
      reportProblems(controllate.problems);
      meccanichePronte = controllate.value;
      return meccanichePronte;
    }).catch((err: unknown) => {
      caricamentoMeccaniche = null;
      console.error('Meccaniche non caricate, il filtro non si mostra:', err);
      return [];
    });
  }
  return caricamentoMeccaniche;
}

export function leggiPreferenze(): PreferenzeBiblioteca {
  let testo: string | null = null;
  try {
    testo = localStorage.getItem(CHIAVE_PREFERENZE);
  } catch {
    // Il browser può negare lo storage: si usano le predefinite
  }
  return leggiPreferenzeBiblioteca(testo);
}

export function salvaPreferenze(preferenze: PreferenzeBiblioteca): void {
  try {
    localStorage.setItem(CHIAVE_PREFERENZE, JSON.stringify(preferenze));
  } catch {
    // Senza storage la scelta vale per questa apertura soltanto
  }
}

// Il filtro Box salvato, solo con gli identificativi ancora validi (null se assente o non valido)
export function leggiBoxGlobali(validi: ReadonlySet<string>): string[] | null {
  let testo: string | null = null;
  try {
    testo = localStorage.getItem(CHIAVE_BOX);
  } catch {
    // Il browser può negare lo storage: usa il valore predefinito
  }
  return boxGlobaliSalvati(testo, validi);
}

export function salvaBoxGlobali(codici: readonly string[]): void {
  try {
    localStorage.setItem(CHIAVE_BOX, JSON.stringify(codici));
  } catch {
    // Senza storage la scelta vale per questa apertura soltanto
  }
}
