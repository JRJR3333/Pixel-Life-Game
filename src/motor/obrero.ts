// Hilo aparte: genera y malla, para que la imagen no se pare.
import { aspectoDe } from '../arte/puerta.ts';
import { MUNDO, type Generador } from '../comun/puerta.ts';
import { BLOQUES, crearGenerador } from '../mundo/puerta.ts';
import { CON_MARGEN, crearTablas, juntar, mallarZona, nuevoRelieve, tapa, ZONA, type Caras, type Relieve } from './mallar.ts';

/** Una columna de zonas, desde un poco bajo tierra hasta la copa más alta; si trae zy, solo esa zona. cambios: los de Cambios.alrededor. */
export interface Encargo { id: number; tx: number; tz: number; zy?: number; cambios?: Int32Array }
/** datos: los cubos de la zona, o un solo número si son todos iguales. */
export interface ZonaHecha { zy: number; datos: Uint8Array | number }
/** El relieve con árboles visto desde arriba, para dibujar mapas. Mismos números que Generador.relieve. */
export interface EncargoMapa { id: number; mapa: { x0: number; z0: number; paso: number; lado: number } }
export interface EntregaMapa { id: number; mapa: Relieve }
/**
 * suelo: altura de la columna más baja. Las alturas de las caras cuentan desde el fondo del mundo.
 * En una columna entera, las últimas CARAS_TAPA caras de `opaca` son la tapa.
 */
export interface Entrega { id: number; ms: number; zonas: ZonaHecha[]; suelo: number; opaca: Caras | null; agua: Caras | null }
export type AlObrero = { semilla: string } | Encargo | EncargoMapa;
export type DelObrero = Entrega | EntregaMapa;

const cubos = new Uint16Array(CON_MARGEN ** 3), suelo = nuevoRelieve(), copas = nuevoRelieve();
const tablas = crearTablas(BLOQUES, aspectoDe);
if (BLOQUES.length > 256) throw new Error('Los cubos se guardan en un byte: no caben más de 256 bloques');
const CAPA_TAPA = aspectoDe(BLOQUES.find((b) => b.id === 'piedra')!.aspecto).lados;

function sacarDatos(): Uint8Array | number {
  const d = new Uint8Array(ZONA ** 3), A = CON_MARGEN;
  let igual = true;
  for (let y = 0, i = 0; y < ZONA; y++) for (let z = 0; z < ZONA; z++, i += ZONA) {
    const p = 1 + A * (z + 1 + A * (y + 1));
    d.set(cubos.subarray(p, p + ZONA), i);
  }
  for (let i = 1; i < d.length; i++) if (d[i] !== d[0]) { igual = false; break; }
  return igual ? d[0] : d;
}

const SIN_CAMBIOS = new Int32Array(0);

function hacer(gen: Generador, e: Encargo): Entrega {
  const antes = performance.now(), A = CON_MARGEN, x0 = e.tx * ZONA - 1, z0 = e.tz * ZONA - 1;
  const mirar = (r: typeof suelo, conArboles: boolean) => gen.relieve(x0, z0, 1, A, conArboles, r.alturas, r.bloques, r.agua);
  const cambios = e.cambios ?? SIN_CAMBIOS;
  mirar(suelo, false);
  let desde = e.zy ?? 0, hasta = e.zy ?? 0, min: number = MUNDO.alto;
  for (const h of suelo.alturas) min = Math.min(min, h);
  if (e.zy === undefined) {
    mirar(copas, true);
    let max = 0;
    for (let c = 0; c < A * A; c++) max = Math.max(max, copas.alturas[c], suelo.alturas[c], suelo.agua[c]);
    for (let i = 0; i < cambios.length; i += 4) if (cambios[i + 3]) max = Math.max(max, cambios[i + 1] + 1);
    desde = Math.max(0, Math.floor((min - 8) / ZONA));
    hasta = Math.min(MUNDO.alto / ZONA - 1, Math.floor((max - 1) / ZONA));
  }
  const zonas: ZonaHecha[] = [], opacas: { caras: Caras | null; y0: number }[] = [], aguas: typeof opacas = [];
  for (let zy = desde; zy <= hasta; zy++) {
    const y0 = zy * ZONA;
    gen.rellenar(x0, y0 - 1, z0, A, cubos);
    for (let i = 0; i < cambios.length; i += 4) {
      const y = cambios[i + 1] - y0 + 1;
      if (y >= 0 && y < A) cubos[cambios[i] + A * (cambios[i + 2] + A * y)] = cambios[i + 3];
    }
    zonas.push({ zy, datos: sacarDatos() });
    const { opaca, agua } = mallarZona(cubos, suelo.alturas, y0, tablas);
    opacas.push({ caras: opaca, y0 }); aguas.push({ caras: agua, y0 });
  }
  if (e.zy === undefined) opacas.push({ caras: tapa(desde * ZONA, CAPA_TAPA), y0: 0 });
  return { id: e.id, zonas, suelo: min, opaca: juntar(opacas), agua: juntar(aguas), ms: performance.now() - antes };
}

let generador: Generador | null = null;
self.onmessage = (ev: MessageEvent<AlObrero>) => {
  if ('semilla' in ev.data) { generador = crearGenerador(ev.data.semilla); return; }
  if ('mapa' in ev.data) {
    const { id, mapa: { x0, z0, paso, lado } } = ev.data, mapa = nuevoRelieve(lado * lado);
    generador!.relieve(x0, z0, paso, lado, true, mapa.alturas, mapa.bloques, mapa.agua);
    (self as unknown as Worker).postMessage({ id, mapa } satisfies EntregaMapa, [mapa.alturas.buffer, mapa.bloques.buffer, mapa.agua.buffer]);
    return;
  }
  const r = hacer(generador!, ev.data), pasar: Transferable[] = [];
  for (const c of [r.opaca, r.agua]) if (c) pasar.push(c.posiciones.buffer, c.datos.buffer);
  for (const z of r.zonas) if (typeof z.datos !== 'number') pasar.push(z.datos.buffer);
  (self as unknown as Worker).postMessage(r, pasar);
};
