// Hilo aparte: genera y malla, para que la imagen no se pare.
import { aspectoDe } from '../arte/puerta.ts';
import { Estado, MUNDO, type Generador } from '../comun/puerta.ts';
import { BLOQUES, crearGenerador } from '../mundo/puerta.ts';
import { CON_MARGEN, crearTablas, juntar, mallarZona, nuevoRelieve, tapa, ZONA, type Caras, type Relieve } from './mallar.ts';

/** Una columna de zonas, desde un poco bajo tierra hasta la copa más alta; si trae zy, solo esa zona. cambios: los de Cambios.alrededor. */
export interface Encargo { id: number; tx: number; tz: number; zy?: number; cambios?: Int32Array }
/** datos: los cubos de la zona, o un solo número si son todos iguales. */
export interface ZonaHecha { zy: number; datos: Uint8Array | number }
/** El relieve con árboles visto desde arriba, para dibujar mapas. Mismos números que Generador.relieve. */
export interface EncargoMapa { id: number; mapa: { x0: number; z0: number; paso: number; lado: number } }
export interface EntregaMapa { id: number; mapa: Relieve }
/** Lo que alumbra, junto por dados de 4 cubos. De cuatro en cuatro: x y z desde la esquina de la columna, y desde el fondo, y metros que alumbra. */
export type Luces = Float32Array;
/**
 * suelo: altura de la columna más baja. Las alturas de las caras cuentan desde el fondo del mundo.
 * En una columna entera, las últimas CARAS_TAPA caras de `opaca` son la tapa.
 */
export interface Entrega { id: number; ms: number; zonas: ZonaHecha[]; suelo: number; opaca: Caras | null; agua: Caras | null; luces: Luces }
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

const ALUMBRA = BLOQUES.map((b) => b.luz ?? 0), TAPA_LUZ = BLOQUES.map((b) => b.estado === Estado.solido);
/** Apunta en `salida` los bloques de `cubos` que alumbran y no están encerrados. */
function sacarLuces(y0: number, salida: number[]): void {
  const A = CON_MARGEN, juntos = new Map<number, { x: number; y: number; z: number; n: number; radio: number }>();
  for (let y = 0; y < ZONA; y++) for (let z = 0; z < ZONA; z++) for (let x = 0, p = 1 + A * (z + 1 + A * (y + 1)); x < ZONA; x++, p++) {
    const radio = ALUMBRA[cubos[p]];
    if (!radio || [1, -1, A, -A, A * A, -A * A].every((v) => TAPA_LUZ[cubos[p + v]] || ALUMBRA[cubos[p + v]])) continue;
    const clave = (x >> 2) + 8 * ((z >> 2) + 8 * (y >> 2)), j = juntos.get(clave) ?? { x: 0, y: 0, z: 0, n: 0, radio: 0 };
    j.x += x + 0.5; j.y += y + 0.5; j.z += z + 0.5; j.n++; j.radio = Math.max(j.radio, radio);
    juntos.set(clave, j);
  }
  for (const j of juntos.values()) salida.push(j.x / j.n, y0 + j.y / j.n, j.z / j.n, j.radio);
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
  const zonas: ZonaHecha[] = [], opacas: { caras: Caras | null; y0: number }[] = [], aguas: typeof opacas = [], luces: number[] = [];
  for (let zy = desde; zy <= hasta; zy++) {
    const y0 = zy * ZONA;
    gen.rellenar(x0, y0 - 1, z0, A, cubos);
    for (let i = 0; i < cambios.length; i += 4) {
      const y = cambios[i + 1] - y0 + 1;
      if (y >= 0 && y < A) cubos[cambios[i] + A * (cambios[i + 2] + A * y)] = cambios[i + 3];
    }
    const datos = sacarDatos();
    zonas.push({ zy, datos });
    if (typeof datos !== 'number' || ALUMBRA[datos]) sacarLuces(y0, luces);
    const { opaca, agua } = mallarZona(cubos, suelo.alturas, y0, tablas);
    opacas.push({ caras: opaca, y0 }); aguas.push({ caras: agua, y0 });
  }
  if (e.zy === undefined) opacas.push({ caras: tapa(desde * ZONA, CAPA_TAPA), y0: 0 });
  return { id: e.id, zonas, suelo: min, opaca: juntar(opacas), agua: juntar(aguas), luces: Float32Array.from(luces), ms: performance.now() - antes };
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
  const r = hacer(generador!, ev.data), pasar: Transferable[] = [r.luces.buffer];
  for (const c of [r.opaca, r.agua]) if (c) pasar.push(c.posiciones.buffer, c.datos.buffer);
  for (const z of r.zonas) if (typeof z.datos !== 'number') pasar.push(z.datos.buffer);
  (self as unknown as Worker).postMessage(r, pasar);
};
