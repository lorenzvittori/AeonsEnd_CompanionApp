// ui/componenti/pesca-undo.ts: il banco delle carte pescate dal mazzo nemesi, Annulla sospeso dopo l'undo dal menu e
// conferma di "Esci dalla partita".
// Livello 3 (ui/componenti/). Dipende da: stato/partita.ts (lettura e azioni), tipi/dati.ts, ui/ base (testi, pagina,
// dom, ridisegno), ui/componenti (componenti, dialoghi, testata, ripristino). Usato da: menu laterale, navigazione,
// testata.

import { T } from '../testi.ts';
import { cardArt, needsPairChoice } from './componenti.ts';
import { button, dialogShell, modals, openModal } from './dialoghi.ts';
import { dockDeck, flyToDeck, flyToDiscard } from './testata.ts';
import { confermaInterazioneMazzoNemesi, iniziaInterazioneMazzoNemesi,
  mettiInGiocoDalBancoMazzoNemesi, partita, pescaNelBancoMazzoNemesi, rimettiDalBancoMazzoNemesi,
  scartaDalBancoMazzoNemesi } from '../../stato/partita.ts';
import type { Carta } from '../../tipi/dati.ts';
import { ui } from '../pagina.ts';
import { el, query } from '../dom.ts';
import { richiediRidisegno } from '../ridisegno.ts';
import { undo } from './ripristino.ts';

function actionIcon(name: 'return' | 'play' | 'discard'): HTMLSpanElement {
  const icon = el('span', `ae-deck-batch-icon ae-deck-batch-icon--${name}`);
  icon.setAttribute('aria-hidden', 'true');
  return icon;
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
  let viewedCardIndex = 0;
  const cards: {
    id: number;
    data: Carta;
    node: HTMLDivElement;
    art: HTMLSpanElement;
    returnButton: HTMLButtonElement;
    actions: HTMLDivElement;
  }[] = [];
  const discardFlights: (() => void)[] = [];
  const dialog = dialogShell(T.deckCardTitle, T.cardsRevealed(0), () => close(), { displayTitle: false });
  dialog.classList.add('ae-deck-batch');
  const updateRevealedLabel = (count: number) => {
    const label = query(dialog, '.ae-modal-kind', HTMLParagraphElement);
    if (!label) throw new Error('Conteggio carte rivelate mancante');
    label.textContent = T.cardsRevealed(count);
  };
  const drawButton = button(T.drawCard, 'primary', drawOne);
  const footer = el('div', 'ae-modal-footer ae-deck-batch-footer');
  footer.appendChild(drawButton);
  const bank = el('div', 'ae-deck-batch-bank');
  const pagination = el('div', 'ae-deck-batch-pagination');
  const dots: HTMLButtonElement[] = [];
  pagination.setAttribute('role', 'group');
  pagination.setAttribute('aria-label', T.deckCardTitle);
  dialog.append(bank, pagination, footer);

  const fitCards = () => {
    if (!cards.length) return;
    const gap = Number.parseFloat(getComputedStyle(cards[0].node).rowGap) || 0;
    const artHeight = Math.min(window.innerHeight * 0.62, bank.clientWidth * 0.82 * 88 / 63);
    const width = artHeight * 63 / 88;
    const sidePadding = (bank.clientWidth - width) / 2;
    bank.style.paddingLeft = sidePadding + 'px';
    bank.style.paddingRight = sidePadding + 'px';
    cards.forEach(card => {
      const overlap = Math.ceil(card.returnButton.offsetHeight * 0.3);
      card.returnButton.style.marginBottom = `-${gap + overlap}px`;
      card.node.style.width = width + 'px';
      card.art.style.width = width + 'px';
      card.art.style.height = artHeight + 'px';
      card.actions.style.width = width + 'px';
    });
    const firstOverlap = Math.ceil(cards[0].returnButton.offsetHeight * 0.3);
    bank.style.height = (cards[0].returnButton.offsetHeight + artHeight + cards[0].actions.offsetHeight + gap - firstOverlap) + 'px';
  };

  function scrollToCard(index: number, behavior: ScrollBehavior = 'smooth'): void {
    const card = cards[index];
    if (!card) return;
    const bankRect = bank.getBoundingClientRect();
    const cardRect = card.node.getBoundingClientRect();
    const offset = cardRect.left - bankRect.left - (bank.clientWidth - card.node.offsetWidth) / 2;
    bank.scrollTo({ left: bank.scrollLeft + offset, behavior });
  }

  function updatePagination(): void {
    while (dots.length > cards.length) dots.pop()?.remove();
    while (dots.length < cards.length) {
      const dot = button('', 'secondary', () => scrollToCard(dots.indexOf(dot)));
      dot.classList.add('ae-deck-batch-dot');
      dots.push(dot);
      pagination.appendChild(dot);
    }
    dots.forEach((dot, index) => {
      dot.setAttribute('aria-label', T.deckCardPosition(index + 1, cards.length));
      if (index === viewedCardIndex) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
  }

  function syncViewedCard(): void {
    if (!cards.length) return;
    const center = bank.getBoundingClientRect().left + bank.clientWidth / 2;
    let nearestIndex = 0;
    let nearestDistance = Number.POSITIVE_INFINITY;
    cards.forEach((card, index) => {
      const cardRect = card.node.getBoundingClientRect();
      const distance = Math.abs(cardRect.left + cardRect.width / 2 - center);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = index;
      }
    });
    if (nearestIndex === viewedCardIndex) return;
    viewedCardIndex = nearestIndex;
    updatePagination();
  }

  bank.addEventListener('scroll', syncViewedCard, { passive: true });

  function removeCard(id: number): void {
    const index = cards.findIndex(card => card.id === id);
    if (index < 0) return;
    cards[index].node.remove();
    cards.splice(index, 1);
    if (index < viewedCardIndex) viewedCardIndex--;
    else if (index === viewedCardIndex) viewedCardIndex = Math.min(index, cards.length - 1);
    viewedCardIndex = Math.max(0, viewedCardIndex);
    updatePagination();
    if (cards.length) fitCards();
    else {
      bank.style.height = '0px';
      bank.style.paddingLeft = '0px';
      bank.style.paddingRight = '0px';
    }
    scrollToCard(viewedCardIndex, 'auto');
    if (!cards.length) close();
  }

  function makeCard(data: Carta): void {
    const node = el('div', 'ae-deck-batch-card');
    const art = cardArt(data);
    art.classList.add('ae-deck-batch-art');
    node.setAttribute('aria-label', T.cardDrawn(data.name));
    const id = ++nextCardId;
    const returnButton = button('', 'secondary', () => {
      rimettiDalBancoMazzoNemesi(data);
      flyToDeck(art);
      removeCard(id);
      drawButton.disabled = partita.deck.length === 0;
      richiediRidisegno();
    });
    returnButton.classList.add('ae-deck-batch-return');
    returnButton.setAttribute('aria-label', T.putBack);
    returnButton.append(actionIcon('return'), el('span', '', T.putBack));
    const actions = el('div', 'ae-deck-batch-actions');
    const action = (label: string, variant: string, apply: () => void, icon: HTMLElement) => {
      const b = button('', variant, () => {
        apply();
        removeCard(id);
        drawButton.disabled = partita.deck.length === 0;
        richiediRidisegno();
      });
      b.setAttribute('aria-label', label);
      b.append(icon, el('span', '', label));
      b.classList.add('ae-deck-batch-action');
      return b;
    };
    actions.append(
      action(T.putIntoPlay, 'primary', () => { mettiInGiocoDalBancoMazzoNemesi(data); },
        actionIcon('play')),
      action(T.discardDrawn, 'danger', () => {
        scartaDalBancoMazzoNemesi(data);
        if (art.getBoundingClientRect().width) flyToDiscard([art]);
      }, actionIcon('discard'))
    );
    node.append(returnButton, art, actions);
    bank.appendChild(node);
    cards.push({ id, data, node, art, returnButton, actions });
    viewedCardIndex = cards.length - 1;
    updatePagination();
    fitCards();
    scrollToCard(viewedCardIndex);
  }

  function drawOne(): void {
    const data = pescaNelBancoMazzoNemesi();
    if (!data) {
      drawButton.disabled = true;
      return;
    }
    makeCard(data);
    updateRevealedLabel(nextCardId);
    drawButton.disabled = partita.deck.length === 0;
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
      bank.removeEventListener('scroll', syncViewedCard);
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
