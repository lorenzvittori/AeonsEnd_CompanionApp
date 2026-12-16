// ui/componenti/condividi-dialogo.ts: finestre di esportazione e importazione della partita tramite codice Base85.
// Livello 3 (ui/componenti/). Dipende da: regole/codice-partita.ts, regole/salvataggio.ts, stato/ (catalogo, partita,
// preferenze, salvataggio, flusso-nuova-partita), dati/schede-nemesi.ts, ui/ base (testi, dom, ridisegno),
// ui/componenti/dialoghi.ts.
// Usato da: ui/finestre/menu-laterale.ts (openExportGame), ui/schermate/gestione-digitale.ts (openImportGame).

import { caricaSchedeNemesi } from '../../dati/schede-nemesi.ts';
import { codificaPartita, decodificaPartita } from '../../regole/codice-partita.ts';
import { snapshotGame } from '../../regole/salvataggio.ts';
import { catalogo } from '../../stato/catalogo.ts';
import { azzeraFlusso } from '../../stato/flusso-nuova-partita.ts';
import { partita, turnPairsOn } from '../../stato/partita.ts';
import { preferenze, setTurnPairs } from '../../stato/preferenze.ts';
import { scriviSalvataggioImportato } from '../../stato/salvataggio.ts';
import { el } from '../dom.ts';
import { riprendiPartita } from '../ridisegno.ts';
import { T } from '../testi.ts';
import { button, dialogShell, openModal, showToast } from './dialoghi.ts';

// Apre la finestra "Esporta partita" con il codice Base85 pronto da copiare
export async function openExportGame(): Promise<void> {
  let close = () => {};
  const cancel = () => close();
  const dialog = dialogShell(T.exportGame, '', cancel, { displayTitle: true });
  const hint = el('p', 'ae-modal-text', T.exportGameHint);
  const area = el('textarea', 'ae-code-box') as HTMLTextAreaElement;
  area.readOnly = true;
  area.rows = 4;
  area.spellcheck = false;
  area.setAttribute('aria-label', T.exportGame);

  const errEl = el('p', 'ae-code-error');
  errEl.hidden = true;

  const footer = el('div', 'ae-modal-footer');
  const closeBtn = button(T.close, 'secondary', cancel);
  const copyBtn = button(T.copyCode, 'primary', () => {
    const val = area.value;
    if (!val) return;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(val).then(() => showToast(T.codeCopied)).catch(() => copiaFallback(area));
    } else {
      copiaFallback(area);
    }
  });
  copyBtn.disabled = true;
  footer.append(closeBtn, copyBtn);

  dialog.append(hint, area, errEl, footer);
  close = openModal(dialog, { onCancel: cancel, initialFocus: closeBtn });

  try {
    if (!catalogo.deckSetup) throw new Error('Catalogo non caricato');
    const nemeses = await caricaSchedeNemesi();
    const codice = codificaPartita(
      snapshotGame(partita),
      preferenze.settings,
      { cards: catalogo.allCards, nemeses, products: catalogo.products, deckSetup: catalogo.deckSetup },
      { pairMode: turnPairsOn() }
    );
    area.value = codice;
    copyBtn.disabled = false;
    area.addEventListener('focus', () => area.select());
  } catch (err) {
    console.warn('Errore esportazione partita', err);
    errEl.textContent = T.importGameError;
    errEl.hidden = false;
  }
}

function copiaFallback(area: HTMLTextAreaElement): void {
  area.focus();
  area.select();
  try {
    document.execCommand('copy');
    showToast(T.codeCopied);
  } catch (err) {
    console.warn('Copia non riuscita', err);
  }
}

// Apre la finestra "Importa partita" per incollare il codice Base85 e riprendere la partita
export function openImportGame(): void {
  let close = () => {};
  const cancel = () => close();
  const dialog = dialogShell(T.importGame, '', cancel, { displayTitle: true });
  const hint = el('p', 'ae-modal-text', T.importGameHint);
  const area = el('textarea', 'ae-code-box') as HTMLTextAreaElement;
  area.rows = 4;
  area.spellcheck = false;
  area.placeholder = T.importGamePlaceholder;
  area.setAttribute('aria-label', T.importGame);

  const errEl = el('p', 'ae-code-error');
  errEl.hidden = true;

  const footer = el('div', 'ae-modal-footer');
  const cancelBtn = button(T.cancel, 'secondary', cancel);
  const confirmBtn = button(T.importGameConfirm, 'primary', async () => {
    const codice = area.value.trim();
    if (!codice) {
      errEl.textContent = T.importGameInvalid;
      errEl.hidden = false;
      area.focus();
      return;
    }
    confirmBtn.disabled = true;
    errEl.hidden = true;
    try {
      if (!catalogo.deckSetup) throw new Error('Catalogo non caricato');
      const nemeses = await caricaSchedeNemesi();
      const dec = decodificaPartita(codice, {
        cards: catalogo.allCards,
        nemeses,
        products: catalogo.products,
        deckSetup: catalogo.deckSetup
      });
      setTurnPairs(dec.pairMode);
      scriviSalvataggioImportato(dec.settings, dec.state);
      azzeraFlusso();
      close();
      riprendiPartita();
    } catch (err) {
      console.warn('Errore importazione partita', err);
      errEl.textContent = T.importGameInvalid;
      errEl.hidden = false;
      confirmBtn.disabled = false;
      area.focus();
    }
  });
  footer.append(cancelBtn, confirmBtn);

  area.addEventListener('input', () => { errEl.hidden = true; });
  dialog.append(hint, area, errEl, footer);
  close = openModal(dialog, { onCancel: cancel, initialFocus: area });
}
