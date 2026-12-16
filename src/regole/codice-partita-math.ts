// regole/codice-partita-math.ts: matematica combinatoria su BigInt (Horner a base mista, Combinadics,
// Lehmer Code, CRC-16 e Base85 sicuro) per codifica e decodifica compatta dello stato di gioco.
// Riceve solo numeri, BigInt, array o stringhe; non modifica gli argomenti.
// Non dipende da niente.
// Usato da: regole/codice-partita.ts, test in tests/codice-partita.test.ts.

// Alfabeto Base85 sicuro per copia-incolla (esclude spazio, *, _, ~, `, ', ", \, <, > usati da Markdown/chat)
export const BASE85_ALFABETO =
  '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()+,-./:;=?@[]^{}|';

const BASE85_BASE = 85n;
const BASE85_MAP = new Map<string, bigint>(
  Array.from(BASE85_ALFABETO).map((ch, i) => [ch, BigInt(i)])
);

// --- Base85 ---

export function toBase85(valore: bigint): string {
  if (valore < 0n) throw new Error('Valore negativo non codificabile in Base85');
  if (valore === 0n) return BASE85_ALFABETO[0];
  const out: string[] = [];
  let v = valore;
  while (v > 0n) {
    out.push(BASE85_ALFABETO[Number(v % BASE85_BASE)]);
    v /= BASE85_BASE;
  }
  return out.reverse().join('');
}

export function fromBase85(testo: string): bigint {
  const pulito = testo.trim();
  if (pulito.length === 0) throw new Error('Codice vuoto');
  let v = 0n;
  for (let i = 0; i < pulito.length; i++) {
    const cifra = BASE85_MAP.get(pulito[i]);
    if (cifra === undefined) throw new Error('Carattere non valido nel codice: ' + pulito[i]);
    v = v * BASE85_BASE + cifra;
  }
  return v;
}

// --- CRC-16 (CCITT-FALSE su byte di BigInt) ---

export function crc16BigInt(valore: bigint): number {
  let crc = 0xffff;
  let v = valore;
  while (v > 0n) {
    const byte = Number(v & 0xffn);
    v >>= 8n;
    crc ^= byte << 8;
    for (let b = 0; b < 8; b++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

// --- Horner a base mista (lettura FIFO in decodifica tramite impacchettamento inverso) ---

export interface CampoHorner {
  readonly val: bigint;
  readonly base: bigint;
}

export class ScrittoreHorner {
  private readonly campi: CampoHorner[] = [];

  push(valore: number | bigint, base: number | bigint): void {
    const v = typeof valore === 'bigint' ? valore : BigInt(valore);
    const b = typeof base === 'bigint' ? base : BigInt(base);
    if (b <= 0n) throw new Error('Base non valida: ' + b.toString());
    if (v < 0n || v >= b) throw new Error(`Valore ${v.toString()} fuori range [0, ${b.toString()})`);
    this.campi.push({ val: v, base: b });
  }

  pushBool(flag: boolean): void {
    this.push(flag ? 1 : 0, 2);
  }

  // Varint compatto a base mista: 1 bit di continuazione + blocco da k bit (senza limiti fissi)
  pushVarUint(valore: number, bitBlocco = 4): void {
    if (!Number.isInteger(valore) || valore < 0) throw new Error('Intero non negativo atteso: ' + valore);
    const modulo = 1 << bitBlocco;
    let v = valore;
    while (true) {
      const chunk = v & (modulo - 1);
      v = Math.floor(v / modulo);
      if (v > 0) {
        this.push(1, 2);
        this.push(chunk, modulo);
      } else {
        this.push(0, 2);
        this.push(chunk, modulo);
        break;
      }
    }
  }

  pushVarInt(valore: number, bitBlocco = 4): void {
    // ZigZag: 0 -> 0, -1 -> 1, 1 -> 2, -2 -> 3, ...
    const zz = valore >= 0 ? valore * 2 : -valore * 2 - 1;
    this.pushVarUint(zz, bitBlocco);
  }

  impacchetta(): bigint {
    let x = 0n;
    for (let i = this.campi.length - 1; i >= 0; i--) {
      x = x * this.campi[i].base + this.campi[i].val;
    }
    return x;
  }
}

export class LettoreHorner {
  private x: bigint;

  constructor(valore: bigint) {
    this.x = valore;
  }

  pop(base: number | bigint): number {
    return Number(this.popBig(base));
  }

  popBig(base: number | bigint): bigint {
    const b = typeof base === 'bigint' ? base : BigInt(base);
    if (b <= 0n) throw new Error('Base non valida: ' + b.toString());
    const val = this.x % b;
    this.x = this.x / b;
    return val;
  }

  popBool(): boolean {
    return this.pop(2) === 1;
  }

  popVarUint(bitBlocco = 4): number {
    const modulo = 1 << bitBlocco;
    let risultato = 0;
    let fattore = 1;
    for (let iter = 0; iter < 16; iter++) {
      const haAltro = this.popBool();
      const chunk = this.pop(modulo);
      risultato += chunk * fattore;
      if (!haAltro) return risultato;
      fattore *= modulo;
    }
    throw new Error('VarUint troppo lungo');
  }

  popVarInt(bitBlocco = 4): number {
    const zz = this.popVarUint(bitBlocco);
    return zz % 2 === 0 ? zz / 2 : -(zz + 1) / 2;
  }

  get residuo(): bigint {
    return this.x;
  }
}

// --- Binomiali, Combinadics e Lehmer Code ---

export function binomiale(n: number, k: number): bigint {
  if (k < 0 || k > n) return 0n;
  if (k === 0 || k === n) return 1n;
  const kk = Math.min(k, n - k);
  let res = 1n;
  for (let i = 1; i <= kk; i++) {
    res = (res * BigInt(n - kk + i)) / BigInt(i);
  }
  return res;
}

export function fattoriale(n: number): bigint {
  let res = 1n;
  for (let i = 2; i <= n; i++) res *= BigInt(i);
  return res;
}

// Codifica un sottoinsieme di k indici distinti in [0, n) -> [0, C(n, k))
export function combinadicsEncode(indici: readonly number[]): bigint {
  const ordinati = [...indici].sort((a, b) => a - b);
  let somma = 0n;
  for (let i = 0; i < ordinati.length; i++) {
    if (i > 0 && ordinati[i] === ordinati[i - 1]) {
      throw new Error('Indici duplicati in combinadicsEncode');
    }
    somma += binomiale(ordinati[i], i + 1);
  }
  return somma;
}

export function combinadicsDecode(valore: bigint, k: number, n: number): number[] {
  const out = new Array<number>(k);
  let y = valore;
  let maxX = n - 1;
  for (let i = k; i >= 1; i--) {
    let x = maxX;
    while (x >= i - 1 && binomiale(x, i) > y) x--;
    out[i - 1] = x;
    y -= binomiale(x, i);
    maxX = x - 1;
  }
  if (y !== 0n) throw new Error('Valore Combinadics fuori range');
  return out;
}

// Codifica una permutazione di 0..n-1 -> [0, n!)
export function lehmerEncode(perm: readonly number[]): bigint {
  const n = perm.length;
  const disponibili: number[] = [];
  for (let i = 0; i < n; i++) disponibili.push(i);
  let codice = 0n;
  for (let i = 0; i < n; i++) {
    const pos = disponibili.indexOf(perm[i]);
    if (pos < 0) throw new Error('Permutazione non valida in lehmerEncode');
    codice = codice * BigInt(n - i) + BigInt(pos);
    disponibili.splice(pos, 1);
  }
  return codice;
}

export function lehmerDecode(valore: bigint, n: number): number[] {
  let v = valore;
  const cifre = new Array<number>(n);
  for (let i = n - 1; i >= 0; i--) {
    const base = BigInt(n - i);
    cifre[i] = Number(v % base);
    v /= base;
  }
  if (v !== 0n) throw new Error('Valore Lehmer fuori range');
  const disponibili: number[] = [];
  for (let i = 0; i < n; i++) disponibili.push(i);
  const perm = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    perm[i] = disponibili.splice(cifre[i], 1)[0];
  }
  return perm;
}
