// Convierte cubos en caras. Solo salen las visibles, y las iguales se unen en rectángulos.
// Sin pantalla ni Three.js: corre en el obrero y en las pruebas.
import { Estado, type Aspecto, type Bloque } from '../comun/puerta.ts';

/** Cubos de lado de una zona. */
export const ZONA = 32;
/** Con un margen de un cubo por cada lado. */
export const CON_MARGEN = ZONA + 2;
const A = CON_MARGEN, CAPA = A * A;

/** Vértices, de cuatro en cuatro por cara. posiciones: x, y, z, 0 en cubos. datos: capa, cara, luz, opacidad. */
export interface Caras { posiciones: Int16Array; datos: Uint8Array }
/** Orden de las caras: +x, -x, +y, -y, +z, -z. */
const ARRIBA = 2;

/** Lo que hace falta de cada número de bloque para dibujarlo, en listas para ir rápido. */
export interface Tablas { tipo: Uint8Array; capas: Uint8Array; opacidad: Uint8Array; brilla: Uint8Array }
const SOLIDO = 1, LIQUIDO = 2;

export function crearTablas(bloques: readonly Bloque[], aspectoDe: (id: string) => Aspecto): Tablas {
  const tipo = new Uint8Array(bloques.length), capas = new Uint8Array(bloques.length * 6);
  const opacidad = new Uint8Array(bloques.length), brilla = new Uint8Array(bloques.length);
  bloques.forEach((b, n) => {
    if (b.estado !== Estado.solido && b.estado !== Estado.liquido) return;
    tipo[n] = b.estado === Estado.solido ? SOLIDO : LIQUIDO;
    const a = aspectoDe(b.aspecto);
    for (const c of [a.arriba, a.lados, a.abajo]) {
      if (!Number.isInteger(c) || c < 0 || c > 255) throw new Error(`Aspecto ${b.aspecto}: la capa ${c} no vale`);
    }
    capas.set([a.lados, a.lados, a.arriba, a.abajo, a.lados, a.lados], n * 6);
    opacidad[n] = Math.round(a.opacidad * 255);
    brilla[n] = a.brillo > 0 ? 1 : 0;
  });
  return { tipo, capas, opacidad, brilla };
}

/** Lista de caras que crece sola y se reutiliza entre zonas. */
class Lista {
  private pos = new Int16Array(1 << 14);
  private dat = new Uint8Array(1 << 14);
  private n = 0;
  vaciar(): void { this.n = 0; }
  /** Rectángulo en el plano `eje` = q; va de (u0, w0) a (u1, w1) en los dos ejes siguientes. */
  cara(cara: number, q: number, u0: number, w0: number, u1: number, w1: number, capa: number, luz: number, opacidad: number): void {
    if (this.n + 16 > this.pos.length) {
      const p = new Int16Array(this.pos.length * 2), d = new Uint8Array(this.dat.length * 2);
      p.set(this.pos); d.set(this.dat);
      this.pos = p; this.dat = d;
    }
    const eje = cara >> 1, u = (eje + 1) % 3, w = (eje + 2) % 3, alReves = cara & 1;
    for (let e = 0; e < 4; e++) {
      const o = alReves ? 3 - e : e, n = this.n;
      this.pos[n + eje] = q;
      this.pos[n + u] = o === 1 || o === 2 ? u1 : u0;
      this.pos[n + w] = o >= 2 ? w1 : w0;
      this.pos[n + 3] = 0;
      this.dat[n] = capa; this.dat[n + 1] = cara; this.dat[n + 2] = luz; this.dat[n + 3] = opacidad;
      this.n += 4;
    }
  }
  copiar(): Caras | null {
    return this.n ? { posiciones: this.pos.slice(0, this.n), datos: this.dat.slice(0, this.n) } : null;
  }
}
const opaca = new Lista(), agua = new Lista();
const mascara = new Int32Array(ZONA * ZONA);

/** Une las casillas iguales de `mascara` (0 = nada) en rectángulos y la deja vacía. */
function unir(usar: (a: number, b: number, ancho: number, alto: number, clave: number) => void): void {
  for (let b = 0, m = 0; b < ZONA; b++) {
    for (let a = 0; a < ZONA;) {
      const clave = mascara[m];
      if (!clave) { a++; m++; continue; }
      let ancho = 1, alto = 1;
      while (a + ancho < ZONA && mascara[m + ancho] === clave) ancho++;
      crecer: for (; b + alto < ZONA; alto++) {
        for (let t = 0; t < ancho; t++) if (mascara[m + t + alto * ZONA] !== clave) break crecer;
      }
      for (let f = 0; f < alto; f++) mascara.fill(0, m + f * ZONA, m + f * ZONA + ancho);
      usar(a, b, ancho, alto, clave);
      a += ancho; m += ancho;
    }
  }
}

/** Luz de lo que alumbra por sí mismo, como la lava. */
const BRILLA = 4;
/** Luz provisional, de 0 (muy hondo) a 3 (al aire). La de verdad llega con el día y la noche. */
const luzA = (hondo: number): number => (hondo <= 0 ? 3 : hondo < 6 ? 2 : hondo < 16 ? 1 : 0);

/**
 * cubos: dado de 34 de lado con la zona en el centro. suelo: altura del suelo de esas 34 × 34 columnas.
 * y0: altura del primer cubo de la zona.
 */
export function mallarZona(cubos: Uint16Array, suelo: Int16Array, y0: number, t: Tablas): { opaca: Caras | null; agua: Caras | null } {
  opaca.vaciar(); agua.vaciar();
  const paso = [1, CAPA, A];
  for (let cara = 0; cara < 6; cara++) {
    const eje = cara >> 1, signo = cara & 1 ? -1 : 1;
    const pe = paso[eje], pu = paso[(eje + 1) % 3], pw = paso[(eje + 2) % 3], vecino = pe * signo;
    for (let q = 0; q < ZONA; q++) {
      const base = (q + 1) * pe + pu + pw;
      let alguna = false;
      for (let b = 0, m = 0; b < ZONA; b++) {
        for (let a = 0, p = base + b * pw; a < ZONA; a++, p += pu, m++) {
          const yo = cubos[p], tipo = t.tipo[yo];
          if (!tipo) continue;
          const otro = t.tipo[cubos[p + vecino]];
          if (tipo === LIQUIDO ? otro !== 0 : otro === SOLIDO) continue;
          const v = p + vecino, y = ((v / CAPA) | 0) - 1 + y0, hondo = suelo[v % CAPA] - y;
          // capa + 1 para que nunca sea 0; el líquido, en negativo.
          const luz = t.brilla[yo] ? BRILLA : luzA(hondo);
          const clave = (t.capas[yo * 6 + cara] + 1) | (luz << 9) | (t.opacidad[yo] << 12);
          mascara[m] = tipo === LIQUIDO ? -clave : clave;
          alguna = true;
        }
      }
      if (!alguna) continue;
      const plano = q + (signo > 0 ? 1 : 0);
      unir((a, b, ancho, alto, con) => {
        const clave = Math.abs(con);
        (con < 0 ? agua : opaca).cara(cara, plano, a, b, a + ancho, b + alto, (clave & 511) - 1, (clave >> 9) & 7, clave >> 12);
      });
    }
  }
  return { opaca: opaca.copiar(), agua: agua.copiar() };
}

/** Relieve de 34 × 34 columnas separadas `paso` cubos. */
export interface Relieve { alturas: Int16Array; bloques: Uint16Array; agua: Int16Array }
export const nuevoRelieve = (n = CAPA): Relieve => ({
  alturas: new Int16Array(n), bloques: new Uint16Array(n), agua: new Int16Array(n),
});

/** Une las caras de varias zonas de una columna en una sola malla, con la altura contada desde el fondo del mundo. */
export function juntar(partes: { caras: Caras | null; y0: number }[]): Caras | null {
  const hay = partes.filter((p) => p.caras), n = hay.reduce((s, p) => s + p.caras!.posiciones.length, 0);
  if (!n) return null;
  const r: Caras = { posiciones: new Int16Array(n), datos: new Uint8Array(n) };
  let k = 0;
  for (const { caras, y0 } of hay) {
    r.posiciones.set(caras!.posiciones, k);
    r.datos.set(caras!.datos, k);
    for (let i = k + 1; i < k + caras!.posiciones.length; i += 4) r.posiciones[i] += y0;
    k += caras!.posiciones.length;
  }
  return r;
}

/** Caras del bloque oscuro que ocupa lo que aún no se ha cargado bajo una columna: sin él, por una cueva se vería el cielo. */
export const CARAS_TAPA = 5;
export function tapa(hasta: number, capa: number): Caras {
  opaca.vaciar();
  opaca.cara(ARRIBA, hasta, 0, 0, ZONA, ZONA, capa, 0, 255);
  for (const cara of [0, 1]) opaca.cara(cara, cara ? 0 : ZONA, 0, 0, hasta, ZONA, capa, 0, 255);
  for (const cara of [4, 5]) opaca.cara(cara, cara & 1 ? 0 : ZONA, 0, 0, ZONA, hasta, capa, 0, 255);
  return opaca.copiar()!;
}
