// Azar y ruido que salen de la semilla. Solo sumas, productos y raíces: dan lo mismo en todos los aparatos.
import { LADO } from './medidas.ts';

/** Entero de 32 bits sin signo que depende solo de los tres números. */
export function azar(a: number, b: number, c: number): number {
  let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Convierte la semilla escrita en un número. */
export function numeroDe(semilla: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < semilla.length; i++) h = Math.imul(h ^ semilla.charCodeAt(i), 0x01000193);
  return h | 0;
}

/** 0 por debajo de a, 1 por encima de b y una curva suave en medio. */
export function suave(a: number, b: number, v: number): number {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

const curva = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const D = Math.SQRT1_2;
const GX = [1, -1, 0, 0, D, -D, D, -D];
const GZ = [0, 0, 1, -1, D, D, -D, -D];

/** Ruido de -1 a 1 con manchas de 2^paso cubos. Se repite cada LADO, así que los bordes encajan. */
export function ruido2(x: number, z: number, paso: number, sal: number): number {
  const m = (LADO >> paso) - 1, c = 1 << paso;
  const ix = (x >> paso) & m, iz = (z >> paso) & m, jx = (ix + 1) & m, jz = (iz + 1) & m;
  const fx = (x & (c - 1)) / c, fz = (z & (c - 1)) / c;
  const a = azar(ix, iz, sal) & 7, b = azar(jx, iz, sal) & 7, d = azar(ix, jz, sal) & 7, e = azar(jx, jz, sal) & 7;
  const u = curva(fx), v = curva(fz);
  const n0 = GX[a] * fx + GZ[a] * fz, n1 = GX[b] * (fx - 1) + GZ[b] * fz;
  const n2 = GX[d] * fx + GZ[d] * (fz - 1), n3 = GX[e] * (fx - 1) + GZ[e] * (fz - 1);
  const p = n0 + (n1 - n0) * u, q = n2 + (n3 - n2) * u;
  return (p + (q - p) * v) * 1.5;
}

/** Uno de los 12 sentidos hacia las aristas de un cubo. */
function pendiente3(h: number, x: number, y: number, z: number): number {
  const k = h & 15;
  const u = k < 8 ? x : y, v = k < 4 ? y : k === 12 || k === 14 ? x : z;
  return (k & 1 ? -u : u) + (k & 2 ? -v : v);
}

/** Ruido de -1 a 1 en tres dimensiones: manchas de 2^paso cubos a lo ancho y 2^pasoY a lo alto. */
export function ruido3(x: number, y: number, z: number, paso: number, pasoY: number, sal: number): number {
  const m = (LADO >> paso) - 1, c = 1 << paso, cy = 1 << pasoY;
  const ix = (x >> paso) & m, iz = (z >> paso) & m, iy = y >> pasoY, jx = (ix + 1) & m, jz = (iz + 1) & m;
  const fx = (x & (c - 1)) / c, fz = (z & (c - 1)) / c, fy = (y & (cy - 1)) / cy;
  const u = curva(fx), v = curva(fz), w = curva(fy);
  const capa = (jy: number, dy: number) => {
    const s = sal + jy * 131;
    const a = pendiente3(azar(ix, iz, s), fx, dy, fz), b = pendiente3(azar(jx, iz, s), fx - 1, dy, fz);
    const d = pendiente3(azar(ix, jz, s), fx, dy, fz - 1), e = pendiente3(azar(jx, jz, s), fx - 1, dy, fz - 1);
    const p = a + (b - a) * u, q = d + (e - d) * u;
    return p + (q - p) * v;
  };
  const abajo = capa(iy, fy), arriba = capa(iy + 1, fy - 1);
  return abajo + (arriba - abajo) * w;
}
