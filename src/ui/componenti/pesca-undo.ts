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
  const cards: { id: number; data: Carta; node: HTMLDivElement; art: HTMLSpanElement }[] = [];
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
    const action = (label: string, variant: string, apply: () => void) => {
      const b = button(label, variant, () => {
        apply();
        removeCard(id);
        drawButton.disabled = partita.deck.length === 0;
        richiediRidisegno();
      });
      b.classList.add('ae-deck-batch-action');
      return b;
    };
    actions.append(
      action(T.putBack, 'secondary', () => rimettiDalBancoMazzoNemesi(data)),
      action(T.discardDrawn, 'danger', () => {
        scartaDalBancoMazzoNemesi(data);
        if (art.getBoundingClientRect().width) discardFlights.push(flyToDiscard([art]));
      }),
      action(T.putIntoPlay, 'primary', () => { mettiInGiocoDalBancoMazzoNemesi(data); })
    );
    node.append(art, actions);
    bank.appendChild(node);
    cards.push({ id, data, node, art });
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
