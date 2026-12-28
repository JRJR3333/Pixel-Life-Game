// Azar y ruido que salen de la semilla. Solo sumas, productos y raíces: dan lo mismo en todos los aparatos.
import { ALTO, LADO } from './medidas.ts';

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

export type Ruido2 = (x: number, z: number) => number;

/**
 * Ruido de -1 a 1 con manchas de 2^paso cubos. Se repite cada LADO, así que los bordes encajan.
 * La inclinación de cada esquina se apunta la primera vez: hay pocas y se piden sin parar.
 */
export function crearRuido2(paso: number, sal: number): Ruido2 {
  const lado = LADO >> paso, m = lado - 1, c = 1 << paso, esquinas = new Uint8Array(lado * lado); // 0: sin mirar
  const esquina = (i: number, k: number) => (esquinas[i + k * lado] ||= (azar(i, k, sal) & 7) + 1) - 1;
  return (x, z) => {
    const ix = (x >> paso) & m, iz = (z >> paso) & m, jx = (ix + 1) & m, jz = (iz + 1) & m;
    const fx = (x & (c - 1)) / c, fz = (z & (c - 1)) / c;
    const a = esquina(ix, iz), b = esquina(jx, iz), d = esquina(ix, jz), e = esquina(jx, jz);
    const u = curva(fx), v = curva(fz);
    const n0 = GX[a] * fx + GZ[a] * fz, n1 = GX[b] * (fx - 1) + GZ[b] * fz;
    const n2 = GX[d] * fx + GZ[d] * (fz - 1), n3 = GX[e] * (fx - 1) + GZ[e] * (fz - 1);
    const p = n0 + (n1 - n0) * u, q = n2 + (n3 - n2) * u;
    return (p + (q - p) * v) * 1.5;
  };
}

/** Un ruido por nombre. fichas: paso y lo que se suma a la semilla, distinto en cada uno. */
export function crearRuidos<T extends Record<string, readonly [number, number]>>(fichas: T, semilla: number): Record<keyof T, Ruido2> {
  return Object.fromEntries(Object.entries(fichas).map(([n, [paso, sal]]) => [n, crearRuido2(paso, semilla + sal)])) as Record<keyof T, Ruido2>;
}

/** Uno de los 12 sentidos hacia las aristas de un cubo. */
function pendiente3(k: number, x: number, y: number, z: number): number {
  const u = k < 8 ? x : y, v = k < 4 ? y : k === 12 || k === 14 ? x : z;
  return (k & 1 ? -u : u) + (k & 2 ? -v : v);
}

/** Ruido de -1 a 1 en tres dimensiones: manchas de 2^paso cubos a lo ancho y 2^pasoY a lo alto. `y`, entre -2^pasoY y ALTO + 2^pasoY. */
export function crearRuido3(paso: number, pasoY: number, sal: number): (x: number, y: number, z: number) => number {
  const lado = LADO >> paso, m = lado - 1, c = 1 << paso, cy = 1 << pasoY;
  const esquinas = new Uint8Array(lado * lado * ((ALTO >> pasoY) + 4)); // como en crearRuido2
  const esquina = (i: number, j: number, k: number) => (esquinas[i + lado * (k + lado * (j + 1))] ||= (azar(i, k, sal + j * 131) & 15) + 1) - 1;
  return (x, y, z) => {
    const ix = (x >> paso) & m, iz = (z >> paso) & m, iy = y >> pasoY, jx = (ix + 1) & m, jz = (iz + 1) & m;
    const fx = (x & (c - 1)) / c, fz = (z & (c - 1)) / c, fy = (y & (cy - 1)) / cy;
    const u = curva(fx), v = curva(fz), w = curva(fy);
    const capa = (jy: number, dy: number) => {
      const a = pendiente3(esquina(ix, jy, iz), fx, dy, fz), b = pendiente3(esquina(jx, jy, iz), fx - 1, dy, fz);
      const d = pendiente3(esquina(ix, jy, jz), fx, dy, fz - 1), e = pendiente3(esquina(jx, jy, jz), fx - 1, dy, fz - 1);
      const p = a + (b - a) * u, q = d + (e - d) * u;
      return p + (q - p) * v;
    };
    const abajo = capa(iy, fy), arriba = capa(iy + 1, fy - 1);
    return abajo + (arriba - abajo) * w;
  };
}
