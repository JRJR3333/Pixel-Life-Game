// Convierte cubos en caras. Solo salen las visibles, y las iguales se unen en rectángulos.
// Sin pantalla ni Three.js: corre en el obrero y en las pruebas.
import { Estado, type Aspecto, type Bloque } from '../comun/puerta.ts';

/** Cubos de lado de una zona y celdas de lado de una tesela lejana. */
export const ZONA = 32;
/** Con un margen de una celda por cada lado. */
export const CON_MARGEN = ZONA + 2;
const A = CON_MARGEN, CAPA = A * A;
/** Cubos de pared que se pintan en el borde de cada zona, para tapar rendijas con lo lejano. */
const FALDA = 4;

/** Vértices, de cuatro en cuatro por cara. posiciones: x, y, z, 0 en cubos. datos: capa, cara, luz, opacidad. */
export interface Caras { posiciones: Int16Array; datos: Uint8Array }
/** Orden de las caras: +x, -x, +y, -y, +z, -z. */
const ARRIBA = 2, ABAJO = 3;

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
      const alBorde = eje !== 1 && q === (signo > 0 ? ZONA - 1 : 0);
      const base = (q + 1) * pe + pu + pw;
      let alguna = false;
      for (let b = 0, m = 0; b < ZONA; b++) {
        for (let a = 0, p = base + b * pw; a < ZONA; a++, p += pu, m++) {
          const yo = cubos[p], tipo = t.tipo[yo];
          if (!tipo) continue;
          const otro = t.tipo[cubos[p + vecino]];
          if (tipo === LIQUIDO ? otro !== 0 : otro === SOLIDO && !alBorde) continue;
          const v = p + vecino, y = ((v / CAPA) | 0) - 1 + y0, hondo = suelo[v % CAPA] - y;
          if (otro === SOLIDO && (hondo <= 0 || hondo > FALDA)) continue;
          // capa + 1 para que nunca sea 0; el líquido, en negativo.
          const luz = t.brilla[yo] ? BRILLA : otro === SOLIDO ? 3 : luzA(hondo);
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
/** Cuántas muestras por lado se miran en cada celda para que ningún árbol caiga entre dos: una cada 4 cubos. */
export const muestrasDeCopas = (paso: number): number => (paso < 8 ? 1 : paso / 4);

/**
 * Resume en `copas` lo visto con `f` muestras por lado de celda (`llano` sin árboles, `lleno` con ellos).
 * Una celda lleva copa si los árboles ocupan un cuarto de ella o si contiene la punta de alguno, a la altura de la más alta.
 */
export function resumirCopas(llano: Relieve, lleno: Relieve, f: number, paso: number, suelo: Relieve, copas: Relieve): void {
  const l = A * f, radio = Math.max(1, Math.round((6 * f) / paso));
  const copaEn = (p: number) => (lleno.alturas[p] > llano.alturas[p] + 1 ? lleno.alturas[p] : 0);
  const esPunta = (x: number, z: number, h: number) => {
    for (let b = Math.max(0, z - radio); b <= Math.min(l - 1, z + radio); b++) {
      for (let a = Math.max(0, x - radio); a <= Math.min(l - 1, x + radio); a++) if (copaEn(a + b * l) > h) return false;
    }
    return true;
  };
  for (let k = 0, c = 0; k < A; k++) for (let i = 0; i < A; i++, c++) {
    let cuantas = 0, max = 0, bloque = 0, punta = false;
    for (let b = k * f; b < (k + 1) * f; b++) for (let a = i * f; a < (i + 1) * f; a++) {
      const h = copaEn(a + b * l);
      if (!h) continue;
      cuantas++;
      if (h > max) { max = h; bloque = lleno.bloques[a + b * l]; }
      punta ||= esPunta(a, b, h);
    }
    const hay = punta || cuantas * 4 >= f * f && cuantas > 0;
    copas.alturas[c] = hay ? Math.max(max, suelo.alturas[c] + 2) : suelo.alturas[c];
    copas.bloques[c] = hay ? bloque : suelo.bloques[c];
  }
}
const alto = new Int16Array(CAPA), copaAlta = new Int16Array(CAPA), copaBaja = new Int16Array(CAPA);

/** Lo lejano: una columna por celda, sin cuevas. Las copas de los árboles flotan sobre un tronco fino. */
export function mallarLejos(suelo: Relieve, copas: Relieve, paso: number, t: Tablas): { opaca: Caras | null; agua: Caras | null } {
  opaca.vaciar(); agua.vaciar();
  const q = Math.max(1, paso >> 1), falda = 2 * paso + 2, s = paso;
  const redondo = (v: number) => Math.round(v / q) * q;
  for (let c = 0; c < CAPA; c++) alto[c] = redondo(suelo.alturas[c]);

  // Copas: de dónde a dónde llegan. La punta más alta de alrededor dice a qué árbol pertenece cada celda.
  const radio = Math.max(1, Math.round(6 / s)), macizas = s >= 8;
  let hayCopas = false;
  copaAlta.fill(0);
  for (let c = 0; c < CAPA; c++) if (copas.alturas[c] > suelo.alturas[c] + 1) { copaAlta[c] = Math.max(alto[c] + q, redondo(copas.alturas[c])); hayCopas = true; }
  const punta = (i: number, k: number) => {
    let max = 0, donde = 0;
    for (let b = Math.max(0, k - radio); b <= Math.min(A - 1, k + radio); b++) {
      for (let a = Math.max(0, i - radio); a <= Math.min(A - 1, i + radio); a++) {
        const h = copaAlta[a + b * A];
        if (h > max) { max = h; donde = a + b * A; }
      }
    }
    return { max, donde };
  };

  const plano = (altura: Int16Array, bloque: Uint16Array, vale: (c: number) => boolean, cara: number, luz: number, lista: Lista) => {
    let alguna = false;
    for (let k = 0, m = 0; k < ZONA; k++) for (let i = 0; i < ZONA; i++, m++) {
      const c = i + 1 + (k + 1) * A;
      if (!vale(c)) continue;
      mascara[k + i * ZONA] = (altura[c] << 16) | bloque[c]; // en +y los ejes siguientes son z, x
      alguna = true;
    }
    if (alguna) unir((a, b, an, al, clave) => {
      const n = clave & 65535;
      lista.cara(cara, clave >> 16, a * s, b * s, (a + an) * s, (b + al) * s, t.capas[n * 6 + cara], luz, t.opacidad[n]);
    });
  };
  /** Paredes hacia las cuatro vecinas, unidas a lo largo. */
  const paredes = (bloque: Uint16Array, tramo: (c: number, v: number, alBorde: boolean) => number, deLado: boolean) => {
    for (const cara of [0, 1, 4, 5]) {
      const enX = cara < 2, signo = cara & 1 ? -1 : 1, vecino = enX ? signo : signo * A;
      for (let f = 0; f < ZONA; f++) {
        const alBorde = f === (signo > 0 ? ZONA - 1 : 0), corte = (f + (signo > 0 ? 1 : 0)) * s;
        let desde = 0, antes = -1, n = 0;
        for (let l = 0; l <= ZONA; l++) {
          const c = enX ? f + 1 + (l + 1) * A : l + 1 + (f + 1) * A;
          const ahora = l < ZONA ? tramo(c, c + vecino, alBorde) : -1;
          if (ahora === antes && (ahora < 0 || bloque[c] === n)) continue;
          if (antes >= 0) {
            const y1 = antes >> 12, y0 = antes & 4095, capa = t.capas[n * 6 + (deLado ? cara : ARRIBA)];
            if (enX) opaca.cara(cara, corte, y0, desde * s, y1, l * s, capa, 3, 255);
            else opaca.cara(cara, corte, desde * s, y0, l * s, y1, capa, 3, 255);
          }
          antes = ahora; desde = l; n = bloque[c];
        }
      }
    }
  };
  const tramoDe = (y0: number, y1: number) => (y1 > y0 ? (y1 << 12) | Math.max(0, y0) : -1);

  plano(alto, suelo.bloques, () => true, ARRIBA, 3, opaca);
  paredes(suelo.bloques, (c, v, alBorde) =>
    tramoDe(Math.min(alto[c], alto[v]) - (alBorde ? falda : 0), alto[c]), s <= 2);
  if (hayCopas) {
    for (let k = 0, c = 0; k < A; k++) for (let i = 0; i < A; i++, c++) {
      if (!copaAlta[c]) { copaBaja[c] = 0; continue; }
      const p = punta(i, k);
      copaBaja[c] = macizas || p.donde === c ? alto[c] - falda
        : Math.min(copaAlta[c] - q, redondo(alto[c] + 0.4 * (p.max - alto[c])));
    }
    plano(copaAlta, copas.bloques, (c) => copaAlta[c] > 0, ARRIBA, 3, opaca);
    paredes(copas.bloques, (c, v) => (copaAlta[c]
      ? tramoDe(copaAlta[v] ? Math.max(copaAlta[v], copaBaja[c]) : copaBaja[c], copaAlta[c]) : -1), s <= 2);
    // El tronco y el hueco bajo la copa.
    if (!macizas) {
      paredes(copas.bloques, (c, v) => (copaAlta[c] && copaAlta[v] && copaBaja[c] < copaBaja[v]
        ? tramoDe(copaBaja[c], Math.min(copaBaja[v], copaAlta[c])) : -1), false);
      plano(copaBaja, copas.bloques, (c) => copaAlta[c] > 0 && copaBaja[c] > alto[c], ABAJO, 2, opaca);
    }
  }
  // Agua: un plano por altura, sobre el bloque líquido que da la ficha.
  if (suelo.agua.some((v) => v > 0)) {
    const liquido = t.tipo.indexOf(LIQUIDO);
    let alguna = false;
    for (let k = 0; k < ZONA; k++) for (let i = 0; i < ZONA; i++) {
      const c = i + 1 + (k + 1) * A;
      if (suelo.agua[c] > alto[c]) { mascara[k + i * ZONA] = suelo.agua[c]; alguna = true; }
    }
    if (alguna) unir((a, b, an, al, y) => agua.cara(ARRIBA, y, a * s, b * s, (a + an) * s, (b + al) * s,
      t.capas[liquido * 6 + ARRIBA], 3, t.opacidad[liquido]));
  }
  return { opaca: opaca.copiar(), agua: agua.copiar() };
}
