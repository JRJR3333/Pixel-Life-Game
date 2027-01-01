// Convierte las fichas de aspecto en capas y colores. Sin Three.js ni navegador: también corre en el obrero.
import type { Aspecto } from '../comun/puerta.ts';
import { ASPECTOS, DIBUJOS } from './fichas.ts';
import { pintar, PUNTOS } from './pintar.ts';

const nombres = Object.keys(DIBUJOS);
const BYTES = PUNTOS * PUNTOS * 4;
/** Cuántas capas hay. */
export const CAPAS = nombres.length;
const conFlores = nombres.filter((n) => DIBUJOS[n].flores);
/** Las hierbas con flores, seguidas en la lista de dibujos, que salen a corros en vez de la lisa. */
export const FLORES = { capa: nombres.indexOf('hierba'), desde: nombres.indexOf(conFlores[0]), cuantas: conFlores.length };

/**
 * Todas las capas seguidas: RGBA en sRGB, PUNTOS × PUNTOS × CAPAS, con la fila 0 abajo.
 * Cada capa cubre 4 × 4 cubos del mundo: arriba y abajo con (x, z); lados con (x o z, y).
 */
export function pintarCapas(): Uint8Array<ArrayBuffer> {
  const salida = new Uint8Array(BYTES * CAPAS);
  nombres.forEach((n, i) => pintar(n, DIBUJOS[n], salida, i * BYTES));
  return salida;
}

/** Los puntos de una capa, 0xRRGGBB, con la fila 0 abajo. */
export function coloresDe(capa: number): Uint32Array {
  const puntos = new Uint8Array(BYTES);
  pintar(nombres[capa], DIBUJOS[nombres[capa]], puntos, 0);
  return Uint32Array.from({ length: PUNTOS * PUNTOS }, (_, i) => (puntos[i * 4] << 16) | (puntos[i * 4 + 1] << 8) | puntos[i * 4 + 2]);
}

/** Color medio de un dibujo, 0xRRGGBB. */
function media(nombre: string): number {
  const suma = [0, 0, 0];
  for (const c of coloresDe(nombres.indexOf(nombre))) [16, 8, 0].forEach((n, i) => { suma[i] += (c >> n) & 255; });
  const [r, g, b] = suma.map((v) => Math.round(v / (PUNTOS * PUNTOS)));
  return (r << 16) | (g << 8) | b;
}

const aspectos = new Map<string, Aspecto>();
for (const [id, f] of Object.entries(ASPECTOS)) {
  const capa = (cara: 'arriba' | 'lados' | 'abajo') => {
    const n = nombres.indexOf(f[cara]);
    if (n < 0) throw new Error(`Aspecto ${id}, ${cara}: no existe el dibujo "${f[cara]}"`);
    return n;
  };
  const parte = (clave: 'opacidad' | 'brillo', defecto: number) => {
    const v = f[clave] ?? defecto;
    if (!(v >= 0 && v <= 1)) throw new Error(`Aspecto ${id}, ${clave}: ${v} se sale de 0 a 1`);
    return v;
  };
  aspectos.set(id, {
    arriba: capa('arriba'), lados: capa('lados'), abajo: capa('abajo'),
    opacidad: parte('opacidad', 1), brillo: parte('brillo', 0),
    colorMapa: f.colorMapa ?? media(f.arriba),
  });
}

/** Aspecto de un bloque por el nombre de su ficha. Falla si no existe. */
export function aspectoDe(id: string): Aspecto {
  const a = aspectos.get(id);
  if (!a) throw new Error(`No existe el aspecto "${id}"`);
  return a;
}

const avisados = new Set<string>();
/** Como `aspectoDe`, pero lo desconocido sale gris y avisa una vez: para lo que ya está en una partida y no debe pararla. */
export function aspectoOGris(id: string): Aspecto {
  const a = aspectos.get(id);
  if (a) return a;
  if (!avisados.has(id)) {
    avisados.add(id);
    console.warn(`Arte no conoce «${id}»: se dibuja en gris`);
  }
  return aspectoDe('ceniza');
}
