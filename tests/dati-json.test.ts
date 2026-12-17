// I JSON VERI di public/ rispettano i tipi di src/tipi/dati.ts (controllo di src/dati/controllo.ts): se il ponte del
// DataBase (tools/import-db.py) produce dati sbagliati, questo test lo dice con l'id della carta o il nome della nemesi.
// Più qualche dato sbagliato fatto a mano, per vedere che il controllo lo trova e lo descrive.
import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkCards, checkDeckSetup, checkMechanics, checkNemesisArt, checkNemeses, checkProducts, checkSchedeMaghi,
  checkSchedeNemesi, checkSupplyCards, checkTreasureCards } from '../src/dati/controllo.ts';
import { isRecord, parseJson } from '../src/regole/json.ts';

const ROOT = join(import.meta.dirname, '..');
const file = (name: string): unknown => parseJson(readFileSync(join(ROOT, 'public', name), 'utf8'));
const exists = (path: string): boolean => existsSync(join(ROOT, 'public', path));

function listFiles(dir: string, ext: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full, ext));
    else if (entry.name.endsWith(ext)) out.push(full);
  }
  return out;
}

// La tabella dei rinomini delle meccaniche (tools/import-db.py, RINOMINI_MECCANICHE): nome del DataBase -> nome nell'app
const RINOMINI = new Map<string, string>([...(/RINOMINI_MECCANICHE = \{([^}]*)\}/.exec(readFileSync(join(ROOT, 'tools', 'import-db.py'), 'utf8'))?.[1] ?? '')
  .matchAll(/'([^']+)':\s*'([^']+)'/g)].map(m => [m[1], m[2]]));

describe('JSON veri di public/', () => {
  it('cards_nemesis.json: ogni carta ha tutti i campi, con tipi e valori ammessi', () => {
    const data = file('cards_nemesis.json');
    const r = checkCards(data);
    expect(r.problems).toEqual([]);
    expect(Array.isArray(data) && r.value.length === data.length).toBe(true);
    expect(r.value.length).toBeGreaterThan(200);
    // le carte del mazzo nemesi: type Attack, Minion o Power, tier 1, 2 o 3 (gli altri type non interessano)
    r.value.filter(c => c.inNemesisDeck).forEach(c => {
      expect(['Attack', 'Minion', 'Power'], `${c.id} ${c.name}: type`).toContain(c.type);
      expect([1, 2, 3], `${c.id} ${c.name}: tier`).toContain(c.tier);
    });
  });

  it('nemesis.json: ogni nemesi ha tutti i campi', () => {
    const data = file('nemesis.json');
    const r = checkNemeses(data);
    expect(r.problems).toEqual([]);
    expect(Array.isArray(data) && r.value.length === data.length).toBe(true);
  });

  it('products.json, deck-setup.json, nemesis-art.json', () => {
    const products = checkProducts(file('products.json'));
    expect(products.problems).toEqual([]);
    expect(Object.keys(products.value).length).toBeGreaterThan(5);
    const setup = checkDeckSetup(file('deck-setup.json'));
    expect(setup.battles.map(b => b.battle)).toEqual([1, 2, 3, 4]);
    const art = checkNemesisArt(file('Assets/nemesis/nemesis-art.json'));
    expect(art.problems).toEqual([]);
  });

  it('cards_nemesis.json: ogni immagine, miniatura (thumbs/) ed eventuale retro esiste in public/', () => {
    const cards = checkCards(file('cards_nemesis.json')).value;
    const missing: string[] = [];
    for (const c of cards) {
      if (!c.image.startsWith('Data/Nemesis/')) missing.push(`${c.id}: image fuori Data/Nemesis/: ${c.image}`);
      const thumb = `thumbs/${c.image.slice(5)}`;
      if (!exists(c.image)) missing.push(`${c.id}: ${c.image}`);
      if (!exists(thumb)) missing.push(`${c.id}: ${thumb}`);
      if (c.back) {
        if (!c.back.startsWith('Data/Nemesis/')) missing.push(`${c.id}: back fuori Data/Nemesis/: ${c.back}`);
        const backThumb = `thumbs/${c.back.slice(5)}`;
        if (!exists(c.back)) missing.push(`${c.id}: ${c.back}`);
        if (!exists(backThumb)) missing.push(`${c.id}: ${backThumb}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('Assets/nemesis/nemesis-art.json: ogni immagine (card, portrait, back) esiste in public/', () => {
    const art = checkNemesisArt(file('Assets/nemesis/nemesis-art.json')).value;
    const entries = Object.entries(art);
    expect(entries.length).toBeGreaterThan(0);
    const missing: string[] = [];
    for (const [name, a] of entries) {
      for (const p of [a.card, a.portrait, a.back]) {
        if (p && !exists(p)) missing.push(`${name}: ${p}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('Assets/ui/ e risorse statiche: CSS, HTML, manifest, dorsi, carte e token dei turni, sfondi', () => {
    const missing: string[] = [];
    const check = (label: string, path: string): void => {
      if (!exists(path)) missing.push(`${label}: ${path}`);
    };

    for (const css of listFiles(join(ROOT, 'src'), '.css')) {
      const text = readFileSync(css, 'utf8');
      for (const m of text.matchAll(/url\(['"]?(\/Assets\/[^'")?]+)['"]?\)/g)) {
        check(css, m[1].slice(1));
      }
    }
    for (const rel of ['index.html', 'public/manifest.webmanifest']) {
      const text = readFileSync(join(ROOT, rel), 'utf8');
      for (const m of text.matchAll(/["']\/?(Assets\/[^"'?]+)(?:\?[^"']*)?["']/g)) {
        check(rel, m[1]);
      }
    }

    const pagina = readFileSync(join(ROOT, 'src/ui/pagina.ts'), 'utf8');
    check('CARD_BACKS logo', 'Assets/ui/decor/card-back-logo.webp');
    check('CARD_BACKS logo thumb', 'Assets/ui/backs/logo-thumb.webp');
    for (const m of pagina.matchAll(/'([a-zA-Z0-9]+):([a-z0-9-]+)'/g)) {
      check(`CARD_BACKS ${m[1]}`, `Assets/ui/backs/${m[2]}.webp`);
      check(`CARD_BACKS ${m[1]} thumb`, `Assets/ui/backs/${m[2]}-thumb.webp`);
    }

    const vite = readFileSync(join(ROOT, 'src/ui/componenti/vite.ts'), 'utf8');
    for (const m of vite.matchAll(/'(Assets\/ui\/gravehold\/[^']+)'/g)) {
      check('GRAVEHOLD_BGS', m[1]);
    }
    const bgFiles = readdirSync(join(ROOT, 'public/Assets/ui/decor')).filter(f => /^battle-bg.*\.webp$/.test(f));
    expect(bgFiles.length).toBeGreaterThan(0);

    for (const c of ['p1', 'p2', 'p3', 'p4', 'p12', 'p34', 'nemesis', 'wild', 'back']) {
      check(`turn-card ${c}`, `Assets/ui/turn-cards/${c}.webp`);
    }
    for (const t of ['p1', 'p2', 'p3', 'p4', 'N']) {
      check(`turn-token ${t}`, `Assets/ui/turn-tokens/${t}.webp`);
    }
    for (const n of [1, 2, 3, 4]) {
      check(`players-${n}`, `Assets/ui/icons/players-${n}.png`);
    }
    expect(missing).toEqual([]);
  });

  it('coerenza tra i file: nemesi delle carte Specific, prodotti di carte e nemesi, battaglie', () => {
    const cards = checkCards(file('cards_nemesis.json')).value;
    const nemeses = checkNemeses(file('nemesis.json')).value;
    const products = checkProducts(file('products.json')).value;
    const setup = checkDeckSetup(file('deck-setup.json'));
    const names = new Set(nemeses.map(n => n.name));
    cards.filter(c => c.category === 'Specific').forEach(c => expect(names.has(String(c.nemesis)), `${c.id}: nemesi ${c.nemesis}`).toBe(true));
    cards.forEach(c => expect(c.boxCode in products, `${c.id}: prodotto ${c.boxCode}`).toBe(true));
    nemeses.filter(n => n.boxCode).forEach(n => expect(String(n.boxCode) in products, `${n.name}: prodotto ${n.boxCode}`).toBe(true));
    const battles = new Set(setup.battles.map(b => b.battle));
    nemeses.filter(n => n.battle !== null).forEach(n => expect(battles.has(Number(n.battle)), `${n.name}: battaglia ${n.battle}`).toBe(true));
  });
});

describe('dati sbagliati', () => {
  const good = (): Record<string, unknown>[] => {
    const data = file('cards_nemesis.json');
    if (!Array.isArray(data)) throw new Error('cards_nemesis.json non è un elenco');
    const list: unknown[] = data;
    return list.slice(0, 3).filter(isRecord);
  };

  it('carta con un campo mancante o un valore non ammesso: scartata, con id e campo nel problema', () => {
    const [a, b, c] = good();
    const broken = [{ ...a, category: 'Basik' }, { ...b, inNemesisDeck: 'sì' }, c];
    delete broken[2].hpVariable;
    const r = checkCards(broken);
    expect(r.value).toEqual([]);
    expect(r.problems.join('\n')).toContain(`carta ${a.id}: category deve essere uno di Basic, Upgraded, Specific`);
    expect(r.problems.join('\n')).toContain(`carta ${b.id}: inNemesisDeck deve essere true o false`);
    expect(r.problems.join('\n')).toContain(`carta ${c.id}: campo hpVariable mancante`);
  });

  it('carta del mazzo con Tier fuori da 1-3, Specific senza nemesi, id ripetuto', () => {
    const [a, b] = good();
    const r = checkCards([{ ...a, inNemesisDeck: true, tier: 0 }, { ...b, category: 'Specific', nemesis: null }, { ...b }]);
    expect(r.problems.some(p => p.includes(`carta ${a.id}: carta del mazzo nemesi con tier 0`))).toBe(true);
    expect(r.problems.some(p => p.includes(`carta ${b.id}: carta Specific senza nemesi`))).toBe(true);
    expect(r.problems.some(p => p.includes('id ripetuto'))).toBe(true);
  });

  it('file con la forma sbagliata: errore che ferma l\'avvio', () => {
    expect(() => checkCards({})).toThrow(/cards_nemesis\.json/);
    expect(() => checkNemeses(null)).toThrow(/nemesis\.json/);
    expect(() => checkProducts([])).toThrow(/products\.json/);
    expect(() => checkDeckSetup({ battles: [{ battle: 1, players: { 2: { basic: { 1: 1 } } } }] })).toThrow(/battaglia in posizione 0/);
    expect(checkNemeses([{ name: 'X', boxCode: 4 }]).problems[0]).toContain('nemesi X: boxCode');
    expect(checkProducts({ 'x': 'Y', '4': '' }).problems.length).toBe(2);
  });
});

// Scheda Nemesis della Biblioteca: nemeses.json e mages.json (non letti all'avvio). Ogni voce ha tutti i campi, gli uid sono
// unici, ogni percorso di immagine trova il suo file in public/ (0 mancanti), le immagini ci sono solo per le wave della collezione
describe('nemeses.json e mages.json', () => {
  const IMMAGINI = new Set(['image', 'imageBack', 'portrait', 'thumb', 'thumbBack', 'portraitThumb']);
  // tutti i percorsi non null di una voce (a qualsiasi profondità)
  const percorsi = (v: unknown): string[] => {
    if (Array.isArray(v)) return v.flatMap(percorsi);
    if (!isRecord(v)) return [];
    return Object.entries(v).flatMap(([k, x]) => (IMMAGINI.has(k) ? (typeof x === 'string' ? [x] : []) : percorsi(x)));
  };
  const wave = (code: string | null): number => (code ? parseInt(code, 10) : 0);
  const nemesi = checkSchedeNemesi(file('nemeses.json'));
  const maghi = checkSchedeMaghi(file('mages.json'));
  const carte = [...checkCards(file('cards_nemesis.json')).value, ...checkSupplyCards(file('cards_supply.json')).value,
    ...checkTreasureCards(file('cards_treasure.json')).value];

  it('ogni voce ha tutti i campi, con tipi e cartelle giuste', () => {
    expect(nemesi.problems).toEqual([]);
    expect(maghi.problems).toEqual([]);
    expect(nemesi.value.length).toBe(73);
    expect(maghi.value.length).toBe(104);
  });

  it('uid unici, anche tra le carte di cards_nemesis.json, cards_supply.json e cards_treasure.json', () => {
    const uid = carte.map(c => c.uid);
    expect(new Set(uid).size).toBe(uid.length);
    expect(new Set(nemesi.value.map(n => n.uid)).size).toBe(nemesi.value.length);
    expect(new Set(maghi.value.map(m => m.uid)).size).toBe(maghi.value.length);
  });

  it('tutti i percorsi di immagini e miniature trovano il file: 0 mancanti', () => {
    const tutti = [...nemesi.value, ...maghi.value].flatMap(percorsi);
    expect(tutti.length).toBeGreaterThan(500);
    expect(tutti.filter(p => !exists(p))).toEqual([]);
  });

  it('immagini solo per le wave della collezione (1, 2, 4, 5); le altre scatole hanno i campi a null', () => {
    [...nemesi.value, ...maghi.value].forEach(s => {
      const inCollezione = [1, 2, 4, 5].includes(wave(s.boxCode));
      const proprie = percorsi({ portrait: s.portrait, mat: s.mat, tokens: s.tokens });
      if (!inCollezione) expect(proprie, `${s.name}: scatola ${s.boxCode} fuori collezione`).toEqual([]);
    });
    expect(nemesi.value.some(n => n.name === 'Horde-Crone' && n.mat?.image)).toBe(true);
  });

  it('le carte delle nemesi sono collegate per uid a cards_nemesis.json, con la stessa immagine', () => {
    const per = new Map(checkCards(file('cards_nemesis.json')).value.map(c => [c.uid, c]));
    nemesi.value.forEach(n => n.cards.forEach(c => {
      const a = per.get(c.uid);
      expect(a, `${n.name}: carta ${c.uid} non è in cards_nemesis.json`).toBeDefined();
      expect(c.image, `${n.name}: ${c.name}`).toBe(a?.image);
    }));
  });

  it('ogni uid citato in nemeses.json e mages.json (carte, mano/mazzo iniziale e segni nei testi) esiste nei dati dell\'app', () => {
    const known = new Set<string>(carte.map(c => c.uid));
    for (const n of nemesi.value) {
      known.add(n.uid);
      for (const p of [n.mat, ...n.mats, ...n.tokens]) {
        if (p?.uid) known.add(p.uid);
      }
    }
    for (const m of maghi.value) {
      known.add(m.uid);
      for (const p of [m.mat, ...m.uniqueBreaches, ...m.tokens, ...m.cards]) {
        if (p?.uid) known.add(p.uid);
      }
    }
    // Orfani noti e documentati in src/dati/README.md (carte base comuni e 3 carte uniche assenti dal DataBase)
    const ORFANI_NOTI = new Set([
      "Aeon's End (Core Box)|page:Crystal (Aeon's End)",
      "Aeon's End (Core Box)|page:Spark (Aeon's End)",
      'War Eternal|page:Crystal (War Eternal)',
      'War Eternal|page:Spark (War Eternal)',
      'The New Age|page:Crystal (The New Age)',
      'The New Age|page:Spark',
      'Outcasts|page:Crystal',
      'Outcasts|page:Spark',
      'Outcasts|page:Entwined Amethyst',
      "The Ancients|page:Mazra's Studies",
      'Into The Wild|page:Rip, Help!'
    ]);
    const missing: string[] = [];
    const checkUid = (who: string, where: string, uid: string | null): void => {
      if (uid && !known.has(uid) && !ORFANI_NOTI.has(uid)) missing.push(`${who} (${where}): ${uid}`);
    };
    const tagRe = /\{(carta|token|mat):([^}]+)\}/g;
    for (const n of nemesi.value) {
      for (const c of n.cards) checkUid(n.name, 'cards', c.uid);
      for (const m of JSON.stringify(n).matchAll(tagRe)) checkUid(n.name, m[1], m[2]);
    }
    for (const m of maghi.value) {
      for (const c of m.startingHand) checkUid(m.name, 'startingHand', c.uid);
      for (const c of m.startingDeck) checkUid(m.name, 'startingDeck', c.uid);
      for (const t of JSON.stringify(m).matchAll(tagRe)) checkUid(m.name, t[1], t[2]);
    }
    expect(missing).toEqual([]);
  });

  it('i segni {carta:}, {token:}, {mat:} e il grassetto sono nei testi (nessun codice della wiki)', () => {
    const testi = JSON.stringify([...nemesi.value, ...maghi.value]);
    expect(/\{\{|'''/.test(testi)).toBe(false);
    // anomalia nota del DataBase, non corretta qui: due link wiki "[[...]]" restano nel timing dell'abilità di Claudia e Thraxir (Legacy of Gravehold)
    expect((testi.match(/\[\[/g) ?? []).length).toBeLessThanOrEqual(2);
    expect(/\{(carta|token|mat):[^}]+\}/.test(testi)).toBe(true);
  });

  it('le nemesi si leggono all\'avvio (per uid, per la ripresa) con caricaSchedeNemesi; i maghi no', () => {
    const avvio = readFileSync(join(ROOT, 'src', 'avvio.ts'), 'utf8');
    expect(avvio).toMatch(/caricaSchedeNemesi\(\)/);
    expect(avvio).not.toMatch(/mages\.json/);
  });

  it('voci sbagliate: campo mancante, immagine senza miniatura, fuori cartella, uid ripetuto, file non elenco', () => {
    const [n] = nemesi.value;
    const horde = nemesi.value.find(x => x.name === 'Horde-Crone');
    if (!horde?.mat?.image) throw new Error('Horde-Crone senza plancia');
    const senzaCampo: Record<string, unknown> = { ...n };
    delete senzaCampo.rules;
    const r = checkSchedeNemesi([senzaCampo, { ...horde, portraitThumb: null, portrait: horde.portrait },
      { ...horde, uid: 'X|1', mat: { ...horde.mat, image: 'Data/Supply/x.webp', thumb: 'thumbs/Supply/x.webp' } },
      { ...horde, uid: 'X|2', mat: { ...horde.mat, thumb: 'thumbs/altro.webp' } }, { ...horde }]);
    expect(r.value.length).toBe(0);
    const testo = r.problems.join('\n');
    expect(testo).toContain(`nemeses.json, ${n.name}: campo rules mancante`);
    expect(testo).toContain('portrait: immagine e miniatura devono esserci tutte e due o nessuna');
    expect(testo).toContain('deve essere in Data/Nemesis/');
    expect(testo).toContain('la miniatura thumbs/altro.webp non corrisponde');
    expect(testo).toContain('uid ripetuto');
    const [m] = maghi.value;
    expect(checkSchedeMaghi([{ ...m, ability: null }]).problems.join('\n')).toContain('ability deve essere un oggetto');
    expect(() => checkSchedeMaghi({})).toThrow(/mages\.json/);
  });
});

// Biblioteca: cards_supply.json e cards_treasure.json non si leggono all'avvio (le leggerà la biblioteca), ma sono
// controllati come le altre carte: ogni campo, i tipi, il costo numerico e le immagini che esistono davvero
describe('carte della biblioteca (supply e tesori)', () => {
  const products = checkProducts(file('products.json')).value;

  it('cards_supply.json: Gem, Relic o Spell, costo numerico, immagine e miniatura che esistono', () => {
    const data = file('cards_supply.json');
    const r = checkSupplyCards(data);
    expect(r.problems).toEqual([]);
    expect(Array.isArray(data) && r.value.length === data.length).toBe(true);
    expect(r.value.length).toBeGreaterThan(50);
    expect(new Set(r.value.map(c => c.type))).toEqual(new Set(['Gem', 'Relic', 'Spell']));
    r.value.forEach(c => {
      expect(Number.isInteger(c.cost) && c.cost >= 0, `${c.id}: costo intero non negativo (è ${c.cost})`).toBe(true);
      expect(exists(c.image), `${c.id}: ${c.image}`).toBe(true);
      expect(exists(c.thumb), `${c.id}: ${c.thumb}`).toBe(true);
      expect(c.boxCode in products, `${c.id}: prodotto ${c.boxCode}`).toBe(true);
    });
  });

  it('cards_treasure.json: Treasured (livello 1) o Treasure Level 1-3, immagine e miniatura che esistono', () => {
    const data = file('cards_treasure.json');
    const r = checkTreasureCards(data);
    expect(r.problems).toEqual([]);
    expect(Array.isArray(data) && r.value.length === data.length).toBe(true);
    expect(r.value.length).toBeGreaterThan(50);
    expect(new Set(r.value.map(c => c.level))).toEqual(new Set([1, 2, 3]));
    r.value.forEach(c => {
      expect(exists(c.image), `${c.id}: ${c.image}`).toBe(true);
      expect(exists(c.thumb), `${c.id}: ${c.thumb}`).toBe(true);
      expect(c.boxCode in products, `${c.id}: prodotto ${c.boxCode}`).toBe(true);
    });
  });

  it('non si leggono all\'avvio', () => {
    expect(readFileSync(join(ROOT, 'src', 'avvio.ts'), 'utf8')).not.toMatch(/cards_(supply|treasure)|mechanics\.json/);
  });

  it('mechanics.json: solo le meccaniche delle supply, nomi unici e ordinati, ogni campo com\'è scritto', () => {
    const r = checkMechanics(file('mechanics.json'));
    expect(r.problems).toEqual([]);
    const names = r.value.map(m => m.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })));
    // "name" è il nome nell'app, "dbName" quello del DataBase: uguali salvo i rinomini della tabella di import-db.py
    r.value.forEach(m => {
      expect(m.it, m.name).toBeNull();
      expect(m.cards, m.name).toBeGreaterThanOrEqual(0);
      if (m.name !== m.dbName) expect(RINOMINI.get(m.dbName), m.dbName).toBe(m.name);
    });
  });

  it('mechanics.json: i conteggi delle carte tornano con cards_supply.json, ogni meccanica delle supply c\'è', () => {
    const r = checkMechanics(file('mechanics.json')).value;
    const byName = new Map(r.map(m => [m.name, m]));
    const supply = checkSupplyCards(file('cards_supply.json')).value;
    const count = new Map<string, number>();
    supply.forEach(c => c.mechanics.forEach(m => count.set(m, (count.get(m) ?? 0) + 1)));
    // le meccaniche delle carte supply sono tutte in mechanics.json, con lo stesso conteggio
    count.forEach((n, name) => {
      expect(byName.get(name), `${name}: manca in mechanics.json`).toBeDefined();
      expect(byName.get(name)!.cards, `${name}: conteggio`).toBe(n);
    });
    // e le altre voci hanno zero carte
    r.forEach(m => expect(m.cards, m.name).toBe(count.get(m.name) ?? 0));
  });

  it('nessun nome originale rinominato resta nelle carte (cards_supply.json e cards_treasure.json)', () => {
    const tutte = [...checkSupplyCards(file('cards_supply.json')).value, ...checkTreasureCards(file('cards_treasure.json')).value];
    tutte.forEach(c => c.mechanics.forEach(m => expect(RINOMINI.has(m), `${c.id}: ${m}`).toBe(false)));
    expect(tutte.some(c => c.mechanics.includes('Dual Breach'))).toBe(true);
  });

  it('box, miniExpansion e boxCode dicono la stessa scatola (products.json); le nemesi non hanno meccaniche', () => {
    const products = checkProducts(file('products.json')).value;
    const cardsNem = checkCards(file('cards_nemesis.json')).value;
    const all = [...cardsNem, ...checkSupplyCards(file('cards_supply.json')).value,
      ...checkTreasureCards(file('cards_treasure.json')).value];
    all.forEach(c => {
      const expected = (c.miniExpansion ?? c.box ?? '').toLowerCase();
      expect(String(products[c.boxCode] ?? '').toLowerCase(), `${c.id}: boxCode ${c.boxCode}`).toBe(expected);
    });
    cardsNem.forEach(c => expect(c.mechanics, `${c.id}: meccaniche`).toEqual([]));
  });

  it('id unici in ciascun file', () => {
    const supply = checkSupplyCards(file('cards_supply.json')).value.map(c => c.id);
    const treasure = checkTreasureCards(file('cards_treasure.json')).value.map(c => c.id);
    expect(new Set(supply).size).toBe(supply.length);
    expect(new Set(treasure).size).toBe(treasure.length);
  });

  it('carte sbagliate: tipo non ammesso, costo testo, livello che non torna con il Type, file fuori cartella', () => {
    const [s] = checkSupplyCards(file('cards_supply.json')).value;
    const [t] = checkTreasureCards(file('cards_treasure.json')).value;
    const supply = checkSupplyCards([{ ...s, type: 'Curse' }, { ...s, id: 'X-2', cost: '5' }]);
    expect(supply.value).toEqual([]);
    expect(supply.problems.join('\n')).toContain(`carta ${s.id}: type deve essere uno di Gem, Relic, Spell`);
    expect(supply.problems.join('\n')).toContain('carta X-2: cost deve essere un numero');
    const treasure = checkTreasureCards([{ ...t, level: 2 }, { ...t, id: 'X-3', image: 'Data/Supply/x.webp' }]);
    expect(treasure.problems.join('\n')).toContain(`carta ${t.id}: level 2 non corrisponde al Type "${t.type}"`);
    expect(treasure.problems.join('\n')).toContain('carta X-3: image deve essere in Data/Treasure/');
    expect(() => checkSupplyCards({})).toThrow(/cards_supply\.json/);
  });

  it('immagine e miniatura stanno nella cartella "<boxCode>_<BoxName>" della scatola', () => {
    const [s] = checkSupplyCards(file('cards_supply.json')).value;
    expect(s.image.startsWith(`Data/Supply/${s.boxCode}_`)).toBe(true);
    // cartella del solo codice (formato vecchio) o di un'altra scatola: carta scartata
    const vecchio = checkSupplyCards([{ ...s, image: `Data/Supply/${s.boxCode}/Gem/x.webp` }]);
    expect(vecchio.value).toEqual([]);
    expect(vecchio.problems.join('\n')).toContain(`image deve stare nella cartella "${s.boxCode}_<scatola>"`);
    const altra = checkSupplyCards([{ ...s, boxCode: '99' }]);
    expect(altra.problems.join('\n')).toContain('thumb deve stare nella cartella "99_<scatola>"');
  });
});
