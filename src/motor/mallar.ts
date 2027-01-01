// Convierte cubos en caras. Solo salen las visibles, y las iguales se unen en rectángulos.
// Sin pantalla ni Three.js: corre en el obrero y en las pruebas.
import { Estado, type Aspecto, type Bloque } from '../comun/puerta.ts';
import { ZONA } from './zona.ts';

export { ZONA };
/** Con un margen de un cubo por cada lado. */
export const CON_MARGEN = ZONA + 2;
const A = CON_MARGEN, CAPA = A * A;

/**
 * Lo que se dibuja, ordenado por hacia dónde mira cada cara: así, de lo lejano se salta lo que da la espalda.
 * datos: cuatro vértices por cara y cuatro números por vértice (8 bytes): x + z * 64, y desde el fondo del mundo,
 * capa + cara * 1024 + luz * 8192, y opacidad en los líquidos o luz de cada esquina en los sólidos (`rincones`).
 */
export interface Caras {
  datos: Uint16Array;
  /** Puesto de la primera cara de cada grupo, por GRUPOS, y al final el total. */
  cortes: Uint32Array;
  /** Esquinas de lo que ocupa, sin contar la tapa: x, y, z menores y mayores. */
  caja: Float32Array;
}
/** Orden de las caras: +x, -x, +y, -y, +z, -z. */
const ARRIBA = 2;
/** La tapa va aparte, para poder quitarla. */
const TAPA = 6;
/**
 * Grupos: la tapa, +x, +z, arriba y abajo, -x, -z y otra vez la tapa. Así lo que se ve desde lejos va siempre seguido
 * y con la tapa en una punta, y todo menos la tapa también va seguido: basta una orden de dibujo.
 */
const GRUPOS = [TAPA, 0, 4, 2, 3, 1, 5, TAPA];

/** Lo que hace falta de cada número de bloque para dibujarlo, en listas para ir rápido. */
export interface Tablas { tipo: Uint8Array; capas: Uint16Array; opacidad: Uint8Array; brilla: Uint8Array }
const SOLIDO = 1, LIQUIDO = 2;
/** Las que caben en un vértice: 10 bits. */
export const CAPAS_MAXIMAS = 1024;

export function crearTablas(bloques: readonly Bloque[], aspectoDe: (id: string) => Aspecto): Tablas {
  const tipo = new Uint8Array(bloques.length), capas = new Uint16Array(bloques.length * 6);
  const opacidad = new Uint8Array(bloques.length), brilla = new Uint8Array(bloques.length);
  bloques.forEach((b, n) => {
    if (b.estado !== Estado.solido && b.estado !== Estado.liquido) return;
    tipo[n] = b.estado === Estado.solido ? SOLIDO : LIQUIDO;
    const a = aspectoDe(b.aspecto);
    for (const c of [a.arriba, a.lados, a.abajo]) {
      if (!Number.isInteger(c) || c < 0 || c >= CAPAS_MAXIMAS) throw new Error(`Aspecto ${b.aspecto}: la capa ${c} no vale`);
    }
    capas.set([a.lados, a.lados, a.arriba, a.abajo, a.lados, a.lados], n * 6);
    opacidad[n] = Math.round(a.opacidad * 255);
    brilla[n] = a.brillo > 0 ? 1 : 0;
  });
  return { tipo, capas, opacidad, brilla };
}

/** Caras de una columna de zonas. Crece sola y se reutiliza de una columna a otra. */
export class Malla {
  private readonly listas = Array.from({ length: 7 }, () => ({ datos: new Uint16Array(1 << 11), n: 0 }));
  private readonly caja = new Float32Array(6);
  constructor() { this.vaciar(); }
  vaciar(): void {
    for (const l of this.listas) l.n = 0;
    this.caja.fill(Infinity, 0, 3).fill(-Infinity, 3);
  }
  /** Rectángulo en el plano `eje` = q; va de (u0, w0) a (u1, w1) en los dos ejes siguientes. `suma`: altura que se añade a la y. */
  cara(cara: number, q: number, u0: number, w0: number, u1: number, w1: number, suma: number, aspecto: number, opacidad: number, lista = cara): void {
    const l = this.listas[lista];
    if (l.n + 16 > l.datos.length) {
      const d = new Uint16Array(l.datos.length * 2);
      d.set(l.datos);
      l.datos = d;
    }
    const d = l.datos, eje = cara >> 1, u = (eje + 1) % 3, w = (eje + 2) % 3, alReves = cara & 1;
    esquina[eje] = q;
    for (let e = 0; e < 4; e++) {
      const o = alReves ? 3 - e : e;
      esquina[u] = o === 1 || o === 2 ? u1 : u0;
      esquina[w] = o >= 2 ? w1 : w0;
      const y = esquina[1] + suma;
      d[l.n++] = esquina[0] | (esquina[2] << 6); d[l.n++] = y; d[l.n++] = aspecto; d[l.n++] = opacidad;
      if (lista === TAPA) continue;
      const c = this.caja;
      if (esquina[0] < c[0]) c[0] = esquina[0];
      if (y < c[1]) c[1] = y;
      if (esquina[2] < c[2]) c[2] = esquina[2];
      if (esquina[0] > c[3]) c[3] = esquina[0];
      if (y > c[4]) c[4] = y;
      if (esquina[2] > c[5]) c[5] = esquina[2];
    }
  }
  /**
   * Un bloque oscuro que ocupa lo que aún no se ha cargado bajo la columna, hasta esa altura: sin él, por una cueva
   * se vería el cielo.
   */
  tapar(hasta: number, capa: number): void {
    const poner = (cara: number, q: number, u1: number, w1: number) => this.cara(cara, q, 0, 0, u1, w1, 0, capa | (cara << 10), 255, TAPA);
    poner(ARRIBA, hasta, ZONA, ZONA);
    for (const cara of [0, 1]) poner(cara, cara ? 0 : ZONA, hasta, ZONA);
    for (const cara of [4, 5]) poner(cara, cara & 1 ? 0 : ZONA, ZONA, hasta);
  }
  copiar(): Caras | null {
    let n = 0;
    for (const g of GRUPOS) n += this.listas[g].n;
    if (!n) return null;
    const datos = new Uint16Array(n), cortes = new Uint32Array(GRUPOS.length + 1);
    let k = 0;
    GRUPOS.forEach((cual, g) => {
      const l = this.listas[cual];
      cortes[g] = k / 16;
      datos.set(l.datos.subarray(0, l.n), k);
      k += l.n;
    });
    cortes[GRUPOS.length] = n / 16;
    return { datos, cortes, caja: this.caja.slice() };
  }
}
const esquina = [0, 0, 0];

const mascara = new Int32Array(ZONA * ZONA);
/** Por fila de `mascara`, un bit por casilla con algo. Las demás casillas no se miran. */
const filas = new Int32Array(ZONA);
/** Puesto del bit encendido más bajo. */
const primero = (bits: number): number => 31 - Math.clz32(bits & -bits);

/** Une las casillas iguales en rectángulos y las gasta. */
function unir(usar: (a: number, b: number, ancho: number, alto: number, clave: number) => void): void {
  for (let b = 0; b < ZONA; b++) while (filas[b]) {
    const a = primero(filas[b]), m = a + b * ZONA, clave = mascara[m];
    let ancho = 1, alto = 1;
    // La sombra de las esquinas va de una punta a otra del rectángulo: solo se alarga por donde no cambia.
    const s = clave >> 24 ? 255 : clave >> 16, aLoAncho = ((s ^ (s >> 2)) & 3) === 0 && ((s >> 4) & 3) === ((s >> 6) & 3);
    const aLoAlto = (s & 3) === ((s >> 6) & 3) && ((s >> 2) & 3) === ((s >> 4) & 3);
    if (aLoAncho) while (a + ancho < ZONA && (filas[b] >>> (a + ancho)) & 1 && mascara[m + ancho] === clave) ancho++;
    const tramo = ancho === ZONA ? -1 : ((1 << ancho) - 1) << a;
    if (aLoAlto) crecer: for (; b + alto < ZONA && (filas[b + alto] & tramo) === tramo; alto++) {
      for (let t = 0; t < ancho; t++) if (mascara[m + t + alto * ZONA] !== clave) break crecer;
    }
    for (let f = 0; f < alto; f++) filas[b + f] &= ~tramo;
    usar(a, b, ancho, alto, clave);
  }
}

/** Luz de lo que alumbra por sí mismo, como la lava. */
const BRILLA = 4;
/** Luz provisional, de 0 (muy hondo) a 3 (al aire). La de verdad llega con el día y la noche. */
const luzA = (hondo: number): number => (hondo <= 0 ? 3 : hondo < 6 ? 2 : hondo < 16 ? 1 : 0);

/** Qué cubos son sólidos y cuáles líquidos, en filas de 32 bits a lo largo de cada uno de los tres ejes. */
const solidos = new Int32Array(3 * A * ZONA), liquidos = new Int32Array(3 * A * ZONA);
function apuntarFilas(cubos: Uint16Array, tipo: Uint8Array): boolean {
  solidos.fill(0); liquidos.fill(0);
  let hay = false;
  for (let y = 0, p = 0; y < A; y++) for (let z = 0; z < A; z++) for (let x = 0; x < A; x++, p++) {
    const t = tipo[cubos[p]];
    if (!t) continue;
    hay = true;
    const f = t === SOLIDO ? solidos : liquidos, i = x - 1, j = y - 1, k = z - 1;
    const dx = i >>> 0 < ZONA, dy = j >>> 0 < ZONA, dz = k >>> 0 < ZONA;
    // Índice: eje, plano y fila; el bit va en el eje siguiente, como en Malla.cara.
    if (dy && dz) f[x * ZONA + k] |= 1 << j;
    if (dx && dz) f[(A + y) * ZONA + i] |= 1 << k;
    if (dx && dy) f[(2 * A + z) * ZONA + j] |= 1 << i;
  }
  return hay;
}

/**
 * Añade a `opaca` y `agua` las caras de una zona. cubos: dado de 34 de lado con la zona en el centro.
 * suelo: altura del suelo de esas 34 × 34 columnas. y0: altura del primer cubo de la zona.
 */
export function mallarZona(cubos: Uint16Array, suelo: Int16Array, y0: number, t: Tablas, opaca: Malla, agua: Malla): void {
  if (!apuntarFilas(cubos, t.tipo)) return;
  for (let cara = 0; cara < 6; cara++) {
    const eje = cara >> 1, signo = cara & 1 ? -1 : 1;
    const pe = PASOS[eje], pu = PASOS[(eje + 1) % 3], pw = PASOS[(eje + 2) % 3], vecino = pe * signo;
    for (let q = 0; q < ZONA; q++) {
      const base = (q + 1) * pe + pu + pw, yo = (eje * A + q + 1) * ZONA, otro = yo + signo * ZONA;
      let alguna = 0;
      for (let b = 0; b < ZONA; b++) {
        const macizo = solidos[otro + b], liquido = liquidos[yo + b] & ~(macizo | liquidos[otro + b]);
        let quedan = filas[b] = (solidos[yo + b] & ~macizo) | liquido;
        alguna |= quedan;
        for (; quedan; quedan &= quedan - 1) {
          const a = primero(quedan), p = base + b * pw + a * pu, n = cubos[p], v = p + vecino;
          const y = ((v / CAPA) | 0) - 1 + y0, luz = t.brilla[n] ? BRILLA : luzA(suelo[v % CAPA] - y);
          // Los 16 bits de abajo van tal cual al vértice.
          mascara[a + b * ZONA] = t.capas[n * 6 + cara] | (cara << 10) | (luz << 13) | (((liquido >>> a) & 1 ? t.opacidad[n] : cara !== ARRIBA || t.brilla[n] ? 255 : rincones(cubos, t.tipo, v, pu, pw)) << 16) | ((liquido >>> a) & 1) << 24;
        }
      }
      if (!alguna) continue;
      const plano = q + (signo > 0 ? 1 : 0);
      unir((a, b, ancho, alto, clave) => {
        (clave >> 24 ? agua : opaca).cara(cara, plano, a, b, a + ancho, b + alto, y0, clave & 0xffff, (clave >> 16) & 255);
      });
    }
  }
}
/**
 * Luz que llega a cada esquina de una cara, en dos bits cada una: 3 si está despejada, 1 si la toca un cubo y 0 si dos.
 * Con más casos o en más caras, los rectángulos se parten mucho más: así son un 15 % más de caras; con todo, un 75 %.
 */
function rincones(cubos: Uint16Array, tipo: Uint8Array, v: number, pu: number, pw: number): number {
  const u0 = tipo[cubos[v - pu]] & 1, u1 = tipo[cubos[v + pu]] & 1, w0 = tipo[cubos[v - pw]] & 1, w1 = tipo[cubos[v + pw]] & 1;
  return LUZ_RINCON[u0 + w0] | (LUZ_RINCON[u1 + w0] << 2) | (LUZ_RINCON[u1 + w1] << 4) | (LUZ_RINCON[u0 + w1] << 6);
}
const LUZ_RINCON = [3, 1, 0];
/** Lo que cambia el índice al avanzar un cubo en cada eje. */
const PASOS = [1, CAPA, A];

/** Relieve de 34 × 34 columnas separadas `paso` cubos. */
export interface Relieve { alturas: Int16Array; bloques: Uint16Array; agua: Int16Array }
export const nuevoRelieve = (n = CAPA): Relieve => ({
  alturas: new Int16Array(n), bloques: new Uint16Array(n), agua: new Int16Array(n),
});
