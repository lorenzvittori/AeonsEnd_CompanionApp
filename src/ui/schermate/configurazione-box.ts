// ui/schermate/configurazione-box.ts: la sezione "Box della partita" della Configurazione: il riquadro (icona scatola, titolo,
// "Modifica selezione", contatore dei prodotti scelti, chevron) e il menu che si apre, che è l'albero per wave della
// Biblioteca (`creaAlberoBox`) usato nel suo contesto "Box della partita": solo i prodotti della collezione, caselle
// indipendenti (scegliere una mini espansione non sceglie la scatola base, togliere la base non toglie le espansioni), stesso
// footer Azzera / Applica; le scelte valgono solo con Applica. Il menu non cambia mai la collezione. Con la collezione vuota il
// tocco apre invece "La mia collezione" (nessuna quarta fase). Le wave chiuse restano chiuse finché l'app è aperta.
// Livello 5 (ui/schermate/), file di supporto di configurazione.ts. Dipende da: regole/nemesi-ammesse.ts, stato/ (preferenze,
// flusso), ui/ base (dom, testi), ui/componenti/ (dialoghi, flusso-icone), ui/finestre/ (biblioteca-box, opzioni),
// dati/collezione.ts, configurazione-dati.ts. Usato da: configurazione.ts, configurazione-avviso.ts.
import { productName } from '../../dati/collezione.ts';
import { ordineBoxCatalogo } from '../../regole/nemesi-ammesse.ts';
import { configurazione, riallineaBoxAllaCollezione } from '../../stato/flusso-nuova-partita.ts';
import { preferenze } from '../../stato/preferenze.ts';
import { openModal } from '../componenti/dialoghi.ts';
import { CHEVRON_DESTRA, ICONA_BOX } from '../componenti/flusso-icone.ts';
import { el } from '../dom.ts';
import { creaAlberoBox } from '../finestre/biblioteca-box.ts';
import { openCollection } from '../finestre/opzioni.ts';
import { T } from '../testi.ts';
import { aggiornaConfigurazione } from './configurazione-dati.ts';

// Le wave chiuse dall'utente nel menu (all'inizio tutte aperte)
const waveChiuse = new Set<string>();

// Apre il menu dei Box della partita; con la collezione vuota apre La mia collezione e, salvata, riallinea i Box
export function apriMenuBox(): void {
  const collezione = preferenze.collection;
  if (!collezione || collezione.size === 0) {
    openCollection(null, () => {
      riallineaBoxAllaCollezione(preferenze.collection ?? new Set());
      aggiornaConfigurazione();
    });
    return;
  }
  const bozza = new Set<string>(configurazione.boxPartita);
  const voci = ordineBoxCatalogo(collezione).map(c => ({ valore: c, testo: productName(c) }));
  const pannello = el('div', 'biblioteca-fpanel biblioteca-fpanel--albero flusso-box-pannello');
  pannello.setAttribute('role', 'dialog');
  pannello.setAttribute('aria-modal', 'true');
  pannello.setAttribute('aria-label', T.configBoxesTitle);
  const contatore = el('span', 'biblioteca-fpanel-selected');
  const titolo = el('div', 'biblioteca-fpanel-title');
  titolo.append(el('span', 'biblioteca-fpanel-title-text', T.configBoxesTitle), contatore);
  const albero = creaAlberoBox(voci, bozza, waveChiuse, contatore, () => undefined);
  const elenco = el('div', 'biblioteca-fpanel-list');
  elenco.appendChild(albero.nodo);
  const descrizione = el('p', 'flusso-box-intro', T.configBoxesHint);
  const azzera = el('button', 'biblioteca-fpanel-clear', T.libraryClear);
  azzera.type = 'button';
  const applica = el('button', 'biblioteca-fpanel-apply', T.libraryApply);
  applica.type = 'button';
  const azioni = el('div', 'biblioteca-fpanel-actions');
  azioni.append(azzera, applica);
  pannello.append(titolo, descrizione, elenco, azioni);
  let chiudi: () => void = () => undefined;
  azzera.addEventListener('click', () => { bozza.clear(); albero.aggiorna(); });
  applica.addEventListener('click', () => {
    configurazione.boxPartita = new Set(bozza);
    chiudi();
    aggiornaConfigurazione();
  });
  chiudi = openModal(pannello, { onCancel: () => chiudi() });
}

export interface SezioneBox {
  radice: HTMLButtonElement;
  aggiorna: () => void;
}

// Il riquadro: tutta la superficie è cliccabile. Il contatore conta i prodotti scelti (non le wave)
export function creaRiquadroBox(): SezioneBox {
  const radice = el('button', 'cfg-riquadro cfg-riquadro-box');
  radice.type = 'button';
  radice.setAttribute('aria-haspopup', 'dialog');
  const icona = el('span', 'cfg-riquadro-icona');
  icona.innerHTML = ICONA_BOX;
  const testi = el('span', 'cfg-riquadro-testi');
  testi.append(el('span', 'cfg-riquadro-titolo', T.configBoxesTitle), el('span', 'cfg-riquadro-sotto', T.configBoxesEdit));
  const conto = el('span', 'cfg-contatore');
  const chevron = el('span', 'cfg-chevron');
  chevron.innerHTML = CHEVRON_DESTRA;
  radice.append(icona, testi, conto, chevron);
  radice.addEventListener('click', apriMenuBox);
  return { radice, aggiorna: () => { conto.textContent = String(configurazione.boxPartita.size); } };
}
