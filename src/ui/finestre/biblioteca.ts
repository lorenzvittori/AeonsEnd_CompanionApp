// ui/finestre/biblioteca.ts: la Biblioteca, a tutto schermo dal menu iniziale. Testata con il titolo e la sezione in una
// tendina (Nemesi, Mercato, Tesori, Preferiti). Mercato: una riga di filtri (ricerca, set, meccaniche, costo, preferite),
// i chip dei filtri attivi, le carte (caroselli per costo, o una griglia con un costo solo) e la barra con le categorie.
// Tesori: filtri (ricerca, set, preferite), categorie del livello (dove ci sono), carte in griglia in ordine alfabetico.
// Nemesi: due schede (Carte generiche con Basic e Upgraded Basic; Nemesi vuota): filtri e caroselli per Tier (regole/biblioteca-nemesi.ts).
// Preferiti: le carte con la stella (Mercato, Tesori e Nemesi), in griglia. Toccando una carta, lo zoom.
// Stato separato dalla partita: aprire la Biblioteca non tocca il mazzo, i turni o il salvataggio.
// I dati (carte, tesori, meccaniche, categoria) sono in biblioteca-dati.ts; le preferite in biblioteca-preferiti.ts.
// Oltre 500 righe: un solo openLibrary con lo stato condiviso da tutti i disegni; dividerlo vorrebbe dire passare lo stato.
// Livello 6 (finestre). Dipende da: regole/biblioteca.ts, regole/biblioteca-nemesi.ts, regole/tesori.ts, dati/, stato/catalogo.ts, ui/ base (testi,
// dom, pagina, colori-meccaniche), ui/componenti/dialoghi.ts (updateInert), ui/finestre/biblioteca-*.ts.
// Usato da: ui/schermate/menu.ts (pulsante Biblioteca). Stile: biblioteca.css.

import { T } from '../testi.ts';
import { el, icon } from '../dom.ts';
import { updateInert } from '../componenti/dialoghi.ts';
import { app, startLayer } from '../pagina.ts';
import { catalogo } from '../../stato/catalogo.ts';
import type { Carta, CartaSupply, CartaTesoro, TipoSupply } from '../../tipi/dati.ts';
import { boxEntroAmbito } from '../../regole/biblioteca-box.ts';
import { CATEGORIE_MERCATO, chiaveCarta, etichettaCosto, fasciaCosto, filtra, meccanicheConTipi, meccanicheDi,
  meccanicheDiCategoria, raggruppaPerCosto, setPresenti } from '../../regole/biblioteca.ts';
import { LIVELLI_TESORO, categorieTesoro, filtraTesori } from '../../regole/tesori.ts';
import type { LivelloTesoro } from '../../regole/tesori.ts';
import { COLORE_TIPO_NEMESI, SEZIONE_NEMESI, TIER_NEMESI, TIPI_NEMESI, carteGeneriche, filtraNemesi,
  raggruppaPerTier } from '../../regole/biblioteca-nemesi.ts';
import type { CategoriaGenerica } from '../../regole/biblioteca-nemesi.ts';
import { coloreMeccanica } from '../colori-meccaniche.ts';
import { iconaCarteBase, iconaCartePotenziate, iconaCategoria, iconaLente, iconaMeccaniche, iconaScheda, iconaSet, iconaSezione, iconaStella,
  iconaTier, iconaTipologia } from './biblioteca-icone.ts';
import { adattaEtichetteIn, disconnettiEtichette, messaggio, voceCarta } from './biblioteca-carte.ts';
import type { CartaBiblioteca } from './biblioteca-carte.ts';
import { apriZoomCarta } from './biblioteca-zoom.ts';
import { aggiornaStelle } from './biblioteca-stella.ts';
import { ascoltaPreferite, preferite } from './biblioteca-preferiti.ts';
import { creaChip, creaMenuFiltro } from './biblioteca-filtri.ts';
import type { MenuFiltro, VoceFiltro } from './biblioteca-filtri.ts';
import { caricaCarte, caricaMeccaniche, caricaTesori, carteLette, leggiBoxGlobali, leggiPreferenze, meccanicheLette,
  salvaBoxGlobali, salvaPreferenze, tesoriLetti } from './biblioteca-dati.ts';

// Il filtro Box (espansioni) è globale: sta in testata, è uno stato solo per tutte le sezioni, salvato dal menu principale
// (dal setup vale solo per quell'apertura).
// Le sezioni della tendina. Nemesi è in arrivo (nessuna carta ancora)
type Scheda = 'nemesi' | 'mercato' | 'tesori' | 'preferiti';
const SCHEDE: readonly Scheda[] = ['nemesi', 'mercato', 'tesori', 'preferiti'];
// Le sezioni in cui sta una carta preferita (il filtro della sezione Preferiti)
const SEZIONI_CARTE: readonly Scheda[] = ['nemesi', 'mercato', 'tesori'];
// Chiave delle preferite: le carte del Mercato e quelle dei Tesori hanno sezioni diverse (non si confondono)
const SEZIONE_MERCATO = 'mercato';
const SEZIONE_TESORI = 'tesori';
// Le due schede della sezione Nemesi (barra inferiore): le carte generiche, e la Nemesi, ancora vuota
// Le tre schede della sezione Nemesi (barra inferiore): Carte Base e Carte Base Potenziate (stesso componente, categoria
// diversa) e Nemesis (vuota). Lo stato iniziale è Carte Base
type SchedaNemesi = 'basic' | 'upgraded' | 'nemesis';
const SCHEDE_NEMESI: readonly SchedaNemesi[] = ['basic', 'upgraded', 'nemesis'];
// La categoria dei dati per le due schede di carte (Basic o Upgraded Basic del database)
const CATEGORIA_SCHEDA: Partial<Record<SchedaNemesi, CategoriaGenerica>> = { basic: 'Basic', upgraded: 'Upgraded' };
// Valore del menu Tier che non filtra (Tutti)
const TIER_TUTTI = 'tutti';

// Apertura dalla preparazione della partita: sezione (Mercato o Tesori) e set preselezionati. Sono temporanei: si
// applicano a questa apertura soltanto e non toccano le preferenze salvate (categoria del Mercato). mbito (Preparazione):
// i soli Box che si possono scegliere, cioe i Box della partita; senza mbito si possono scegliere tutti
export interface PreselezioneBiblioteca {
  scheda: 'mercato' | 'tesori';
  set: readonly string[];
  ambito?: readonly string[];
}

// Tutte le espansioni dei dati (supply, Tesori e carte nemesi): il filtro Box mostra sempre questo elenco, uguale in ogni sezione
function espansioniBiblioteca(): { codice: string; nome: string }[] {
  return setPresenti([...catalogo.allCards, ...(carteLette() ?? []), ...(tesoriLetti() ?? [])], catalogo.products);
}

export function openLibrary(trigger?: HTMLElement | null, preselezione?: PreselezioneBiblioteca): void {
  // Il filtro Box è globale: dal menu principale è la selezione salvata; dal setup è la scatola della collezione, solo
  // per questa apertura (non si salva, e la selezione salvata resta com'era)
  const dalSetup = preselezione !== undefined;
  const ambito = preselezione?.ambito ? new Set(preselezione.ambito) : null;
  const boxIniziali = preselezione
    ? (ambito ? boxEntroAmbito(new Set(preselezione.set), ambito) : preselezione.set)
    : leggiBoxGlobali(new Set(espansioniBiblioteca().map(s => s.codice)));
  const stato = {
    scheda: (preselezione?.scheda ?? 'mercato') as Scheda,
    preferenze: leggiPreferenze(),
    ricerca: '',
    set: new Set<string>(boxIniziali),
    meccaniche: new Set<string>(),
    costi: new Set<number>(),
    soloPreferite: false,
    // Vuoto = tutte le sezioni (come per gli altri filtri: vuoto non filtra)
    sezioni: new Set<string>(),
    // Tesori: il livello scelto e la sua categoria (nei livelli senza categorie non conta)
    livello: 1 as LivelloTesoro,
    categoriaTesori: 'Gem' as TipoSupply,
    // Nemesi: la scheda (carte generiche o Nemesi), la categoria Basic / Upgraded Basic, le tipologie (OR) e il Tier
    // (null = Tutti)
    schedaNemesi: 'basic' as SchedaNemesi,
    tipi: new Set<string>(),
    tier: null as number | null
  };

  const layer = el('div', 'collection-screen biblioteca');
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', T.library);

  // Testata (44 px): "BIBLIOTECA · Mercato ⌄", con la sezione in una tendina senza box, e la X a destra (la X chiude;
  // Indietro chiude per prima la carta ingrandita, poi la Biblioteca)
  const head = el('div', 'collection-head biblioteca-head');
  const chiudi = el('button', 'ae-icon-button');
  chiudi.type = 'button';
  chiudi.setAttribute('aria-label', T.close);
  chiudi.appendChild(icon('close'));
  const testoScheda: Record<Scheda, string> = {
    nemesi: T.libraryNemesis, mercato: T.libraryMarket, tesori: T.libraryTreasures, preferiti: T.libraryFavorites
  };
  const titoloGruppo = el('div', 'biblioteca-title');
  const sezioneBtn = el('button', 'biblioteca-section-btn');
  sezioneBtn.type = 'button';
  sezioneBtn.setAttribute('aria-haspopup', 'true');
  sezioneBtn.setAttribute('aria-expanded', 'false');
  // Icona della sezione corrente, prima del nome (disegnaFiltri la aggiorna)
  const sezioneIcona = el('span', 'biblioteca-section-icon');
  sezioneIcona.setAttribute('aria-hidden', 'true');
  const sezioneNome = el('span', 'biblioteca-section-name');
  const freccia = el('span', 'biblioteca-chevron');
  freccia.setAttribute('aria-hidden', 'true');
  sezioneBtn.append(sezioneIcona, sezioneNome, freccia);
  const menuSezione = el('div', 'biblioteca-section-menu');
  menuSezione.setAttribute('role', 'group');
  menuSezione.setAttribute('aria-label', T.libraryTabs);
  menuSezione.hidden = true;
  const bottoniScheda = new Map<Scheda, HTMLButtonElement>();
  SCHEDE.forEach(s => {
    const b = el('button', 'biblioteca-section-option');
    b.type = 'button';
    const iconaVoce = el('span', 'biblioteca-section-option-icon');
    iconaVoce.setAttribute('aria-hidden', 'true');
    iconaVoce.appendChild(iconaScheda(s));
    b.append(iconaVoce, el('span', 'biblioteca-section-option-name', testoScheda[s]));
    b.addEventListener('click', () => {
      stato.scheda = s;
      // I Tesori e le Nemesi non hanno meccaniche né costo: quei due filtri si azzerano entrando nella sezione.
      // Tipologia e Tier non si azzerano qui: restano fino alla chiusura della Biblioteca
      if (s === 'tesori' || s === 'nemesi') { stato.meccaniche.clear(); stato.costi.clear(); }
      apriMenuSezione(false);
      disegnaTutto();
    });
    bottoniScheda.set(s, b);
    menuSezione.append(b);
  });
  const punto = el('span', 'biblioteca-title-dot');
  punto.setAttribute('aria-hidden', 'true');
  titoloGruppo.append(el('h2', 'collection-title', T.library), punto, sezioneBtn, menuSezione);
  // A destra: uno spazio, un separatore sottile e il filtro Box (globale), poi la X. Il Box si inserisce più sotto
  const spazioTesta = el('span', 'biblioteca-head-spazio');
  const separatoreTesta = el('span', 'biblioteca-head-sep');
  separatoreTesta.setAttribute('aria-hidden', 'true');
  head.append(titoloGruppo, spazioTesta, separatoreTesta, chiudi);
  let menuSezioneAperto = false;
  function apriMenuSezione(aperto: boolean): void {
    menuSezioneAperto = aperto;
    menuSezione.hidden = !aperto;
    sezioneBtn.setAttribute('aria-expanded', String(aperto));
  }
  sezioneBtn.addEventListener('click', () => apriMenuSezione(!menuSezioneAperto));

  // --- Barra dei filtri: una riga. [Cerca...] [Sezione] [Meccaniche] [Costo] [Tipologia] [Tier] [Stella]
  // (Sezione solo nei Preferiti, Meccaniche e Costo non nei Tesori e nelle Nemesi; il filtro Box sta in testata)
  const filtri = el('div', 'biblioteca-filters');
  const riga = el('div', 'biblioteca-row');

  // Il box della ricerca mostra la lente e "Cerca..." (o la ricerca attiva); toccandolo si apre il campo sovrapposto
  let ricercaAperta = false;
  const cercaBtn = el('button', 'biblioteca-search-btn');
  cercaBtn.type = 'button';
  cercaBtn.setAttribute('aria-label', T.librarySearch);
  cercaBtn.setAttribute('aria-expanded', 'false');
  const cercaTesto = el('span', 'biblioteca-search-text', T.librarySearchPlaceholder);
  cercaBtn.append(iconaLente(), cercaTesto);
  // Il campo di ricerca si sovrappone alle carte (sotto la barra dei filtri), con il fuoco
  const ricercaPop = el('div', 'biblioteca-search-pop');
  ricercaPop.hidden = true;
  const cerca = el('input');
  cerca.type = 'search';
  cerca.placeholder = T.librarySearch;
  cerca.setAttribute('aria-label', T.librarySearch);
  cerca.autocomplete = 'off';
  const cancella = el('button', 'biblioteca-search-clear');
  cancella.type = 'button';
  cancella.setAttribute('aria-label', T.librarySearchClear);
  cancella.appendChild(icon('close'));
  ricercaPop.append(cerca, cancella);
  function apriRicerca(aperta: boolean): void {
    ricercaAperta = aperta;
    ricercaPop.hidden = !aperta;
    cercaBtn.setAttribute('aria-expanded', String(aperta));
    if (aperta) cerca.focus();
  }
  cercaBtn.addEventListener('click', () => apriRicerca(!ricercaAperta));
  cerca.addEventListener('input', () => { stato.ricerca = cerca.value; disegnaTutto(); });
  cancella.addEventListener('click', () => {
    cerca.value = '';
    stato.ricerca = '';
    disegnaTutto();
    cerca.focus();
  });

  // Le carte su cui si calcolano le voci dei menu: nel Mercato la categoria scelta, nei Preferiti le carte preferite
  const carteAttive = (): CartaSupply[] => {
    const base = carteLette() ?? [];
    if (stato.scheda === 'preferiti') return base.filter(c => preferite().has(chiaveCarta(SEZIONE_MERCATO, c)));
    return base.filter(c => c.type === stato.preferenze.categoria);
  };
  // Una carta generica come voce della Biblioteca: la miniatura e il box (nessuna meccanica nelle nemesi)
  const cartaVoce = (c: Carta): CartaBiblioteca => ({
    name: c.name, image: c.image, thumb: c.thumb ?? c.image, box: c.box ?? '', miniExpansion: c.miniExpansion, mechanics: c.mechanics
  });

  // Il box del filtro Sezione (solo nei Preferiti)
  const menuSezioni = creaMenuFiltro({
    titolo: T.librarySectionFilter,
    icona: iconaSezione(),
    voci: () => SEZIONI_CARTE.map(s => ({ valore: s, testo: testoScheda[s] })),
    scelti: () => stato.sezioni,
    applica: scelti => { stato.sezioni = scelti; disegnaTutto(); }
  });
  const menuMeccaniche = creaMenuFiltro({
    titolo: T.libraryMechanics,
    icona: iconaMeccaniche(),
    voci: () => {
      // Nei Preferiti: solo le meccaniche delle preferite. Nel Mercato: tutte le meccaniche, con il tipo accanto; quelle
      // che non hanno carte nella categoria scelta restano visibili ma non si possono scegliere
      if (stato.scheda === 'preferiti') {
        return meccanicheDi(carteAttive(), meccanicheLette())
          .map((m): VoceFiltro => ({ valore: m.name, testo: m.name, conteggio: m.carte, colore: coloreMeccanica(m.name) }));
      }
      const carte = carteLette() ?? [];
      const nellaCategoria = new Set(meccanicheDiCategoria(carte, meccanicheLette(), stato.preferenze.categoria).map(m => m.name));
      return meccanicheConTipi(carte, meccanicheLette()).map((m): VoceFiltro => ({
        valore: m.name, testo: m.name, conteggio: m.carte, colore: coloreMeccanica(m.name),
        tipi: m.tipi, disabilitata: !nellaCategoria.has(m.name),
      }));
    },
    scelti: () => stato.meccaniche,
    applica: scelti => { stato.meccaniche = scelti; disegnaTutto(); }
  });
  // Il box del costo: il simbolo Aether (dorato, dal progetto) al posto della scritta
  const aether = el('span', 'aether-icon');
  aether.setAttribute('aria-hidden', 'true');
  const menuCosto = creaMenuFiltro({
    titolo: T.libraryCost,
    icona: aether,
    voci: () => [...new Set(carteAttive().map(c => fasciaCosto(c.cost)))].sort((a, b) => a - b)
      .map(f => ({ valore: String(f), testo: etichettaCosto(f) })),
    scelti: () => new Set([...stato.costi].map(String)),
    applica: scelti => { stato.costi = new Set([...scelti].map(Number)); disegnaTutto(); }
  });
  // Nelle Nemesi: la tipologia (Attack, Minion, Power, più scelte in OR) e il Tier (una scelta sola, Tutti di base)
  const menuTipi = creaMenuFiltro({
    titolo: T.libraryTypes,
    icona: iconaTipologia(),
    voci: () => TIPI_NEMESI.map((t): VoceFiltro => ({ valore: t, testo: t, colore: COLORE_TIPO_NEMESI[t], tagTipo: true })),
    scelti: () => stato.tipi,
    applica: scelti => { stato.tipi = scelti; disegnaTutto(); }
  });
  const menuTier = creaMenuFiltro({
    titolo: T.libraryTierFilter,
    icona: iconaTier(),
    unica: true,
    voci: () => [{ valore: TIER_TUTTI, testo: T.libraryAll },
      ...TIER_NEMESI.map((n): VoceFiltro => ({ valore: String(n), testo: T.libraryTier(n) }))],
    scelti: () => new Set([stato.tier === null ? TIER_TUTTI : String(stato.tier)]),
    applica: scelti => {
      const scelto = [...scelti].find(v => v !== TIER_TUTTI);
      stato.tier = scelto === undefined ? null : Number(scelto);
      disegnaTutto();
    }
  });
  // Il box Espansioni dell'intestazione (il filtro globale): solo icona e freccia; il numero delle espansioni scelte sopra
  const contatoreBox = el('span', 'biblioteca-box-count');
  contatoreBox.setAttribute('aria-hidden', 'true');
  const iconaBox = el('span', 'biblioteca-box-icona');
  iconaBox.append(iconaSet(), contatoreBox);
  const menuBox = creaMenuFiltro({
    titolo: T.librarySets,
    icona: iconaBox,
    testata: true,
    albero: true,
    // Il numero sull'icona segue la bozza mentre si sceglie; a menu chiuso senza Applica torna a quello del filtro
    sulleScelte: scelti => {
      const n = (scelti ?? stato.set).size;
      menuBox.box.classList.toggle('is-active', n > 0);
      contatoreBox.textContent = String(n);
      contatoreBox.hidden = n === 0;
    },
    // Sempre tutte le espansioni dei dati, in ogni sezione (il menu le raggruppa per wave)
    voci: () => espansioniBiblioteca().filter(s => !ambito || ambito.has(s.codice)).map(s => ({ valore: s.codice, testo: s.nome })),
    scelti: () => stato.set,
    applica: scelti => {
      stato.set = ambito ? boxEntroAmbito(scelti, ambito) : scelti;
      // Dal setup la scelta è solo per questa apertura: il filtro salvato non cambia
      if (!dalSetup) salvaBoxGlobali([...scelti]);
      disegnaTutto();
    }
  });
  head.insertBefore(menuBox.wrap, chiudi);

  const menuFiltri: MenuFiltro[] = [menuSezioni, menuMeccaniche, menuCosto, menuTipi, menuTier];
  // Tutti i menu che si chiudono con un tocco fuori o con Esc (il Box compreso)
  const tuttiMenu: MenuFiltro[] = [menuBox, ...menuFiltri];

  // La stella a destra: filtro a interruttore, mostra solo le preferite della sezione e categoria correnti
  const stellaFiltro = el('button', 'biblioteca-filter-star');
  stellaFiltro.type = 'button';
  stellaFiltro.setAttribute('aria-label', T.libraryFavoritesOnly);
  stellaFiltro.appendChild(iconaStella());
  stellaFiltro.addEventListener('click', () => { stato.soloPreferite = !stato.soloPreferite; disegnaTutto(); });

  riga.append(cercaBtn, ...menuFiltri.map(m => m.wrap), stellaFiltro);
  filtri.append(riga, ricercaPop);

  // Chip dei filtri attivi (una riga che scorre in orizzontale; "Azzera tutti" resta fisso a destra)
  const attivi = el('div', 'biblioteca-active');
  const attiviLista = el('div', 'biblioteca-active-list');
  const azzeraTutti = el('button', 'biblioteca-active-clear', T.libraryClearAll);
  azzeraTutti.type = 'button';
  attivi.append(attiviLista, azzeraTutti);
  azzeraTutti.addEventListener('click', () => {
    stato.ricerca = '';
    // Con l'ambito (Preparazione) i Box tornano tutti i Box della partita: non si esce dall'ambito
    stato.set = ambito ? new Set(ambito) : new Set<string>();
    stato.meccaniche.clear();
    stato.costi.clear();
    stato.soloPreferite = false;
    stato.sezioni.clear();
    stato.tipi.clear();
    // Il filtro Box non è di questa barra: resta com'è (si cambia dal Box in testata)
    stato.tier = null;
    cerca.value = '';
    disegnaTutto();
  });

  // Barra superiore dei Tesori: le categorie del livello (Gemme, Reliquie, Incantesimi), solo dove il livello le ha
  const sottocategorie = el('nav', 'biblioteca-subcats');
  sottocategorie.setAttribute('aria-label', T.libraryTreasureCategories);

  // Area centrale scorrevole: i gruppi di costo, la griglia, o le preferite
  const corpo = el('div', 'biblioteca-body');

  // Barra inferiore: le tre categorie del Mercato
  const categorie = el('nav', 'biblioteca-categories');
  categorie.setAttribute('aria-label', T.libraryCategories);
  const testoCategoria: Record<TipoSupply, string> = { Gem: T.libraryGems, Relic: T.libraryRelics, Spell: T.librarySpells };
  const bottoniCategoria = new Map<TipoSupply, HTMLButtonElement>();
  CATEGORIE_MERCATO.forEach(c => {
    const b = el('button', 'biblioteca-category');
    b.type = 'button';
    b.append(iconaCategoria(c), el('span', 'biblioteca-category-label', testoCategoria[c]));
    b.addEventListener('click', () => {
      stato.preferenze = { ...stato.preferenze, categoria: c };
      salvaPreferenze(stato.preferenze);
      disegnaTutto();
    });
    bottoniCategoria.set(c, b);
    categorie.append(b);
  });

  // Barra inferiore dei Tesori: i quattro livelli, una sola scritta ("Lv. 1"...), l'indicatore dorato sopra
  const livelli = el('nav', 'biblioteca-levels');
  livelli.setAttribute('aria-label', T.libraryTreasureLevels);
  const bottoniLivello = new Map<LivelloTesoro, HTMLButtonElement>();
  LIVELLI_TESORO.forEach(l => {
    const b = el('button', 'biblioteca-level');
    b.type = 'button';
    b.append(el('span', 'biblioteca-level-label', T.libraryLevel(l)));
    b.addEventListener('click', () => {
      stato.livello = l;
      // Cambiando livello si sceglie la prima categoria del nuovo livello
      stato.categoriaTesori = categorieTesoro(l)[0] ?? 'Gem';
      disegnaTutto();
    });
    bottoniLivello.set(l, b);
    livelli.append(b);
  });

  // Nemesi: la barra inferiore con le tre schede (un terzo ciascuna): Carte Base, Carte Base Potenziate, Nemesis
  const schedeNemesi = el('nav', 'biblioteca-categories biblioteca-generiche-tabs');
  schedeNemesi.setAttribute('aria-label', T.libraryNemesisTabs);
  const testoSchedeNemesi: Record<SchedaNemesi, string> = {
    basic: T.libraryBasicCards, upgraded: T.libraryUpgradedCards, nemesis: T.libraryNemesis
  };
  const bottoniSchedaNemesi = new Map<SchedaNemesi, HTMLButtonElement>();
  SCHEDE_NEMESI.forEach(s => {
    const b = el('button', 'biblioteca-category biblioteca-generiche-tab');
    b.type = 'button';
    const icona = s === 'basic' ? iconaCarteBase() : s === 'upgraded' ? iconaCartePotenziate() : iconaScheda('nemesi');
    b.append(icona, el('span', 'biblioteca-category-label', testoSchedeNemesi[s]));
    b.addEventListener('click', () => cambiaSchedaNemesi(s));
    bottoniSchedaNemesi.set(s, b);
    schedeNemesi.append(b);
  });
  // Ogni scheda di carte ha la sua posizione di scorrimento: tornandoci si ritrova dov'eri. Scegliere un'altra scheda
  // non azzera i filtri
  const scorrimentoNemesi = new Map<SchedaNemesi, number>();
  function cambiaSchedaNemesi(s: SchedaNemesi): void {
    if (stato.schedaNemesi === s) return;
    if (CATEGORIA_SCHEDA[stato.schedaNemesi]) scorrimentoNemesi.set(stato.schedaNemesi, corpo.scrollTop);
    stato.schedaNemesi = s;
    disegnaTutto();
    corpo.scrollTop = scorrimentoNemesi.get(s) ?? 0;
  }

  layer.append(head, filtri, attivi, sottocategorie, corpo, categorie, livelli, schedeNemesi);

  // --- Disegno ---

  // La riga dei filtri: il testo e lo stato dei box, la stella e la sezione secondo la scheda
  function disegnaFiltri(): void {
    sezioneNome.textContent = testoScheda[stato.scheda];
    sezioneIcona.replaceChildren(iconaScheda(stato.scheda));
    bottoniScheda.forEach((b, s) => {
      const attiva = s === stato.scheda;
      b.classList.toggle('is-active', attiva);
      b.setAttribute('aria-pressed', String(attiva));
    });
    const mercato = stato.scheda === 'mercato';
    const tesori = stato.scheda === 'tesori';
    const nemesi = stato.scheda === 'nemesi';
    const preferiteView = stato.scheda === 'preferiti';
    // Nella scheda Nemesis (vuota) non ci sono filtri: solo la sezione, il Box e la barra inferiore
    const schedaVuota = nemesi && stato.schedaNemesi === 'nemesis';
    filtri.hidden = schedaVuota;
    schedeNemesi.hidden = !nemesi;
    categorie.hidden = !mercato;
    livelli.hidden = !tesori;
    menuSezioni.wrap.hidden = !preferiteView;
    menuMeccaniche.wrap.hidden = tesori || nemesi;
    menuCosto.wrap.hidden = tesori || nemesi;
    menuTipi.wrap.hidden = !nemesi;
    menuTier.wrap.hidden = !nemesi;
    stellaFiltro.hidden = !(mercato || tesori || nemesi);
    stellaFiltro.classList.toggle('is-active', stato.soloPreferite);
    stellaFiltro.setAttribute('aria-pressed', String(stato.soloPreferite));
    const attivoBox = (m: MenuFiltro, on: boolean) => m.box.classList.toggle('is-active', on);
    attivoBox(menuSezioni, stato.sezioni.size > 0);
    // Il Box in testata: il numero delle espansioni scelte (nascosto a zero) e l'icona dorata quando ce n'è almeno una
    attivoBox(menuBox, stato.set.size > 0);
    contatoreBox.textContent = String(stato.set.size);
    contatoreBox.hidden = stato.set.size === 0;
    attivoBox(menuMeccaniche, stato.meccaniche.size > 0);
    attivoBox(menuCosto, stato.costi.size > 0);
    attivoBox(menuTipi, stato.tipi.size > 0);
    attivoBox(menuTier, stato.tier !== null);
    const cercando = stato.ricerca !== '';
    cercaBtn.classList.toggle('is-active', cercando);
    cercaTesto.textContent = cercando ? stato.ricerca : T.librarySearchPlaceholder;
    cancella.hidden = !cercando;
    bottoniCategoria.forEach((b, c) => {
      const attiva = c === stato.preferenze.categoria;
      b.classList.toggle('is-active', attiva);
      b.setAttribute('aria-pressed', String(attiva));
    });
    bottoniLivello.forEach((b, l) => {
      const attivo = l === stato.livello;
      b.classList.toggle('is-active', attivo);
      b.setAttribute('aria-pressed', String(attivo));
    });
    bottoniSchedaNemesi.forEach((b, s) => {
      const attiva = s === stato.schedaNemesi;
      b.classList.toggle('is-active', attiva);
      b.setAttribute('aria-pressed', String(attiva));
    });
  }

  // Le categorie del livello dei Tesori: una riga di icone e nomi, la scelta attiva sottolineata in oro
  function disegnaSottocategorie(): void {
    const cats = stato.scheda === 'tesori' ? categorieTesoro(stato.livello) : [];
    sottocategorie.hidden = cats.length === 0;
    sottocategorie.style.gridTemplateColumns = `repeat(${cats.length}, minmax(0, 1fr))`;
    sottocategorie.replaceChildren(...cats.map(c => {
      const b = el('button', 'biblioteca-subcat');
      b.type = 'button';
      const attiva = c === stato.categoriaTesori;
      b.classList.toggle('is-active', attiva);
      b.setAttribute('aria-pressed', String(attiva));
      b.append(iconaCategoria(c), el('span', 'biblioteca-subcat-label', testoCategoria[c]));
      b.addEventListener('click', () => { stato.categoriaTesori = c; disegnaTutto(); });
      return b;
    }));
  }

  // I chip dei filtri attivi: ciascuno si toglie con la sua X; nessun chip = la riga non si vede
  function disegnaAttivi(): void {
    const chip: HTMLElement[] = [];
    const via = (testo: string, rimuovi: () => void, colore?: string | null) => {
      chip.push(creaChip(testo, T.libraryRemoveFilter(testo), () => { rimuovi(); disegnaTutto(); }, colore));
    };
    if (stato.ricerca !== '') via(`"${stato.ricerca}"`, () => { stato.ricerca = ''; cerca.value = ''; });
    stato.sezioni.forEach(s => via(testoScheda[s as Scheda], () => stato.sezioni.delete(s)));
    stato.meccaniche.forEach(m => via(m, () => stato.meccaniche.delete(m), coloreMeccanica(m)));
    stato.costi.forEach(f => via(T.libraryCostChip(etichettaCosto(f)), () => stato.costi.delete(f)));
    // Tipologia e Tier si vedono solo nella scheda Nemesi (fuori restano scelti, ma senza chip)
    if (stato.scheda === 'nemesi') {
      stato.tipi.forEach(t => via(t, () => stato.tipi.delete(t)));
      if (stato.tier !== null) via(T.libraryTier(stato.tier), () => { stato.tier = null; });
    }
    if (stato.soloPreferite) via(T.libraryFavoritesOnly, () => { stato.soloPreferite = false; });
    attiviLista.replaceChildren(...chip);
    attivi.hidden = chip.length === 0 || (stato.scheda === 'nemesi' && stato.schedaNemesi === 'nemesis');
  }

  // Lo zoom si apre dalla carta: la stella della carta e quella dello zoom sono la stessa preferita
  const apriZoom = (carta: CartaBiblioteca, chiave: string, origine: HTMLElement): void =>
    apriZoomCarta(carta, chiave, origine, layer);

  // Una griglia o un carosello di carte (con la stella e il pannello di ciascuna); ogni carta ha la sua chiave di preferita
  function contenitoreCarte(voci: { carta: CartaBiblioteca; chiave: string }[], griglia: boolean): HTMLElement {
    const contenitore = el('div', griglia ? 'biblioteca-grid' : 'biblioteca-track');
    contenitore.append(...voci.map(v => voceCarta(v.carta, v.chiave, apriZoom)));
    return contenitore;
  }

  function disegnaCorpo(): void {
    disconnettiEtichette();
    if (stato.scheda === 'nemesi') {
      // La scheda Nemesi resta vuota (sarà progettata a parte): l'area centrale non mostra nulla
      if (stato.schedaNemesi === 'nemesis') corpo.replaceChildren();
      else disegnaNemesi();
      return;
    }
    if (stato.scheda === 'tesori') { disegnaTesori(); return; }
    if (carteLette() === null) {
      corpo.replaceChildren(messaggio(caricamentoFallito ? T.libraryLoadError : T.libraryLoading));
      return;
    }
    const base = carteLette() ?? [];
    if (stato.scheda === 'preferiti') { disegnaPreferite(); return; }
    const visibili = filtra(base, stato.preferenze.categoria, {
      ricerca: stato.ricerca, set: stato.set, meccaniche: stato.meccaniche, costi: stato.costi,
      preferite: stato.soloPreferite ? preferite() : null
    });
    if (visibili.length === 0) { corpo.replaceChildren(messaggio(T.libraryEmpty)); return; }
    // Con un solo costo scelto: griglia a due colonne; altrimenti caroselli orizzontali per costo
    const griglia = stato.costi.size === 1;
    const gruppi = raggruppaPerCosto(visibili).map(g => {
      const sezione = el('section', 'biblioteca-group');
      // Intestazione: segmento, "COSTO N" centrato con il simbolo Aether dopo il numero, segmento, numero di carte
      const testata = el('div', 'biblioteca-group-head');
      const titolo = el('h3', 'biblioteca-group-title', T.libraryCostGroup(etichettaCosto(g.fascia)));
      const simbolo = el('span', 'aether-icon');
      simbolo.setAttribute('aria-hidden', 'true');
      titolo.append(simbolo);
      testata.append(el('span', 'biblioteca-group-rule'), titolo, el('span', 'biblioteca-group-rule'),
        el('span', 'biblioteca-group-count', T.libraryCount(g.carte.length)));
      const voci = g.carte.map(c => ({ carta: c, chiave: chiaveCarta(SEZIONE_MERCATO, c) }));
      sezione.append(testata, contenitoreCarte(voci, griglia));
      return sezione;
    });
    corpo.replaceChildren(...gruppi);
    adattaEtichetteIn(corpo);
  }

  // I Tesori: le carte del livello e della categoria scelti (tutto il livello, dove non ci sono categorie), in griglia
  function disegnaTesori(): void {
    const carte = tesoriLetti();
    if (carte === null) {
      corpo.replaceChildren(messaggio(caricamentoTesoriFallito ? T.libraryLoadError : T.libraryLoading));
      return;
    }
    const categorie = categorieTesoro(stato.livello);
    const visibili = filtraTesori(carte, stato.livello, categorie.length > 0 ? stato.categoriaTesori : null, {
      ricerca: stato.ricerca, set: stato.set, preferite: stato.soloPreferite ? preferite() : null
    });
    if (visibili.length === 0) { corpo.replaceChildren(messaggio(T.libraryTreasuresEmpty)); return; }
    const voci = visibili.map(c => ({ carta: c, chiave: chiaveCarta(SEZIONE_TESORI, c) }));
    corpo.replaceChildren(contenitoreCarte(voci, true));
    adattaEtichetteIn(corpo);
  }

  // I Preferiti: una griglia a due colonne con le carte preferite del Mercato e dei Tesori che passano i filtri (nessun
  // carosello). I Tesori non hanno meccaniche né costo: con un filtro di meccanica o di costo attivo non compaiono
  function disegnaPreferite(): void {
    if (preferite().size === 0) {
      // Nessuna preferita: una stella vuota e il messaggio, niente griglia
      const stellaVuota = el('span', 'biblioteca-empty-star');
      stellaVuota.setAttribute('aria-hidden', 'true');
      stellaVuota.appendChild(iconaStella());
      const vuoto = el('div', 'biblioteca-empty');
      vuoto.append(stellaVuota, messaggio(T.libraryFavoritesEmpty));
      corpo.replaceChildren(vuoto);
      return;
    }
    const sezioneScelta = (sezione: string) => stato.sezioni.size === 0 || stato.sezioni.has(sezione);
    const senzaMeccanicheECosti = stato.meccaniche.size === 0 && stato.costi.size === 0;
    const mercato = sezioneScelta(SEZIONE_MERCATO)
      ? raggruppaPerCosto(filtra(carteLette() ?? [], null, {
        ricerca: stato.ricerca, set: stato.set, meccaniche: stato.meccaniche, costi: stato.costi, preferite: preferite()
      })).flatMap(g => g.carte)
      : [];
    const tesori = sezioneScelta(SEZIONE_TESORI) && senzaMeccanicheECosti
      ? filtraTesori(tesoriLetti() ?? [], null, null, { ricerca: stato.ricerca, set: stato.set, preferite: preferite() })
      : [];
    // Le carte generiche preferite: le tipologie e il Tier sono solo della scheda Nemesi, qui non si applicano
    const nemesi = sezioneScelta(SEZIONE_NEMESI) && senzaMeccanicheECosti
      ? filtraNemesi(catalogo.allCards, null, {
        ricerca: stato.ricerca, set: stato.set, tipi: new Set<string>(), tier: null, preferite: preferite()
      })
      : [];
    const voci = [
      ...mercato.map(c => ({ carta: c, chiave: chiaveCarta(SEZIONE_MERCATO, c) })),
      ...tesori.map(c => ({ carta: c, chiave: chiaveCarta(SEZIONE_TESORI, c) })),
      ...nemesi.map(c => ({ carta: cartaVoce(c), chiave: chiaveCarta(SEZIONE_NEMESI, c) }))
    ];
    if (voci.length === 0) { corpo.replaceChildren(messaggio(T.libraryFavoritesNoMatch)); return; }
    const conteggio = el('p', 'biblioteca-count-line', T.libraryCount(voci.length));
    corpo.replaceChildren(conteggio, contenitoreCarte(voci, true));
    adattaEtichetteIn(corpo);
  }

  // Le carte generiche della categoria scelta che passano i filtri: caroselli per Tier (ordine crescente), o una griglia a
  // due colonne con un Tier solo (con la sua intestazione)
  function disegnaNemesi(): void {
    const categoria = CATEGORIA_SCHEDA[stato.schedaNemesi] ?? 'Basic';
    const visibili = filtraNemesi(catalogo.allCards, categoria, {
      ricerca: stato.ricerca, set: stato.set, tipi: stato.tipi, tier: stato.tier,
      preferite: stato.soloPreferite ? preferite() : null
    });
    if (visibili.length === 0) { corpo.replaceChildren(messaggio(T.libraryEmpty)); return; }
    const griglia = stato.tier !== null;
    const gruppi = raggruppaPerTier(visibili).map(g => {
      const sezione = el('section', 'biblioteca-group');
      // Intestazione: segmento, "TIER N" centrato in oro, segmento, numero di carte (le stesse linee dei costi)
      const testata = el('div', 'biblioteca-group-head biblioteca-group-head--tier');
      const titolo = el('h3', 'biblioteca-group-title biblioteca-group-title--tier', T.libraryTierGroup(g.tier));
      // Il Tier sta nella colonna centrale; linea e numero di carte stanno nella colonna di destra, così il numero
      // non sposta il titolo
      const fine = el('span', 'biblioteca-group-end');
      fine.append(el('span', 'biblioteca-group-rule'), el('span', 'biblioteca-group-count', T.libraryCount(g.carte.length)));
      testata.append(el('span', 'biblioteca-group-rule'), titolo, fine);
      const voci = g.carte.map(c => ({ carta: cartaVoce(c), chiave: chiaveCarta(SEZIONE_NEMESI, c) }));
      sezione.append(testata, contenitoreCarte(voci, griglia));
      return sezione;
    });
    corpo.replaceChildren(...gruppi);
    adattaEtichetteIn(corpo);
  }

  let caricamentoFallito = false;
  let caricamentoTesoriFallito = false;

  // Nei livelli con categorie resta scelta una categoria del livello (la prima, se quella di prima non c'è più)
  function correggiCategoriaTesori(): void {
    const categorie = categorieTesoro(stato.livello);
    if (categorie.length > 0 && !categorie.includes(stato.categoriaTesori)) stato.categoriaTesori = categorie[0] ?? 'Gem';
  }

  function disegnaTutto(): void {
    correggiCategoriaTesori();
    corpo.classList.toggle('is-mercato', stato.scheda === 'mercato');
    const tesori = stato.scheda === 'tesori';
    corpo.classList.toggle('is-tesori', tesori);
    corpo.classList.toggle('is-nemesi', stato.scheda === 'nemesi');
    disegnaFiltri();
    disegnaSottocategorie();
    disegnaAttivi();
    disegnaCorpo();
  }

  // --- Chiusura ---
  const chiudiBiblioteca = () => {
    smettiDiAscoltare();
    layer.remove();
    updateInert();
    if (trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
  };
  chiudi.addEventListener('click', chiudiBiblioteca);
  // Esc chiude il livello più in alto: ricerca, tendina della sezione, un menu di filtro, poi la Biblioteca
  layer.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    if (ricercaAperta) apriRicerca(false);
    else if (menuSezioneAperto) apriMenuSezione(false);
    else if (tuttiMenu.some(m => m.aperto())) tuttiMenu.forEach(m => m.chiudi());
    else chiudiBiblioteca();
  });
  // Un tocco fuori dal livello aperto lo chiude (il tocco sulla lente o sulla sezione lo gestiscono i loro pulsanti)
  layer.addEventListener('click', e => {
    const bersaglio = e.target instanceof Node ? e.target : null;
    for (const m of tuttiMenu) if (m.aperto() && !m.contiene(bersaglio)) m.chiudi();
    if (ricercaAperta && !ricercaPop.contains(bersaglio) && !cercaBtn.contains(bersaglio)) apriRicerca(false);
    if (menuSezioneAperto && !titoloGruppo.contains(bersaglio)) apriMenuSezione(false);
  });
  // Una preferita cambiata (qui o nello zoom): le stelle si aggiornano; la griglia si rifà solo dove serve
  const smettiDiAscoltare = ascoltaPreferite(() => {
    if (stato.scheda === 'preferiti' || stato.soloPreferite) disegnaTutto();
    else aggiornaStelle();
  });

  document.body.appendChild(layer);
  // Sopra la pagina iniziale (menu) o sopra la partita (preparazione): chi sta sotto non riceve il fuoco
  startLayer.inert = true;
  app.inert = true;

  // Le carte, i tesori e le meccaniche si leggono alla prima apertura: nel frattempo "Caricamento…"
  disegnaTutto();
  Promise.all([caricaCarte(), caricaMeccaniche()]).then(() => {
    caricamentoFallito = false;
    disegnaTutto();
  }, (err: unknown) => {
    console.error(err);
    caricamentoFallito = true;
    disegnaTutto();
  });
  caricaTesori().then(() => {
    caricamentoTesoriFallito = false;
    disegnaTutto();
  }, (err: unknown) => {
    console.error(err);
    caricamentoTesoriFallito = true;
    disegnaTutto();
  });
  // Il fuoco sulla X (non sulla ricerca: sul telefono aprirebbe la tastiera)
  chiudi.focus({ preventScroll: true });
}
