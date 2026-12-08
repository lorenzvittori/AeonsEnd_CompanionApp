// ui/componenti/flusso-selettori.ts: i pezzi della Configurazione (fase 2) fatti di solo testo e linee, senza riquadri:
// l'intestazione di sezione (testo maiuscolo e linea che occupa lo spazio restante), il selettore del numero di giocatori
// (icona, numero, sottolineatura sul selezionato) e quello della modalità (due voci con linea verticale). Selezione singola ed
// esclusiva (role="radiogroup"); i selettori non hanno stato: `imposta` ridisegna dal valore dello stato del flusso.
// L'icona dei giocatori è l'immagine di Assets/ui/icons/players-N.svg usata come maschera (colore da `currentColor`).
// Livello 3 (ui/componenti/). Dipende da: ui/dom.ts. Usato da: ui/schermate/configurazione.ts.
import { el } from '../dom.ts';

export function creaIntestazioneSezione(testo: string): HTMLElement {
  return el('h2', 'flusso-sezione-titolo', testo);
}

export interface SelettoreFlusso<V> {
  radice: HTMLElement;
  imposta: (valore: V) => void;
}

// Numero di giocatori: un elemento per valore, tutta l'area cliccabile
export function creaSelettoreGiocatori(valori: readonly number[], etichetta: (n: number) => string, gruppo: string,
  alScelta: (n: number) => void): SelettoreFlusso<number> {
  const radice = el('div', 'flusso-giocatori');
  radice.setAttribute('role', 'radiogroup');
  radice.setAttribute('aria-label', gruppo);
  const voci = valori.map(n => {
    const b = el('button', 'flusso-giocatori-voce');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', etichetta(n));
    b.dataset.valore = String(n);
    const icona = el('span', 'flusso-giocatori-icona');
    icona.dataset.n = String(n);
    icona.setAttribute('aria-hidden', 'true');
    b.append(icona, el('span', 'flusso-giocatori-numero', String(n)));
    b.addEventListener('click', () => alScelta(n));
    return b;
  });
  radice.append(...voci);
  return {
    radice,
    imposta: valore => voci.forEach(b => {
      const scelta = b.dataset.valore === String(valore);
      b.setAttribute('aria-checked', String(scelta));
      b.classList.toggle('is-scelto', scelta);
    })
  };
}

// Modalità: due voci della stessa larghezza con una linea verticale in mezzo
export function creaSelettoreModalita<V extends string>(
  voci: readonly { valore: V; testo: string; descrizione?: string }[], gruppo: string,
  alScelta: (v: V) => void): SelettoreFlusso<V> {
  const radice = el('div', 'flusso-modalita');
  radice.setAttribute('role', 'radiogroup');
  radice.setAttribute('aria-label', gruppo);
  const bottoni = voci.map(v => {
    const b = el('button', 'flusso-modalita-voce');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.dataset.valore = v.valore;
    b.appendChild(el('span', 'flusso-modalita-testo', v.testo));
    if (v.descrizione) b.appendChild(el('span', 'flusso-modalita-descrizione', v.descrizione));
    b.addEventListener('click', () => alScelta(v.valore));
    return b;
  });
  const linea = el('span', 'flusso-modalita-linea');
  linea.setAttribute('aria-hidden', 'true');
  radice.append(bottoni[0], linea, ...bottoni.slice(1));
  return {
    radice,
    imposta: valore => bottoni.forEach(b => {
      const scelta = b.dataset.valore === valore;
      b.setAttribute('aria-checked', String(scelta));
      b.classList.toggle('is-scelto', scelta);
    })
  };
}
