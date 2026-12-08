// ui/componenti/pesca-undo.ts: il banco delle carte pescate dal mazzo nemesi, Annulla sospeso dopo l'undo dal menu e
// conferma di "Esci dalla partita".
// Livello 3 (ui/componenti/). Dipende da: stato/partita.ts (lettura e azioni), tipi/dati.ts, ui/ base (testi, pagina,
// dom, ridisegno), ui/componenti (componenti, dialoghi, testata, ripristino). Usato da: menu laterale, navigazione,
// testata.

import { T } from '../testi.ts';
import { cardArt, needsPairChoice } from './componenti.ts';
import { button, dialogShell, modals, openModal } from './dialoghi.ts';
import { dockDeck, flyToDiscard } from './testata.ts';
import { annullaInterazioneMazzoNemesi, confermaInterazioneMazzoNemesi, iniziaInterazioneMazzoNemesi,
  mettiInGiocoDalBancoMazzoNemesi, partita, pescaNelBancoMazzoNemesi, rimettiDalBancoMazzoNemesi,
  scartaDalBancoMazzoNemesi } from '../../stato/partita.ts';
import type { Carta } from '../../tipi/dati.ts';
import { ui } from '../pagina.ts';
import { el } from '../dom.ts';
import { richiediRidisegno } from '../ridisegno.ts';
import { undo } from './ripristino.ts';

const NS_SVG = 'http://www.w3.org/2000/svg';
const PERCORSO_RIMETTI =
  'M403.073,292.074c-20.817-104.643-108.06-179.475-209.15-189.379l59.398-59.399c9.905-9.905,9.905-25.962,0-35.867c-9.903-9.905-25.962-9.905-35.867,0L111.808,113.074c-0.003,0.003-0.007,0.008-0.012,0.012c-0.6,0.602-1.172,1.233-1.709,1.892c-0.247,0.301-0.458,0.622-0.688,0.932c-0.257,0.345-0.526,0.681-0.764,1.04c-0.318,0.477-0.597,0.969-0.879,1.461c-0.123,0.216-0.264,0.426-0.382,0.646c-0.257,0.48-0.477,0.972-0.7,1.464c-0.118,0.26-0.25,0.512-0.36,0.776c-0.179,0.428-0.323,0.866-0.475,1.302c-0.122,0.348-0.257,0.693-0.367,1.048c-0.107,0.353-0.184,0.712-0.274,1.067c-0.117,0.45-0.242,0.896-0.331,1.354c-0.054,0.279-0.085,0.56-0.13,0.839c-0.088,0.536-0.178,1.069-0.233,1.613c-0.024,0.238-0.024,0.479-0.041,0.719c-0.041,0.577-0.083,1.153-0.083,1.736c-0.002,0.377,0.036,0.754,0.051,1.131c0.02,0.44,0.02,0.876,0.063,1.317c0.079,0.84,0.205,1.677,0.369,2.509c0.002,0.007,0.002,0.015,0.003,0.024c0.02,0.1,0.052,0.191,0.074,0.291c0.15,0.719,0.323,1.434,0.538,2.139c0.078,0.259,0.178,0.504,0.264,0.759c0.181,0.531,0.36,1.062,0.575,1.584c0.142,0.342,0.311,0.668,0.465,0.999c0.191,0.414,0.377,0.83,0.593,1.234c0.215,0.402,0.458,0.785,0.693,1.173c0.191,0.316,0.37,0.639,0.577,0.947c0.313,0.468,0.656,0.911,0.998,1.354c0.164,0.213,0.313,0.435,0.485,0.644c0.465,0.568,0.96,1.106,1.471,1.628c0.073,0.074,0.134,0.156,0.208,0.23l0.037,0.037c0.024,0.024,0.046,0.046,0.069,0.069l105.541,105.543c4.952,4.954,11.443,7.428,17.933,7.428s12.982-2.477,17.933-7.428c9.905-9.903,9.905-25.962,0-35.867l-65.662-65.664c79.98,7.265,149.228,66.288,165.662,148.91c2.256,11.34,3.431,22.748,3.566,34.088c0.499,41.582-12.985,82.266-38.472,115.461c-4.636,6.036-9.666,11.824-15.084,17.326c-9.829,9.981-9.702,26.038,0.277,35.867c4.941,4.864,11.369,7.289,17.792,7.289c6.557,0,13.11-2.526,18.073-7.568c48.279-49.033,72.508-116,67.505-183.583C406.272,311.253,404.977,301.644,403.073,292.074z';
const PERCORSO_METTI_IN_GIOCO =
  'M15.29,16.29,13,18.59V7a1,1,0,0,0-2,0V18.59l-2.29-2.3a1,1,0,1,0-1.42,1.42l4,4a1,1,0,0,0,.33.21.94.94,0,0,0,.76,0,1,1,0,0,0,.33-.21l4-4a1,1,0,0,0-1.42-1.42ZM19,2H5A1,1,0,0,0,5,4H19a1,1,0,0,0,0-2Z';

function iconaAzione(viewBox: string, percorso: string, specchiata = false): SVGSVGElement {
  const svg = document.createElementNS(NS_SVG, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('fill', 'currentColor');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(NS_SVG, 'path');
  path.setAttribute('d', percorso);
  if (specchiata) path.setAttribute('transform', 'translate(512 0) scale(-1 1)');
  svg.appendChild(path);
  return svg;
}

// "Annulla ultima azione" dal Menu: il menu si chiude e resta un pulsante sospeso che si può toccare più volte;
// un tocco fuori dal pulsante (o Esc) chiude e si torna all'app
export let undoFloat: HTMLDivElement | null = null;

export function openUndoFloat(): void {
  closeUndoFloat();
  const layer = el('div', 'ae-undo-float');
  const b = button(T.undoAction, 'primary', e => {
    e.stopPropagation();
    undo();
    sync();
  });
  b.classList.add('ae-undo-float-button');
  const sync = () => { b.disabled = partita.undoStack.length === 0 && ui.drafts.size === 0; };
  layer.addEventListener('click', e => { if (e.target === layer) closeUndoFloat(); });
  layer.appendChild(b);
  document.body.appendChild(layer);
  undoFloat = layer;
  sync();
  b.focus({ preventScroll: true });
}

export function closeUndoFloat(): void {
  if (!undoFloat) return;
  undoFloat.remove();
  undoFloat = null;
}

// Tocco sul mazzo in alto: sotto compare "Pesca carta" (un tocco fuori lo chiude). La finestra del banco raccoglie le
// carte pescate e applica tutte le scelte come un solo passo di undo alla chiusura.
export let deckPopover: HTMLDivElement | null = null;

export function openDeckPopover(): void {
  closeDeckPopover();
  const layer = el('div', 'ae-deck-popover');
  const r = dockDeck.getBoundingClientRect();
  const b = button(T.drawCard, 'primary', e => {
    e.stopPropagation();
    closeDeckPopover();
    openDeckDraw();
  });
  b.classList.add('ae-deck-popover-button');
  b.disabled = partita.deck.length === 0;
  b.style.left = Math.max(8, r.left) + 'px';
  b.style.top = (r.bottom + 8) + 'px';
  layer.addEventListener('click', e => { if (e.target === layer) closeDeckPopover(); });
  layer.appendChild(b);
  document.body.appendChild(layer);
  deckPopover = layer;
  b.focus({ preventScroll: true });
}

export function closeDeckPopover(): void {
  if (!deckPopover) return;
  deckPopover.remove();
  deckPopover = null;
}

// Conferma di "Esci dalla partita": Annulla torna al Menu, Esci va al menu iniziale (la partita resta salvata)
export function openExitConfirm(onExit: () => void): void {
  let close = () => {};
  const cancel = () => close();
  const dialog = dialogShell(T.exitConfirmTitle, '', cancel, { displayTitle: false });
  dialog.classList.add('ae-exit-confirm');
  dialog.appendChild(el('p', 'ae-modal-text', T.exitConfirmText));
  const footer = el('div', 'ae-modal-footer');
  const cancelBtn = button(T.cancel, 'secondary', cancel);
  footer.append(cancelBtn, button(T.exitConfirm, 'danger', () => { close(); onExit(); }));
  dialog.appendChild(footer);
  close = openModal(dialog, { onCancel: cancel, initialFocus: cancelBtn });
}

export function openDeckDraw(): void {
  if (!partita.deck.length) return;
  iniziaInterazioneMazzoNemesi();
  let close = () => {};
  let closed = false;
  let nextCardId = 0;
  const cards: { id: number; data: Carta; node: HTMLDivElement; art: HTMLSpanElement; actions: HTMLDivElement }[] = [];
  const discardFlights: (() => void)[] = [];
  const dialog = dialogShell(T.deckCardTitle, '', () => close(), { displayTitle: false });
  dialog.classList.add('ae-deck-batch');
  const drawButton = button(T.drawCard, 'primary', drawOne);
  drawButton.classList.add('ae-button--full');
  const bank = el('div', 'ae-deck-batch-bank');
  const cancelAllButton = button(T.cancelAllDeckDraws, 'secondary', cancelAll);
  cancelAllButton.classList.add('ae-button--full');
  const footer = el('div', 'ae-modal-footer ae-deck-batch-footer');
  footer.appendChild(cancelAllButton);
  dialog.append(drawButton, bank, footer);

  const fitCards = () => {
    const count = cards.length;
    bank.style.gridTemplateColumns = `repeat(${Math.max(1, count)}, minmax(0, 1fr))`;
    if (!count) return;
    const gap = 8;
    const maxHeight = Math.min(window.innerHeight * 0.34, 280);
    const maxWidth = Math.min(maxHeight * 63 / 88, bank.clientWidth);
    const width = Math.min(maxWidth / Math.sqrt(count), (bank.clientWidth - gap * (count - 1)) / count);
    cards.forEach(card => {
      card.art.style.width = width + 'px';
      card.art.style.height = width * 88 / 63 + 'px';
      card.actions.style.width = width + 'px';
    });
  };

  function removeCard(id: number): void {
    const index = cards.findIndex(card => card.id === id);
    if (index < 0) return;
    cards[index].node.remove();
    cards.splice(index, 1);
    fitCards();
  }

  function makeCard(data: Carta): void {
    const node = el('div', 'ae-deck-batch-card');
    const art = cardArt(data);
    art.classList.add('ae-deck-batch-art');
    node.setAttribute('aria-label', T.cardDrawn(data.name));
    const actions = el('div', 'ae-deck-batch-actions');
    const id = ++nextCardId;
    const action = (label: string, variant: string, apply: () => void, icon: SVGSVGElement) => {
      const b = button('', variant, () => {
        apply();
        removeCard(id);
        drawButton.disabled = partita.deck.length === 0;
        richiediRidisegno();
      });
      b.setAttribute('aria-label', label);
      b.appendChild(icon);
      b.classList.add('ae-deck-batch-action');
      return b;
    };
    actions.append(
      action(T.putBack, 'secondary', () => rimettiDalBancoMazzoNemesi(data),
        iconaAzione('0 0 512 512', PERCORSO_RIMETTI)),
      action(T.putIntoPlay, 'primary', () => { mettiInGiocoDalBancoMazzoNemesi(data); },
        iconaAzione('0 0 24 24', PERCORSO_METTI_IN_GIOCO)),
      action(T.discardDrawn, 'danger', () => {
        scartaDalBancoMazzoNemesi(data);
        if (art.getBoundingClientRect().width) discardFlights.push(flyToDiscard([art]));
      }, iconaAzione('0 0 512 512', PERCORSO_RIMETTI, true))
    );
    node.append(art, actions);
    bank.appendChild(node);
    cards.push({ id, data, node, art, actions });
    fitCards();
  }

  function drawOne(): void {
    const data = pescaNelBancoMazzoNemesi();
    if (!data) {
      drawButton.disabled = true;
      return;
    }
    makeCard(data);
    drawButton.disabled = partita.deck.length === 0;
    richiediRidisegno();
  }

  function cancelAll(): void {
    annullaInterazioneMazzoNemesi();
    discardFlights.splice(0).forEach(cancel => cancel());
    cards.splice(0);
    bank.replaceChildren();
    drawButton.disabled = partita.deck.length === 0;
    fitCards();
    richiediRidisegno();
  }

  const resize = () => fitCards();
  window.addEventListener('resize', resize);
  close = openModal(dialog, {
    onCancel: () => close(),
    initialFocus: drawButton,
    onClosed: () => {
      if (closed) return;
      closed = true;
      window.removeEventListener('resize', resize);
      confermaInterazioneMazzoNemesi();
      richiediRidisegno();
    }
  });
  drawOne();
}

// Codice eseguito all'avvio, nell'ordine di sempre
export function avvio(): void {
  // Tocco sul mazzo in alto (testata): compare il pulsante "Pesca carta" (per gli effetti che fanno pescare o guardare la
  // carta in cima); non con la scelta del giocatore 1/2 o 3/4 in sospeso
  dockDeck.addEventListener('click', () => {
    if (!ui.isTransitioning && !modals.length && !needsPairChoice()) openDeckPopover();
  });
}
