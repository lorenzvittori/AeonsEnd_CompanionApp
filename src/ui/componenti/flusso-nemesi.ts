// ui/componenti/flusso-nemesi.ts: i pezzi della Nemesi nella Configurazione: il box dell'elenco (nome a sinistra, ritratto
// originale a destra con la stessa sfumatura del menu), il ritratto (anche nel selettore), il lucchetto aperto delle nemesi
// esterne e il tag della battaglia. Il box non ripete wave o prodotto: stanno già nelle intestazioni dei gruppi. Non
// disegna immagini nuove: il ritratto è quello di nemesis-art.json (catalogo.nemesisArt), se la nemesi ce l'ha.
// Livello 3 (ui/componenti/). Dipende da: ui/dom.ts, flusso-icone.ts. Usato da: ui/schermate/configurazione*.ts.
import { el } from '../dom.ts';
import { ICONA_LUCCHETTO } from './flusso-icone.ts';

// Il ritratto a destra: ritaglio dell'illustrazione, trasparente a sinistra (maschera sfumata del CSS)
export function creaRitratto(url: string | null): HTMLElement {
  const r = el('span', 'flusso-ritratto');
  r.setAttribute('aria-hidden', 'true');
  if (url) r.style.backgroundImage = `url("${encodeURI(url)}")`;
  else r.hidden = true;
  return r;
}

// Lucchetto aperto: nemesi fuori dai Box della partita, ammessa dalla casella delle esterne
export function creaLucchetto(etichetta: string): HTMLElement {
  const l = el('span', 'flusso-lucchetto');
  l.setAttribute('role', 'img');
  l.setAttribute('aria-label', etichetta);
  l.innerHTML = ICONA_LUCCHETTO;
  return l;
}

// Tag informativo: non si tocca e non cambia la battaglia o il dado
export function creaTagBattaglia(testo: string): HTMLElement {
  return el('span', 'flusso-tag-battaglia', testo);
}

export interface DatiBoxNemesi {
  nome: string;
  ritratto: string | null;
  esterna: boolean;
  tagBattaglia: string | null;      // il testo del tag, o null se non va mostrato
  selezionata: boolean;
  etichettaLucchetto: string;
}

// Il box dell'elenco: tutta la superficie è cliccabile; selezionato = bordo oro, stesse misure
export function creaBoxNemesi(d: DatiBoxNemesi, alClic: () => void): HTMLButtonElement {
  const box = el('button', 'flusso-box-nemesi');
  box.type = 'button';
  box.dataset.selezionata = String(d.selezionata);
  box.setAttribute('aria-pressed', String(d.selezionata));
  const testi = el('span', 'flusso-box-nemesi-testi');
  const riga = el('span', 'flusso-box-nemesi-riga');
  riga.appendChild(el('span', 'flusso-box-nemesi-nome', d.nome));
  if (d.esterna) riga.appendChild(creaLucchetto(d.etichettaLucchetto));
  testi.appendChild(riga);
  if (d.tagBattaglia) testi.appendChild(creaTagBattaglia(d.tagBattaglia));
  box.append(testi, creaRitratto(d.ritratto));
  box.addEventListener('click', alClic);
  return box;
}
