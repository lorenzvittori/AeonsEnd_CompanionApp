// ui/schermate/configurazione.ts: Nuova partita, fase 2 di 3 "Configurazione": giocatori, modalità (Standard o Spedizione),
// Box della partita e Nemesi (con la casella delle esterne e l'avviso Carte insufficienti), più Indietro (alla fase 1, senza
// perdere le scelte) e Continua. Il pannello sotto il selettore descrive la modalità scelta. Continua si accende solo se il
// mazzo si può costruire; tiene le scelte nello stato del flusso, ricorda gli ultimi Box e apre la fase 3 (Preparazione).
// Qui non nasce nessuna partita.
// Sta dentro la pagina iniziale (#start); la mostra setStartMode (ui/navigazione.ts) con disegnaConfigurazione. Ogni cambio di
// scelte passa da `aggiorna`, che rivaluta tutto con la funzione condivisa (regole/nuova-partita-vista.ts) e ridisegna.
// Livello 5 (ui/schermate/). Dipende da: dati/schede-nemesi.ts, stato/ (catalogo, flusso, preferenze), ui/ base (dom, pagina,
// testi, ridisegno), ui/componenti/ (dialoghi, flusso-*), file di supporto configurazione-*.ts. Usato da: ui/navigazione.ts.
import { caricaSchedeNemesi } from '../../dati/schede-nemesi.ts';
import { catalogo } from '../../stato/catalogo.ts';
import { azzeraFlusso, configurazione, iniziaConfigurazione, riallineaBoxAllaCollezione } from '../../stato/flusso-nuova-partita.ts';
import { loadUltimiBox, preferenze, saveUltimiBox, setTurnPairs } from '../../stato/preferenze.ts';
import { turnPairsOn } from '../../stato/partita.ts';
import type { ModalitaPartita } from '../../tipi/nuova-partita.ts';
import { showToast } from '../componenti/dialoghi.ts';
import { creaPulsanteIndietro, creaPulsantePrimario, impostaPulsanteAbilitato } from '../componenti/flusso-pulsante.ts';
import { creaIntestazioneSezione, creaSelettoreGiocatori, creaSelettoreModalita } from '../componenti/flusso-selettori.ts';
import { creaTestataFlusso } from '../componenti/flusso-testata.ts';
import { creaTitoloFase } from '../componenti/flusso-titolo.ts';
import { el, pageEl, query } from '../dom.ts';
import { startLayer } from '../pagina.ts';
import { vaiA } from '../ridisegno.ts';
import { T } from '../testi.ts';
import { creaAvvisoCarte } from './configurazione-avviso.ts';
import { creaRiquadroBox } from './configurazione-box.ts';
import { registraRidisegnoConfigurazione, valutaEAllinea } from './configurazione-dati.ts';
import { creaSezioneNemesi } from './configurazione-nemesi.ts';

interface Pezzi {
  radice: HTMLElement;
  aggiorna: () => void;
}

let pezzi: Pezzi | null = null;

function sezione(titolo: string, ...figli: HTMLElement[]): HTMLElement {
  const s = el('section', 'configurazione-sezione');
  s.append(creaIntestazioneSezione(titolo), ...figli);
  return s;
}

function creaPannelloModalita(): { radice: HTMLElement; aggiorna: (mode: ModalitaPartita) => void } {
  const radice = el('div', 'cfg-modalita-pannello');
  radice.setAttribute('aria-live', 'polite');
  const titolo = el('h3', 'cfg-modalita-titolo');
  const descrizione = el('p', 'cfg-modalita-descrizione');
  const separatore = el('span', 'cfg-modalita-separatore');
  separatore.setAttribute('aria-hidden', 'true');
  const elenco = el('ul', 'cfg-modalita-caratteristiche');
  const caratteristiche = [
    { testo: T.configModeFeatureBasicNemesis, standard: true, spedizione: true },
    { testo: T.configModeFeatureUpgradedNemesis, standard: false, spedizione: true },
    { testo: T.configModeFeatureTreasures, standard: false, spedizione: true }
  ].map(caratteristica => {
    const riga = el('li', 'cfg-modalita-caratteristica');
    const icona = el('span', 'cfg-modalita-icona');
    icona.setAttribute('aria-hidden', 'true');
    riga.append(icona, el('span', 'cfg-modalita-voce-testo', caratteristica.testo));
    elenco.appendChild(riga);
    return { ...caratteristica, riga, icona };
  });
  radice.append(titolo, descrizione, separatore, elenco);

  return {
    radice,
    aggiorna: mode => {
      const spedizione = mode === 'expedition';
      titolo.textContent = spedizione ? T.configModePanelTitleExpedition : T.configModePanelTitleStandard;
      descrizione.textContent = spedizione
        ? T.configModePanelDescriptionExpedition
        : T.configModePanelDescriptionStandard;
      caratteristiche.forEach(caratteristica => {
        const inclusa = spedizione ? caratteristica.spedizione : caratteristica.standard;
        caratteristica.icona.textContent = inclusa ? '✓' : '✕';
        caratteristica.riga.classList.toggle('is-inclusa', inclusa);
        caratteristica.riga.classList.toggle('is-esclusa', !inclusa);
        caratteristica.riga.setAttribute('aria-label', T.configModeFeatureStatus(caratteristica.testo, inclusa));
      });
    }
  };
}

function costruisci(): Pezzi {
  const radice = el('section', 'configurazione');
  radice.id = 'configurazione';
  radice.setAttribute('aria-label', T.configTitle);
  const testata = creaTestataFlusso(2, () => { azzeraFlusso(); vaiA('menu'); });

  const giocatori = creaSelettoreGiocatori(giocatoriPossibili(), T.players, T.configPlayers, n => {
    configurazione.players = n;
    aggiorna();
  });
  const carteTurno = el('label', 'ae-switch-row options-switch config-turn-pairs');
  const carteTurnoInput = document.createElement('input');
  carteTurnoInput.type = 'checkbox';
  carteTurnoInput.setAttribute('role', 'switch');
  carteTurnoInput.checked = turnPairsOn();
  carteTurnoInput.addEventListener('change', () => setTurnPairs(carteTurnoInput.checked));
  const carteTurnoTesto = el('span', 'options-switch-text');
  carteTurnoTesto.append(el('span', 'options-item-label', T.turnPairsOption), el('span', 'options-item-note', T.turnPairsHint));
  const carteTurnoSwitch = el('span', 'ae-switch');
  carteTurnoSwitch.setAttribute('aria-hidden', 'true');
  carteTurno.append(carteTurnoTesto, carteTurnoInput, carteTurnoSwitch);
  const modalita = creaSelettoreModalita<ModalitaPartita>([
    { valore: 'standard', testo: T.configModeStandard },
    { valore: 'expedition', testo: T.configModeExpedition }
  ], T.configMode, m => {
    configurazione.mode = m;
    aggiorna();
  });
  const pannelloModalita = creaPannelloModalita();
  const box = creaRiquadroBox();
  const nemesi = creaSezioneNemesi();
  const avviso = creaAvvisoCarte();

  const colonna = el('div', 'configurazione-colonna');
  colonna.append(creaTitoloFase(T.configTitle),
    sezione(T.configPlayers, giocatori.radice, carteTurno), sezione(T.configMode, modalita.radice, pannelloModalita.radice),
    sezione(T.configBoxes, box.radice),
    sezione(T.configNemesis, nemesi.radice, avviso.radice));
  const contenuto = el('div', 'configurazione-contenuto');
  contenuto.appendChild(colonna);

  const basso = el('div', 'configurazione-basso');
  const indietro = creaPulsanteIndietro(T.configBack, () => vaiA('gestione-digitale'));
  const continua = creaPulsantePrimario(T.continueLabel, () => {
    // Le scelte restano nello stato del flusso, si ricordano gli ultimi Box usati e si passa alla Preparazione
    const esito = valutaEAllinea();
    if (!esito || !esito.valutazione.pronta) return;
    saveUltimiBox(configurazione.boxPartita);
    vaiA('preparazione');
  });
  continua.id = 'configurazione-continua';
  basso.append(indietro, continua);
  radice.append(testata.radice, contenuto, basso);
  startLayer.appendChild(radice);

  function aggiorna(): void {
    const esito = valutaEAllinea();
    giocatori.imposta(configurazione.players);
    carteTurno.hidden = configurazione.players !== 4;
    modalita.imposta(configurazione.mode);
    pannelloModalita.aggiorna(configurazione.mode);
    box.aggiorna();
    const v = esito ? esito.valutazione : null;
    nemesi.aggiorna(v);
    avviso.aggiorna(v ? v.carenze : []);
    impostaPulsanteAbilitato(continua, v !== null && v.pronta);
    // Una nemesi non più ammessa si cancella e lo si dice: non se ne sceglie un'altra e i Box non si toccano
    if (esito && esito.nemesiPersa) showToast(T.configNemesisReset);
  }
  registraRidisegnoConfigurazione(aggiorna);
  return { radice, aggiorna };
}

// I numeri di giocatori di deck-setup.json (come la Nuova partita di oggi)
function giocatoriPossibili(): number[] {
  const setup = catalogo.deckSetup;
  return setup ? Object.keys(setup.battles[0].players).map(Number) : [1, 2, 3, 4];
}

// Mostra o nasconde la fase 2; restituisce dove va il fuoco (Continua se acceso, altrimenti il selettore dei giocatori)
export function disegnaConfigurazione(visibile: boolean): HTMLElement | null {
  // La schermata si costruisce alla prima apertura, quando i dati del catalogo ci sono di sicuro
  if (!visibile) {
    if (pezzi) pezzi.radice.hidden = true;
    return null;
  }
  if (!pezzi) pezzi = costruisci();
  pezzi.radice.hidden = false;
  const collezione = preferenze.collection ?? new Set<string>();
  iniziaConfigurazione({
    players: preferenze.settings.players,
    mode: 'expedition',
    collezione,
    ultimiBox: loadUltimiBox()
  });
  riallineaBoxAllaCollezione(collezione);
  pezzi.aggiorna();
  // nemeses.json si legge la prima volta; a lettura finita la schermata si ridisegna (se è ancora aperta)
  const aperta = pezzi;
  caricaSchedeNemesi().then(() => { if (!aperta.radice.hidden) aperta.aggiorna(); })
    .catch((err: unknown) => console.error('nemeses.json non letto, la Configurazione resta senza nemesi:', err));
  return query(pezzi.radice, '.flusso-giocatori-voce[aria-checked="true"]', HTMLElement)
    ?? pageEl(pezzi.radice, '.flusso-giocatori-voce', HTMLElement);
}
