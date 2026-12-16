// ui/componenti/qr-code.ts: generazione di QR Code SVG offline per condividere il codice della partita.
// Livello 3 (ui/componenti/). Non dipende da niente in src/ (usa la libreria qrcode).
// Usato da: test in tests/codice-partita.test.ts (e futura UI di condivisione).

import QRCode from 'qrcode';

export interface OpzioniQr {
  readonly errore?: 'L' | 'M' | 'Q' | 'H';
  readonly margine?: number;
}

// Genera la stringa SVG di un QR Code contenente esattamente il testo passato (senza aggiungere URL)
export function creaQrSvgStringa(testo: string, opz: OpzioniQr = {}): Promise<string> {
  if (!testo) return Promise.reject(new Error('Testo vuoto per QR Code'));
  return QRCode.toString(testo, {
    type: 'svg',
    errorCorrectionLevel: opz.errore ?? 'M',
    margin: opz.margine ?? 2
  });
}
