// ui/navigazione.ts: il coordinatore dell'interfaccia. Sa dove si è (schermataAttuale), è l'unico modulo che mostra e
// nasconde i blocchi fissi della pagina (#start; nella schermata "partita" il momento data-turno, la coda #queue o il
// carosello #focus della zona 5 e la zona 6) e decide quale schermata disegnare (render: la testata, il momento della
// partita da variantePartita, i pezzi comuni, poi il disegno del turno). Qui anche: pagina iniziale (menu iniziale ↔
// Nuova partita, apertura e chiusura), inizio e ripresa della partita, passaggi tra le schermate, tasto Indietro ed Esc,
// Vittoria a mazzo vuoto, i pulsanti fissi della pagina (con l'azione del pulsante principale) e la registrazione degli
// agganci (ui/ridisegno.ts) con cui i livelli sotto chiedono queste cose.
// Lo stato della navigazione (la pagina iniziale aperta e in quale modo) e la decisione del tasto Indietro sono in
// navigazione-stato.ts (supporto, senza DOM).
// Livello 6. Dipende da: stato/, dati/, ui/ base (pagina, testi, dom, ridisegno, partita-variante), ui/componenti/,
// ui/finestre/, ui/schermate/. Usato da: avvio.ts (init: render, setStartMode), main.ts (avvio, window.app), test.

import { T } from './testi.ts';
import { collectionWaveEnabled, saveCollection, waveOfNemesis } from '../dati/collezione.ts';
import { prefetchDeckImages } from '../dati/rete.ts';
import { awaitingTurnCard, impostaUndo, isVictory, partita } from '../stato/partita.ts';
import { readSave, statoSalvataggio } from '../stato/salvataggio.ts';
import { preferenze } from '../stato/preferenze.ts';
import type { SalvataggioValido } from '../tipi/salvataggio.ts';
import { app, CARD_BACK, discardLayer, focusEl, mainEl, pulsantePrincipale, queueViewport, rail, reducedMotion,
  startError, startLayer, ui, undoBtn, zonaCarteGrandi } from './pagina.ts';
import { need } from './dom.ts';
import { registraAgganci } from './ridisegno.ts';
import { schedaNemesiPerUid } from '../dati/schede-nemesi.ts';
import { variantePartita } from './partita-variante.ts';
import type { VariantePartita } from './partita-variante.ts';
import { clearTransition, MORPH_MS } from './componenti/animazioni.ts';
import { showBanner, TIER_BANNER_MS } from './componenti/banner.ts';
import { creaBarraTurni, renderTurnTrack } from './componenti/barra-turni.ts';
import { closeAllModals, focusables, loadImage, modals, showToast, topLayer,
  updateInert } from './componenti/dialoghi.ts';
import { needsPairChoice } from './componenti/componenti.ts';
import { closeDeckPopover, closeUndoFloat, deckPopover, undoFloat } from './componenti/pesca-undo.ts';
import { disegnaPulsantePrincipale } from './componenti/pulsante-principale.ts';
import { restore, undo, updateUndoBtn } from './componenti/ripristino.ts';
import { closeDiscard } from './componenti/scarti.ts';
import { currentBackground } from './componenti/sfondi.ts';
import { disegnaTestata, fitPhaseName, renderDockPiles } from './componenti/testata.ts';
import { renderLives } from './componenti/vite.ts';
import { openDrawTurn, openTurnScreen } from './schermate/mazzo-turni.ts';
import { openSideMenu } from './finestre/menu-laterale.ts';
import { openMissingNemesis } from './finestre/opzioni.ts';
import { openStats, showDefeat, showVictory } from './finestre/statistiche.ts';
import { endTest, restartScenario } from './finestre/test.ts';
import { openLifeDialog } from './finestre/vita.ts';
import { closeDeckBuild, disegnaPreparazione, specificCardsOf } from './schermate/crea-mazzo.ts';
import { disegnaMenu, showStartError, updateHomeCollection } from './schermate/menu.ts';
import { disegnaConfigurazione } from './schermate/configurazione.ts';
import { disegnaGestioneDigitale } from './schermate/gestione-digitale.ts';
import { centredQueueUid, disegnaTurnoGiocatori, onPulsanteTurnoGiocatori, sizeQueue,
  toPlayersTurn } from './schermate/turno-giocatori.ts';
import { backToActive, disegnaTurnoNemesi, enterNemesisTurnView, mostraDopoAzione,
  onResolveClick } from './schermate/turno-nemesi.ts';
import { sizeFocus } from './schermate/turno-nemesi-carosello.ts';
import { disegnaCursore } from './schermate/crea-mazzo-cursore.ts';
import { cosaChiudeIndietro, impostaInizio, paginaIniziale } from './navigazione-stato.ts';

// --- Dove si è ---

// Lo stato della navigazione e la schermata attuale sono in navigazione-stato.ts (senza DOM, provati nei test)
export { schermataAttuale } from './navigazione-stato.ts';
export type { Schermata } from './navigazione-stato.ts';

// --- Blocchi fissi ---

// Pagina iniziale mostrata o nascosta (l'unico punto che tocca #start.hidden)
function mostraInizio(aperta: boolean): void {
  startLayer.hidden = !aperta;
  updateInert();
}

// Il momento della schermata "partita" (data-turno su #app: le varianti di sfondo e zone stanno in partita.css) e i
// blocchi che cambiano con lui: nella zona 5 la coda (#queue, turno giocatori) o il carosello (#focus, turno nemesi e
// Pesca). La zona 6 è uno spazio riservato, sempre vuoto: i comandi stanno sotto ogni carta grande
function mostraTurno(v: VariantePartita): void {
  app.dataset.turno = v.momento;
  queueViewport.hidden = v.carteGrandi !== 'coda';
  focusEl.hidden = v.carteGrandi === 'coda';
  // Per i lettori di schermo: di quali carte si tratta
  const nemesi = v.momento === 'nemesi' || v.momento === 'pesca';
  // Lo sfondo sta al centro (partita.css) finché il turno è da pescare, o con una carta 1/2 o 3/4 finché non si sceglie il
  // giocatore; poi a sinistra (giocatori) o a destra (nemesi, data-turno)
  app.dataset.fondo = (ui.pescaTurnoAperta || (!nemesi && (awaitingTurnCard() || needsPairChoice()))) ? 'centro' : '';
  zonaCarteGrandi.setAttribute('aria-label', nemesi ? T.zonaCarteGrandiNemesi : T.zonaCarteGrandiGiocatori);
  rail.setAttribute('aria-label', nemesi ? T.railNemesi : T.queueRail);
  // Dissolvenza delle zone entrando nel turno giocatori: dal turno nemesi no (la classe la mette toPlayersTurn e si
  // toglie nel turno nemesi, quando le zone non hanno dissolvenza: toglierla prima la farebbe ripartire)
  if (nemesi) mainEl.classList.remove('is-from-nemesis');
}

// --- Disegno ---

// Disegna tutto in base allo stato: la testata, il momento della partita e le sue varianti (variantePartita), il
// pulsante principale, i pezzi comuni ai due turni (pile, barra dei turni, Undo, banner Tier, vite), poi il turno
// attuale. L'ordine conta: il nome della nemesi si misura dopo il momento, la scelta 1/2 e 3/4 (barra dei turni) dopo
// il pulsante principale.
export function render(): void {
  disegnaTestata();
  const v = variantePartita(partita, ui);
  mostraTurno(v);
  disegnaPulsantePrincipale(v);
  disegnaCursore();
  fitPhaseName();
  renderDockPiles();
  renderTurnTrack();
  updateUndoBtn();
  if (ui.tierBanner) {
    ui.tierWaitUntil = performance.now() + TIER_BANNER_MS;
    // (un tocco la finisce subito: token e vita della carta pescata non aspettano più)
    showBanner(T.tierN(ui.tierBanner), () => { ui.tierWaitUntil = 0; });
    ui.tierBanner = null;
  }
  // Vite (zona 4)
  renderLives();
  if (partita.resolving) disegnaTurnoNemesi();
  else disegnaTurnoGiocatori();
  checkVictory();
}

// Finestra "Vittoria" quando la condizione si avvera nel turno giocatori. Chiusa una volta, non si ripropone finché lo
// stato non cambia (per esempio con Undo si torna indietro e la condizione non vale più): ui.victoryKey è la partita
// (turno, scarti, coda) per cui è già stata mostrata. Stato dell'interfaccia, non della partita
export function checkVictory(): void {
  if (partita.resolving || !isVictory()) { ui.victoryKey = ''; return; }
  const key = partita.turn + ':' + partita.discard.length + ':' + partita.queue.length;
  if (ui.victoryKey === key || modals.length || !startLayer.hidden) return;
  ui.victoryKey = key;
  setTimeout(() => {
    if (partita.resolving || !isVictory() || modals.length) return;
    showVictory();
  }, reducedMotion.matches ? 0 : MORPH_MS + 100);
}

// --- Pagina iniziale ---

// Menu iniziale ('home') o una fase della Nuova partita nella pagina iniziale:
//   'home':  menu iniziale. Se c'è una partita salvata, la finestra "Partita in corso" (nemesi, giocatori, Riprendi
//            partita); sotto, sempre, "Nuova partita" e "Opzioni" (La mia collezione).
//   'gestione-digitale', 'configurazione' e 'preparazione': le fasi 1, 2 e 3 della Nuova partita in tre fasi.
// focus: il fuoco va al pulsante principale della schermata
let transizioneNuovaPartita: {
  schermata: HTMLElement;
  fine: (event: AnimationEvent) => void;
  scadenza: ReturnType<typeof setTimeout>;
} | null = null;

function terminaTransizioneNuovaPartita(): void {
  if (!transizioneNuovaPartita) return;
  const { schermata, fine, scadenza } = transizioneNuovaPartita;
  clearTimeout(scadenza);
  schermata.removeEventListener('animationend', fine);
  transizioneNuovaPartita = null;
  startLayer.classList.remove('is-entering-new-game');
}

export function setStartMode(mode: string, focus?: boolean): void {
  if (transizioneNuovaPartita) {
    if (mode === 'gestione-digitale') return;
    terminaTransizioneNuovaPartita();
  }
  const saved = readSave();
  if (mode === 'gestione-digitale' && paginaIniziale() === 'menu' && !startLayer.hidden) {
    startLayer.classList.add('is-entering-new-game');
    impostaInizio('gestione-digitale');
    disegnaMenu(saved, true);
    disegnaGestioneDigitale(true);
    const schermata = need(startLayer.querySelector<HTMLElement>('#gestione-digitale'), '#gestione-digitale');
    const completa = (): void => {
      terminaTransizioneNuovaPartita();
      setStartMode('gestione-digitale', focus);
    };
    const fine = (event: AnimationEvent): void => {
      if (event.target !== schermata) return;
      completa();
    };
    const scadenza = setTimeout(completa, 250);
    transizioneNuovaPartita = { schermata, fine, scadenza };
    schermata.addEventListener('animationend', fine);
    return;
  }
  impostaInizio(mode === 'gestione-digitale' ? 'gestione-digitale' : mode === 'configurazione' ? 'configurazione'
    : mode === 'preparazione' ? 'preparazione' : 'menu');
  const isHome = paginaIniziale() === 'menu';
  const isFase1 = paginaIniziale() === 'gestione-digitale';
  const isFase2 = paginaIniziale() === 'configurazione';
  const isFase3 = paginaIniziale() === 'preparazione';
  const homeTarget = disegnaMenu(saved, isHome);
  startLayer.classList.toggle('is-setup', !isHome);
  startLayer.classList.toggle('is-fase1', isFase1);
  startLayer.classList.toggle('is-fase2', isFase2);
  startLayer.classList.toggle('is-fase3', isFase3);
  startLayer.scrollTop = 0;
  const fase1Target = disegnaGestioneDigitale(isFase1);
  const fase2Target = disegnaConfigurazione(isFase2);
  const fase3Target = disegnaPreparazione(isFase3);
  if (focus) {
    const target = isHome ? homeTarget : isFase1 ? fase1Target : isFase2 ? fase2Target : fase3Target;
    if (target) target.focus({ preventScroll: true });
  }
}
// Pagina iniziale aperta sul menu iniziale (Esci dalla partita, Menu iniziale della Vittoria)
export function openStart(): void {
  // Uscendo da un test (Esci dal test o Menu iniziale della Vittoria) tornano le scelte di prima
  endTest();
  closeAllModals();
  closeDiscard();
  impostaInizio('menu');
  mostraInizio(true);
  setStartMode('home', true);
}

// Pagina iniziale chiusa: si è nella partita
export function closeStart(): void {
  impostaInizio(null);
  mostraInizio(false);
}

// La collezione è cambiata: il menu iniziale si ridisegna (la Configurazione rilegge la collezione quando si apre)
function aggiornaInizio(): void {
  updateHomeCollection();
}

// --- Partita: inizio, ripresa, passaggi tra le schermate ---

// Dalla pagina iniziale alla partita: la pagina iniziale esce a sinistra e la partita entra da destra
export const START_SLIDE_MS = 380;

export function slideToGame(then?: () => void): void {
  if (reducedMotion.matches) {
    closeStart();
    if (then) then();
    return;
  }
  // Perché non vada a scatti: prima si aspettano le immagini della creazione del mazzo (dorsi, Specifiche) e lo sfondo
  // (al massimo 400 ms), le due pagine diventano livelli separati (will-change), e l'animazione parte un attimo dopo,
  // a disegno finito; altrimenti i primi fotogrammi vanno persi e la pagina "salta".
  // (String: una carta senza miniatura dà "undefined", come l'indirizzo dell'immagine assegnato direttamente)
  const images = [CARD_BACK, currentBackground().src,
    ...[1, 2, 3].flatMap(t => specificCardsOf(t).map(c => String(c.thumb)))];
  const ready = Promise.race([Promise.all(images.map(src => loadImage(src))), new Promise(r => setTimeout(r, 400))]);
  startLayer.style.willChange = 'transform';
  app.style.willChange = 'transform';
  ready.then(() => setTimeout(() => {
    void app.offsetWidth;
    startLayer.classList.add('is-sliding-out');
    app.classList.add('is-sliding-in');
    setTimeout(() => {
      startLayer.classList.remove('is-sliding-out');
      app.classList.remove('is-sliding-in');
      startLayer.style.willChange = '';
      app.style.willChange = '';
      closeStart();
      if (then) then();
    }, START_SLIDE_MS);
  }, 30));
}

// La partita preparata e nata (fine dello slider): si azzerano i segni dell'interfaccia, si disegna la schermata di gioco
// e la pagina iniziale esce; poi la Preparazione si chiude e compare il banner "Partita iniziata"
function iniziaPartitaPreparata(): void {
  clearTransition();
  closeAllModals();
  ui.viewedUid = null;
  ui.reveal = null;
  ui.lastDrawnUid = null;
  ui.drafts.clear();
  ui.flyingDiscards = 0;
  ui.deckShown = null;
  ui.deckDark = true;
  statoSalvataggio.gameSaved = true;
  render();
  const accendi = (): void => { ui.deckDark = false; app.classList.remove('is-deck-dark'); };
  slideToGame(() => {
    closeDeckBuild();
    showBanner(T.gameStarted, accendi);
    pulsantePrincipale.focus();
  });
  prefetchDeckImages();
}
// Riprendi partita: si ricarica lo stato salvato nel browser, compreso l'undo. Se la nemesi della partita non è più
// nella collezione, una finestra lo dice; "Continua" rimette nella collezione il suo prodotto (e la scatola base della
// sua wave) e riprende la partita. Nemesi di una wave non ancora disponibile nella collezione: si riprende e basta
export function resumeGame(): void {
  const saved = readSave();
  if (!saved) return;
  // La nemesi si trova per uid (il nome è solo il testo da mostrare)
  const info = schedaNemesiPerUid(saved.settings.nemesisUid);
  const owned = preferenze.collection;
  const product = info ? info.boxCode : null;
  const wave = info ? waveOfNemesis(info) : null;
  if (info && product && wave && owned && collectionWaveEnabled(wave) && !owned.has(product)) {
    openMissingNemesis(info, () => {
      owned.add(wave);
      owned.add(product);
      saveCollection();
      aggiornaInizio();
      resumeSavedGame(saved);
    });
    return;
  }
  resumeSavedGame(saved);
}

export function resumeSavedGame(saved: SalvataggioValido): void {
  try {
    const previousSettings = preferenze.settings;
    preferenze.settings = saved.settings;
    try {
      restore(saved.state);
    } catch (err) {
      preferenze.settings = previousSettings;
      throw err;
    }
    impostaUndo(Array.isArray(saved.undo) ? saved.undo : []);
    statoSalvataggio.gameSaved = true;
    ui.deckDark = false;
    startError.hidden = true;
    closeStart();
    render();
    prefetchDeckImages();
    pulsantePrincipale.focus();
  } catch (err) {
    console.error(err);
    showStartError(T.resumeError, false);
  }
}

// --- Indietro ed Esc ---

// Tasto / gesto Indietro (Android, swipe di iOS): chiude il livello in primo piano invece di uscire dall'app.
// Nella cronologia c'è sempre una voce in più (stesso indirizzo): Indietro la consuma e qui la si rimette.
// Se non c'è niente da chiudere, il primo Indietro mostra "Premi di nuovo Indietro per uscire" e il secondo esce.
// Restituisce true se ha chiuso qualcosa (finestre, scarti, pagina Nuova partita)
export function closeTopForBack(): boolean {
  const screens = document.querySelectorAll('.collection-screen');
  const what = cosaChiudeIndietro({ finestre: modals.length, annullaSospeso: !!undoFloat, pescaCarta: !!deckPopover,
    schermiCollezione: screens.length, scarti: !discardLayer.hidden });
  if (what === 'finestra') modals[modals.length - 1].onCancel();
  else if (what === 'annulla-sospeso') closeUndoFloat();
  else if (what === 'pesca-carta') closeDeckPopover();
  else if (what === 'collezione') {
    // La mia collezione sopra le Opzioni: si chiude prima quella in cima
    const close = screens[screens.length - 1].querySelector('.collection-head .ae-icon-button');
    if (close instanceof HTMLElement) close.click();
    else throw new TypeError('pulsante di chiusura della collezione mancante');
  } else if (what === 'scarti') closeDiscard();
  // Pagina "Nuova partita" o fase 1: Indietro torna al menu iniziale; dalla Configurazione alla fase 1
  else if (what === 'menu') setStartMode('home', true);
  else if (what === 'gestione-digitale') setStartMode('gestione-digitale', true);
  else if (what === 'configurazione') setStartMode('configurazione', true);
  return what !== null;
}

export function armBackGuard(): void { history.pushState({ aeBackGuard: true }, ''); }

// La voce in più della cronologia è già al suo posto
function backGuardArmed(): boolean {
  const state: unknown = history.state;
  return typeof state === 'object' && state !== null && 'aeBackGuard' in state && !!state.aeBackGuard;
}

// Codice eseguito all'avvio, nell'ordine di sempre
export function avvio(): void {
  registraAgganci({
    apriPescaTurno: openDrawTurn,
    dopoAzioneNemesi: mostraDopoAzione,
    ridisegna: render,
    menuIniziale: openStart,
    finePartita: esito => { if (esito === 'defeat') showDefeat(); else showVictory(); },
    chiudiCreaMazzo: closeDeckBuild,
    menuLaterale: openSideMenu,
    ricominciaScenario: restartScenario,
    partitaDaScenario: closeStart,
    turnoGiocatoriDaNemesi: toPlayersTurn,
    // le carte grandi del turno nemesi partono da quella al centro del turno giocatori (letta quando serve)
    turnoNemesi: () => enterNemesisTurnView(() => rail.scrollLeft, centredQueueUid),
    iniziaPartitaPreparata,
    vaiA: schermata => setStartMode(schermata, true),
    riprendiPartita: resumeGame,
    aggiornaInizio,
    vita: openLifeDialog,
    statistiche: openStats
  });

  // Toccando la barra dei turni si apre il mazzo dei turni (rivela, rimescola dagli scarti, ordina)
  creaBarraTurni(() => openTurnScreen());

  undoBtn.addEventListener('click', undo);

  // Zona 7: un solo pulsante principale; l'azione è quella scritta dall'ultimo disegno (data-azione, da variantePartita)
  pulsantePrincipale.addEventListener('click', () => {
    const azione = pulsantePrincipale.dataset.azione;
    if (azione === 'torna') backToActive();
    else if (azione === 'risolvi' || azione === 'pesca') onResolveClick();
    else onPulsanteTurnoGiocatori();
  });
  // Interruttore "Includi carte base potenziate" tolto: si toglie anche da un index.html vecchio in cache
  {
    const upgradedRow = document.getElementById('upgraded-switch');
    const switchRow = upgradedRow && upgradedRow.closest('.ae-switch-row');
    if (switchRow) switchRow.remove();
  }

  window.addEventListener('resize', () => { sizeFocus(); sizeQueue(); });

  // Desktop: la rotella del mouse (verticale) scorre le carte grandi e la fascia piccola, che vanno in orizzontale (la
  // fascia piccola solo nel turno nemesi, come quando le fasce erano due: bug annotato in CONTESTO_SVILUPPO.md)
  [focusEl, queueViewport, rail].forEach(c => c.addEventListener('wheel', e => {
    if (c === rail && !partita.resolving) return;
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || c.scrollWidth <= c.clientWidth + 1) return;
    e.preventDefault();
    c.scrollBy({ left: e.deltaY, behavior: 'auto' });
  }, { passive: false }));

  // Se lo spazio della carta grande cambia per altri motivi (font caricato, pulsanti del dock), si ridimensiona subito
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => sizeFocus()).observe(focusEl);
    new ResizeObserver(() => sizeQueue()).observe(queueViewport);
  }

  // Esc chiude il livello in primo piano; Tab resta dentro dialoghi, scarti e pagina iniziale
  document.addEventListener('keydown', e => {
    const top = topLayer();
    if (e.key === 'Escape') {
      if (undoFloat && !modals.length) { closeUndoFloat(); return; }
      if (deckPopover && !modals.length) { closeDeckPopover(); return; }
      if (modals.length) modals[modals.length - 1].onCancel();
      else if (top === discardLayer) closeDiscard();
      return;
    }
    if (e.key === 'Tab' && top !== app) {
      const items = focusables(top);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || !top.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !top.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // Indietro: chiude il livello in primo piano (closeTopForBack) e rimette la voce in più della cronologia
  window.addEventListener('popstate', () => {
    if (closeTopForBack()) armBackGuard();
    else {
      showToast(T.backAgainToExit);
      // Passato il messaggio, Indietro torna a chiudere i livelli (e il prossimo "uscire" chiede di nuovo conferma)
      setTimeout(() => { if (!backGuardArmed()) armBackGuard(); }, 2500);
    }
  });

  if (!backGuardArmed()) armBackGuard();
}
