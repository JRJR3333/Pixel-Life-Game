// Puerta del área 6: es lo único que las demás áreas usan de esta carpeta.
// No depende de Three.js ni del navegador: sirve también en un worker y en las pruebas.
import type { Arte, Aspecto } from '../comun/puerta.ts';
import { ASPECTOS, DIBUJOS } from './fichas.ts';
import { pintar, PUNTOS } from './pintar.ts';

const nombres = Object.keys(DIBUJOS);
const BYTES = PUNTOS * PUNTOS * 4;
/** Cuántas capas hay. */
export const CAPAS = nombres.length;

/**
 * Todas las capas seguidas: RGBA en sRGB, PUNTOS × PUNTOS × CAPAS, con la fila 0 abajo.
 * Cada capa cubre 4 × 4 cubos del mundo: arriba y abajo con (x, z); lados con (x o z, y).
 */
export function pintarCapas(): Uint8Array<ArrayBuffer> {
  const salida = new Uint8Array(BYTES * CAPAS);
  nombres.forEach((n, i) => pintar(n, DIBUJOS[n], salida, i * BYTES));
  return salida;
}

/** Color medio de un dibujo, 0xRRGGBB. */
function media(nombre: string): number {
  const puntos = new Uint8Array(BYTES), suma = [0, 0, 0];
  pintar(nombre, DIBUJOS[nombre], puntos, 0);
  puntos.forEach((v, i) => { if (i % 4 < 3) suma[i % 4] += v; });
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

({ aspectoDe, CAPAS, pintarCapas }) satisfies Arte;
