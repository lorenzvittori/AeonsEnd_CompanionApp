// ui/schermate/configurazione-elenco.ts: la schermata a tutto schermo "Seleziona Nemesi" della Configurazione: testata fissa con
// titolo e X, la casella delle esterne (la stessa dello stato condiviso), la riga di legenda e l'elenco che scorre senza barra.
// Niente ricerca, filtri, dado o indicatore delle fasi. Gruppi per prodotto con il percorso completo
// ("4 · The New Age · The Ancients"); ogni box mostra anche il tag della sua battaglia. Toccare una nemesi la sceglie e torna
// alla Configurazione; la X torna senza cambiare niente. Si apre come finestra della pila dei dialoghi (Indietro ed Esc la chiudono).
// Livello 5 (ui/schermate/), file di supporto di configurazione.ts. Dipende da: regole/ (nemesi-ammesse, nuova-partita-vista),
// stato/ (catalogo, flusso), ui/ base (dom, testi), ui/componenti/ (dialoghi, flusso-*), configurazione-dati.ts,
// configurazione-esterne.ts. Usato da: configurazione-nemesi.ts.
import { battagliaPrincipale, ordineBoxCatalogo, raggruppaNemesi } from '../../regole/nemesi-ammesse.ts';
import { percorsoProdotto } from '../../regole/nuova-partita-vista.ts';
import type { NemesiAmmessa } from '../../tipi/nuova-partita.ts';
import { catalogo } from '../../stato/catalogo.ts';
import { configurazione } from '../../stato/flusso-nuova-partita.ts';
import { openModal } from '../componenti/dialoghi.ts';
import { ICONA_X } from '../componenti/flusso-icone.ts';
import { creaBoxNemesi } from '../componenti/flusso-nemesi.ts';
import { el } from '../dom.ts';
import { T } from '../testi.ts';
import { aggiornaConfigurazione, ritrattoDi, valutazioneAttuale } from './configurazione-dati.ts';
import { creaBloccoEsterne } from './configurazione-esterne.ts';

export function apriElencoNemesi(): void {
  const schermo = el('div', 'flusso-schermo');
  schermo.setAttribute('role', 'dialog');
  schermo.setAttribute('aria-modal', 'true');
  schermo.setAttribute('aria-label', T.configNemesisSelect);
  let chiudi: () => void = () => undefined;

  const testata = el('header', 'flusso-schermo-testata');
  const x = el('button', 'flusso-schermo-chiudi');
  x.type = 'button';
  x.setAttribute('aria-label', T.close);
  x.innerHTML = ICONA_X;
  x.addEventListener('click', () => chiudi());
  testata.append(el('h2', 'flusso-schermo-titolo', T.configNemesisSelect), x);

  const esterne = creaBloccoEsterne();
  esterne.radice.classList.add('flusso-schermo-esterne');
  const elenco = el('div', 'flusso-schermo-elenco');
  schermo.append(testata, esterne.radice, elenco);

  const voce = (a: NemesiAmmessa): HTMLElement => {
    const battaglia = battagliaPrincipale(a.nemesi);
    return creaBoxNemesi({
      nome: a.nemesi.name,
      ritratto: ritrattoDi(a.nemesi.name),
      esterna: a.esterna,
      tagBattaglia: battaglia === null ? null : T.battle(battaglia),
      selezionata: a.nemesi.uid === configurazione.nemesiUid,
      etichettaLucchetto: T.configExternalLock
    }, () => {
      configurazione.nemesiUid = a.nemesi.uid;
      chiudi();
      aggiornaConfigurazione();
    });
  };

  function disegna(): void {
    const v = valutazioneAttuale();
    esterne.aggiorna(v);
    const ordine = ordineBoxCatalogo(Object.keys(catalogo.products));
    const gruppi = v ? raggruppaNemesi(v.ammesse, 'standard', ordine) : [];
    const nodi: HTMLElement[] = [];
    gruppi.forEach(g => {
      const sezione = el('section', 'flusso-gruppo');
      if (g.tipo === 'box') {
        sezione.append(el('h3', 'flusso-gruppo-titolo', percorsoProdotto(g.box, catalogo.products)), ...g.voci.map(voce));
      }
      nodi.push(sezione);
    });
    const posizione = elenco.scrollTop;
    elenco.replaceChildren(...nodi);
    elenco.scrollTop = posizione;
  }

  // La casella condivisa cambia le nemesi ammesse: l'elenco si ridisegna dopo che la Configurazione ha aggiornato le scelte
  esterne.radice.addEventListener('click', () => disegna());
  disegna();
  chiudi = openModal(schermo, { onCancel: () => chiudi(), initialFocus: x });
  const selezionata = elenco.querySelector('[data-selezionata="true"]');
  if (selezionata) selezionata.scrollIntoView({ block: 'center' });
}
