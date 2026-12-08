// Il filtro Box globale della Biblioteca (regole/biblioteca.ts: boxGlobaliSalvati, boxInizialiBiblioteca):
// lettura del salvataggio (null se assente, guasto o con soli codici non più nei dati; [] conservato se salvato vuoto)
// e calcolo della selezione iniziale (salvata -> collezione -> tutte le scatole disponibili).
import { describe, it, expect } from 'vitest';
import { boxGlobaliSalvati, boxInizialiBiblioteca } from '../src/regole/biblioteca.ts';

const validi = new Set(['TNA', 'OUT', 'CORE']);

describe('filtro Box globale salvato', () => {
  it('senza dati salvati restituisce null (si userà il predefinito)', () => {
    expect(boxGlobaliSalvati(null, validi)).toBeNull();
  });

  it('scarta le espansioni non più presenti nei dati e i doppioni', () => {
    expect(boxGlobaliSalvati(JSON.stringify(['TNA', 'VECCHIA', 'TNA', 'OUT']), validi)).toEqual(['TNA', 'OUT']);
  });

  it('un elenco vuoto salvato resta [] (nessuna scatola selezionata); se aveva solo codici vecchi torna null', () => {
    expect(boxGlobaliSalvati('[]', validi)).toEqual([]);
    expect(boxGlobaliSalvati(JSON.stringify(['VECCHIA']), validi)).toBeNull();
  });

  it('testo guasto o di forma diversa da una lista restituisce null', () => {
    expect(boxGlobaliSalvati('{non è json', validi)).toBeNull();
    expect(boxGlobaliSalvati(JSON.stringify({ TNA: true }), validi)).toBeNull();
    expect(boxGlobaliSalvati(JSON.stringify([1, null, 'TNA']), validi)).toEqual(['TNA']);
  });
});

describe('selezione iniziale Biblioteca (boxInizialiBiblioteca)', () => {
  it('senza salvataggio usa la collezione (solo i codici validi nei dati)', () => {
    const collezione = new Set(['TNA', 'NON_IN_BIBLIOTECA']);
    expect(boxInizialiBiblioteca(null, collezione, validi)).toEqual(['TNA']);
  });

  it('se la collezione è vuota o assente seleziona tutte le scatole disponibili', () => {
    expect(boxInizialiBiblioteca(null, new Set(), validi)).toEqual(['TNA', 'OUT', 'CORE']);
    expect(boxInizialiBiblioteca(null, null, validi)).toEqual(['TNA', 'OUT', 'CORE']);
    expect(boxInizialiBiblioteca(null, new Set(['NON_IN_BIBLIOTECA']), validi)).toEqual(['TNA', 'OUT', 'CORE']);
  });

  it('una scelta salvata prevale sulla collezione, anche quando è vuota (0 scatole)', () => {
    const collezione = new Set(['TNA']);
    expect(boxInizialiBiblioteca(['OUT'], collezione, validi)).toEqual(['OUT']);
    expect(boxInizialiBiblioteca([], collezione, validi)).toEqual([]);
  });
});
