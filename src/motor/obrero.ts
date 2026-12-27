// Hilo aparte: genera y malla, para que la imagen no se pare.
import { aspectoDe } from '../arte/puerta.ts';
import { MUNDO, type Generador } from '../comun/puerta.ts';
import { BLOQUES, crearGenerador } from '../mundo/puerta.ts';
import { CON_MARGEN, crearTablas, mallarLejos, mallarZona, muestrasDeCopas, nuevoRelieve, resumirCopas, ZONA, type Caras } from './mallar.ts';

/** nivel 0: columna de zonas con todo el detalle; si trae zy, solo esa zona. nivel n: tesela lejana con celdas de 2^n cubos. */
export interface Encargo { id: number; nivel: number; tx: number; tz: number; zy?: number }
/** datos: los cubos de la zona, o un solo número si son todos iguales. */
export interface ZonaHecha { zy: number; datos: Uint16Array | number; opaca: Caras | null; agua: Caras | null }
/** suelo: altura de la columna más baja de la zona. */
export interface Entrega { id: number; ms: number; zonas?: ZonaHecha[]; suelo?: number; opaca?: Caras | null; agua?: Caras | null }
export type AlObrero = { semilla: string } | Encargo;

const cubos = new Uint16Array(CON_MARGEN ** 3), suelo = nuevoRelieve(), copas = nuevoRelieve();
/** Para mirar los árboles lejanos con más detalle que el suelo. */
let llano = nuevoRelieve(0), lleno = nuevoRelieve(0);
const tablas = crearTablas(BLOQUES, aspectoDe);

function sacarDatos(): Uint16Array | number {
  const d = new Uint16Array(ZONA ** 3), A = CON_MARGEN;
  let igual = true;
  for (let y = 0, i = 0; y < ZONA; y++) for (let z = 0; z < ZONA; z++, i += ZONA) {
    const p = 1 + A * (z + 1 + A * (y + 1));
    d.set(cubos.subarray(p, p + ZONA), i);
  }
  for (let i = 1; i < d.length; i++) if (d[i] !== d[0]) { igual = false; break; }
  return igual ? d[0] : d;
}

function hacer(gen: Generador, e: Encargo): Entrega {
  const antes = performance.now(), paso = 1 << e.nivel, A = CON_MARGEN;
  const x0 = e.tx * ZONA * paso, z0 = e.tz * ZONA * paso;
  // En lo lejano se mira el centro de cada celda.
  const centro = paso >> 1;
  const mirar = (r: typeof suelo, conArboles: boolean) => gen.relieve(
    x0 - paso + centro, z0 - paso + centro, paso, A, conArboles, r.alturas, r.bloques, r.agua);
  mirar(suelo, false);
  if (e.nivel > 0) {
    const f = muestrasDeCopas(paso);
    if (f === 1) mirar(copas, true);
    else {
      const n = (A * f) ** 2;
      if (llano.alturas.length !== n) { llano = nuevoRelieve(n); lleno = nuevoRelieve(n); }
      const fino = paso / f, desde = (v: number) => v - paso + (fino >> 1);
      for (const [r, conArboles] of [[llano, false], [lleno, true]] as const)
        gen.relieve(desde(x0), desde(z0), fino, A * f, conArboles, r.alturas, r.bloques, r.agua);
      resumirCopas(llano, lleno, f, paso, suelo, copas);
    }
    return { id: e.id, ...mallarLejos(suelo, copas, paso, tablas), ms: performance.now() - antes };
  }
  let desde = e.zy ?? 0, hasta = e.zy ?? 0;
  if (e.zy === undefined) {
    mirar(copas, true);
    let min: number = MUNDO.alto, max = 0;
    for (let c = 0; c < A * A; c++) {
      min = Math.min(min, suelo.alturas[c]);
      max = Math.max(max, copas.alturas[c], suelo.alturas[c], suelo.agua[c]);
    }
    desde = Math.max(0, Math.floor((min - 8) / ZONA));
    hasta = Math.min(MUNDO.alto / ZONA - 1, Math.floor((max - 1) / ZONA));
  }
  const zonas: ZonaHecha[] = [];
  for (let zy = desde; zy <= hasta; zy++) {
    gen.rellenar(x0 - 1, zy * ZONA - 1, z0 - 1, A, cubos);
    zonas.push({ zy, datos: sacarDatos(), ...mallarZona(cubos, suelo.alturas, zy * ZONA, tablas) });
  }
  return { id: e.id, zonas, suelo: Math.min(...suelo.alturas), ms: performance.now() - antes };
}

let generador: Generador | null = null;
self.onmessage = (ev: MessageEvent<AlObrero>) => {
  if ('semilla' in ev.data) { generador = crearGenerador(ev.data.semilla); return; }
  const r = hacer(generador!, ev.data), pasar: Transferable[] = [];
  const mallas: { opaca?: Caras | null; agua?: Caras | null }[] = [r, ...(r.zonas ?? [])];
  for (const m of mallas) for (const c of [m.opaca, m.agua]) if (c) pasar.push(c.posiciones.buffer, c.datos.buffer);
  for (const z of r.zonas ?? []) if (typeof z.datos !== 'number') pasar.push(z.datos.buffer);
  (self as unknown as Worker).postMessage(r, pasar);
};
