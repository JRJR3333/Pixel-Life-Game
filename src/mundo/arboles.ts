// Árboles: dónde sale cada uno y qué cubos ocupa. Tronco de 2 × 2 algo torcido y copa de varias masas.
import { ARBOLES } from './ajustes.ts';
import { AIRE, numeroDeBloque } from './fichas.ts';
import { azar } from './ruido.ts';

const TRONCO = numeroDeBloque('tronco'), TRONCO_PINO = numeroDeBloque('tronco_pino');
const HOJAS = numeroDeBloque('hojas'), HOJAS_CLARAS = numeroDeBloque('hojas_claras'), HOJAS_PINO = numeroDeBloque('hojas_pino');

/** Lo más que se aleja un cubo de su tronco a lo ancho. No puede pasar de la celda. */
export const VUELO = 15;

interface Masa { x: number; y: number; z: number; ancho: number; alto: number }

export interface Arbol {
  /** Esquina del tronco, y primer cubo del tronco, en cubos. */
  x: number; y: number; z: number;
  /** Primer cubo libre por encima de la copa. */
  cima: number;
  /** Medio ancho de la copa. */
  radio: number;
  pino: boolean;
  alto: number;
  tuerceX: number; tuerceZ: number;
  hojas: number;
  masas: Masa[];
  azar: number;
}

/** `r` es un entero al azar de 32 bits; de él sale toda la forma. */
export function crearArbol(x: number, y: number, z: number, pino: boolean, r: number): Arbol {
  const dado = (n: number) => azar(r, n, 77) / 4294967296;
  const alto = Math.round(ARBOLES.altoMinimo + dado(1) * (ARBOLES.altoMaximo - ARBOLES.altoMinimo));
  const a: Arbol = {
    x, y, z, alto, pino, azar: r, masas: [], cima: 0, radio: 0,
    tuerceX: pino ? 0 : (dado(2) - 0.5) * 7, tuerceZ: pino ? 0 : (dado(3) - 0.5) * 7,
    hojas: pino ? HOJAS_PINO : dado(4) < 0.3 ? HOJAS_CLARAS : HOJAS,
  };
  if (pino) {
    a.radio = Math.ceil(alto * 0.22) + 1;
    a.cima = y + alto + 3;
    return a;
  }
  // Una masa en la punta y otras dos o tres más bajas, cada una hacia un lado.
  const grande = 5 + alto * 0.08;
  a.masas.push({ x: a.tuerceX, y: alto - 1, z: a.tuerceZ, ancho: grande, alto: grande * 0.62 });
  const lados = 2 + (dado(5) < 0.5 ? 1 : 0), giro = Math.floor(dado(6) * 8);
  const DX = [1, 0.7, 0, -0.7, -1, -0.7, 0, 0.7], DZ = [0, 0.7, 1, 0.7, 0, -0.7, -1, -0.7];
  for (let i = 0; i < lados; i++) {
    const g = (giro + Math.round((i * 8) / lados)) & 7, lejos = 4 + dado(10 + i) * 2, h = alto * (0.6 + dado(20 + i) * 0.22);
    const t = h / alto, ancho = 3.6 + dado(30 + i) * 1.8;
    a.masas.push({ x: a.tuerceX * t * t + DX[g] * lejos, y: h, z: a.tuerceZ * t * t + DZ[g] * lejos, ancho, alto: ancho * 0.6 });
  }
  let radio = 0, cima = alto;
  for (const m of a.masas) {
    radio = Math.max(radio, Math.abs(m.x) + m.ancho, Math.abs(m.z) + m.ancho);
    cima = Math.max(cima, m.y + m.alto);
  }
  a.radio = Math.min(VUELO, Math.ceil(radio) + 1);
  a.cima = y + Math.ceil(cima) + 1;
  return a;
}

/** Bloque del árbol en un cubo contado desde la esquina del tronco, o AIRE. */
export function bloqueDeArbol(a: Arbol, x: number, y: number, z: number): number {
  if (y < 0 || Math.abs(x) > a.radio || Math.abs(z) > a.radio) return AIRE;
  const t = Math.min(1, y / a.alto);
  if (y < a.alto) {
    const tx = Math.round(a.tuerceX * t * t), tz = Math.round(a.tuerceZ * t * t);
    if (x >= tx && x < tx + 2 && z >= tz && z < tz + 2) return a.pino ? TRONCO_PINO : TRONCO;
  }
  // El borde es desigual, de dos en dos cubos: menos caras. Solo hace falta calcularlo donde puede haber hojas.
  const mella = () => (azar((x + 64) >> 1, y >> 1, a.azar + ((z + 64) >> 1)) & 255) / 255;
  const px = x - 0.5, pz = z - 0.5;
  if (a.pino) {
    // Pisos de ramas que se estrechan hacia la punta.
    const desde = a.alto * 0.22, u = (y - desde) / (a.alto + 2 - desde);
    if (u < 0 || u > 1) return AIRE;
    const lejos = px * px + pz * pz, ancho = (1 - u) * (a.radio - 1) * (1.05 - ((y % 6) / 6) * 0.45) + 0.7;
    if (lejos >= ancho * ancho) return AIRE;
    const r = ancho - mella() * 0.8;
    return lejos < r * r ? a.hojas : AIRE;
  }
  let menos = Infinity;
  for (const m of a.masas) {
    const dx = (px - m.x) / m.ancho, dy = (y - m.y) / m.alto, dz = (pz - m.z) / m.ancho;
    menos = Math.min(menos, dx * dx + dy * dy + dz * dz);
  }
  return menos < 1 && menos < 1 - mella() * 0.3 ? a.hojas : AIRE;
}
