// ui/schermate/gestione-digitale.ts: Nuova partita, fase 1 di 3 "Gestione digitale": tre moduli (mazzo nemesi, ordine dei turni,
// contatori vita), oggi sempre accesi e bloccati, e Continua, che tiene i moduli nello stato del flusso e apre la fase 2
// (Configurazione). La X torna al menu iniziale senza creare né cambiare partite.
// Sta dentro la pagina iniziale (#start); la mostra setStartMode (ui/navigazione.ts) con disegnaGestioneDigitale.
// Livello 5 (ui/schermate/). Dipende da: stato/flusso-nuova-partita.ts, ui/ base (dom, pagina, testi, ridisegno),
// ui/componenti/flusso-*.ts. Usato da: ui/navigazione.ts.
import { azzeraFlusso, MODULI_BLOCCATI, moduliDigitali } from '../../stato/flusso-nuova-partita.ts';
import type { ModuliDigitali } from '../../tipi/nuova-partita.ts';
import { openImportGame } from '../componenti/condividi-dialogo.ts';
import { button } from '../componenti/dialoghi.ts';
import { ICONA_CONTATORI_VITA, ICONA_MAZZO_NEMESI, ICONA_ORDINE_TURNI } from '../componenti/flusso-icone.ts';
import { creaInterruttoreFlusso } from '../componenti/flusso-interruttore.ts';
import { creaPulsantePrimario } from '../componenti/flusso-pulsante.ts';
import { creaTestataFlusso } from '../componenti/flusso-testata.ts';
import { creaTitoloFase } from '../componenti/flusso-titolo.ts';
import { el, pageEl } from '../dom.ts';
import { startLayer } from '../pagina.ts';
import { vaiA } from '../ridisegno.ts';
import { T } from '../testi.ts';

interface Modulo {
  chiave: keyof ModuliDigitali;
  icona: string;
  titolo: string;
  nota: string;
}

function moduli(): Modulo[] {
  return [
    { chiave: 'nemesisDeck', icona: ICONA_MAZZO_NEMESI, titolo: T.digitalNemesisDeck, nota: T.digitalNemesisDeckNote },
    { chiave: 'turnOrder', icona: ICONA_ORDINE_TURNI, titolo: T.digitalTurnOrder, nota: T.digitalTurnOrderNote },
    { chiave: 'lifeCounters', icona: ICONA_CONTATORI_VITA, titolo: T.digitalLifeCounters, nota: T.digitalLifeCountersNote }
  ];
}

// Riga di un modulo: icona | titolo e sottotitolo | interruttore. Niente riquadri.
function creaRiga(m: Modulo): HTMLElement {
  const riga = el('div', 'digital-module');
  riga.dataset.modulo = m.chiave;
  const icona = el('div', 'digital-module-icon');
  icona.innerHTML = m.icona;
  const testi = el('div', 'digital-module-text');
  testi.append(el('span', 'digital-module-title', m.titolo), el('span', 'digital-module-note', m.nota));
  riga.append(icona, testi, creaInterruttoreFlusso(m.titolo, moduliDigitali[m.chiave], MODULI_BLOCCATI));
  return riga;
}

export function gestioneDigitale(): HTMLElement {
  const esistente = document.getElementById('gestione-digitale');
  if (esistente) return esistente;
  const radice = el('section', 'gestione-digitale');
  radice.id = 'gestione-digitale';
  radice.setAttribute('aria-label', T.digitalTitle);
  const testata = creaTestataFlusso(1, () => { azzeraFlusso(); vaiA('menu'); });
  const contenuto = el('div', 'gestione-digitale-contenuto');
  const elenco = el('div', 'digital-modules');
  moduli().forEach((m, i) => {
    if (i > 0) elenco.appendChild(el('hr', 'digital-separator'));
    elenco.appendChild(creaRiga(m));
  });
  const nota = el('div', 'digital-note');
  nota.append(el('hr', 'digital-note-linea'), el('p', '', T.digitalNoteNow), el('p', '', T.digitalNoteFuture));
  contenuto.append(creaTitoloFase(T.digitalTitle, T.digitalAsk), elenco, nota);
  const basso = el('div', 'gestione-digitale-basso');
  const importa = button(T.importGame, 'secondary', () => openImportGame());
  importa.classList.add('ae-button--full', 'gestione-digitale-importa');
  const continua = creaPulsantePrimario(T.continueLabel, () => vaiA('configurazione'));
  continua.id = 'gestione-digitale-continua';
  basso.append(importa, continua);
  radice.append(testata.radice, contenuto, basso);
  startLayer.appendChild(radice);
  return radice;
}

// Mostra o nasconde la fase 1; restituisce dove va il fuoco (Continua)
export function disegnaGestioneDigitale(visibile: boolean): HTMLElement | null {
  const radice = gestioneDigitale();
  radice.hidden = !visibile;
  return visibile ? pageEl(radice, '#gestione-digitale-continua', HTMLButtonElement) : null;
}
