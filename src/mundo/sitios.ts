// Sitios interesantes de un mundo, para ir a verlos al probar el juego.
import type { Generador, Punto } from '../comun/puerta.ts';
import { CUEVAS, TEMPERATURA } from './ajustes.ts';
import { AIRE, MATERIA, numeroDeBloque } from './fichas.ts';
import type { GeneradorTerreno } from './generador.ts';
import { corta, dentro, LADO, MAR } from './medidas.ts';

const CAJA = 96; // cubos de lado de la caja donde se busca el interior de una cueva
const DE_PIE = 8, TAPADA = 14;

/** Cada búsqueda va de cerca a lejos y da el cubo donde se ponen los pies, seco y con sitio para estar de pie. */
export const SITIOS: Record<string, { nombre: string; buscar(g: GeneradorTerreno, x: number, z: number): Punto | null }> = {
  cueva: { nombre: 'Cueva', buscar(g, x, z) {
    for (const boca of g.bocas(x, z)) {
      const p = dentroDeCueva(g, boca);
      if (p) return p;
    }
    return null;
  } },
  cumbre: { nombre: 'Cumbre más alta', buscar(g) {
    let mejor = { x: 0, z: 0, h: 0 };
    const mirar = (x: number, z: number) => { const { h } = g.columna(x, z); if (h > mejor.h) mejor = { x, z, h }; };
    for (let z = 0; z < LADO; z += 64) for (let x = 0; x < LADO; x += 64) mirar(x, z);
    for (const paso of [8, 1]) {
      const { x, z } = mejor;
      for (let c = -8; c <= 8; c++) for (let a = -8; a <= 8; a++) mirar(x + a * paso, z + c * paso);
    }
    return secoCerca(g, mejor.x, mejor.z);
  } },
  lago: { nombre: 'Lago helado', buscar(g, x, z) {
    // Con el aire siempre a 0 °C o menos.
    const hielo = MAR + TEMPERATURA.base * TEMPERATURA.cubosPorGrado, lejos = (l: Punto) => corta(l.x - x) ** 2 + corta(l.z - z) ** 2;
    for (const l of g.lagos().filter((l) => l.y >= hielo).sort((a, b) => lejos(a) - lejos(b))) {
      const p = secoCerca(g, l.x, l.z);
      if (p) return p;
    }
    return null;
  } },
  rio: { nombre: 'Río', buscar(g, x, z) {
    const sinOrilla: [number, number][] = []; // agua ya mirada, sin sitio seco al lado
    for (const [a, c] of anillos(16)) {
      const { h, agua } = g.columna(x + a, z + c);
      if (agua !== MAR || h >= MAR || sinOrilla.some(([i, k]) => Math.abs(i - a) < 64 && Math.abs(k - c) < 64)) continue;
      const p = secoCerca(g, x + a, z + c);
      if (p) return p;
      sinOrilla.push([a, c]);
    }
    return null;
  } },
  lava: { nombre: 'Lava', buscar(g, x, z) {
    const L = 40, y0 = CUEVAS.lava - 6, cubos = new Uint16Array(L ** 3), capa = L * L, lava = numeroDeBloque('lava');
    for (const [a, c] of anillos(L)) {
      g.rellenar(x + a, y0, z + c, L, cubos);
      if (!cubos.includes(lava)) continue;
      for (let i = capa * 6; i < capa * 16; i++) {
        const px = i % L, pz = Math.floor(i / L) % L;
        if (px < 5 || pz < 5 || px > L - 6 || pz > L - 6 || !cabe(cubos, L, i)) continue;
        for (let k = -5; k <= 5; k++) for (let j = -5; j <= 5; j++) for (let h = 1; h <= 4; h++) if (cubos[i + j + k * L - h * capa] === lava)
          return { x: dentro(x + a + px), y: y0 + Math.floor(i / capa), z: dentro(z + c + pz) };
      }
    }
    return null;
  } },
};

/** Puntos de una cuadrícula, de cerca a lejos, hasta dar la vuelta al mundo. */
function* anillos(paso: number): Generator<[number, number]> {
  for (let r = 0; r < LADO / 2; r += paso) for (let c = -r; c <= r; c += paso)
    for (let a = -r; a <= r; a += Math.abs(c) === r ? paso : 2 * r) yield [a, c];
}

/** ¿Cabe alguien de pie en ese cubo, con suelo debajo? */
function cabe(cubos: Uint16Array, lado: number, i: number): boolean {
  const capa = lado * lado;
  if (!MATERIA[cubos[i - capa]].solido) return false;
  for (let h = 0; h < DE_PIE; h++) for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) if (cubos[i + j + k * lado + h * capa] !== AIRE) return false;
  return true;
}

/** La columna seca y despejada más cercana. */
function secoCerca(g: Generador, x0: number, z0: number): Punto | null {
  const L = 128, m = L / 2, a = new Int16Array(L * L), b = new Uint16Array(L * L), w = new Int16Array(L * L), copa = new Int16Array(L * L);
  g.relieve(x0 - m, z0 - m, 1, L, false, a, b, w);
  g.relieve(x0 - m, z0 - m, 1, L, true, copa, b, new Int16Array(L * L));
  let mejor = -1, menos = Infinity;
  for (let z = 1; z < L - 1; z++) for (let x = 1; x < L - 1; x++) {
    const i = x + L * z, d = (x - m) ** 2 + (z - m) ** 2;
    if (d >= menos) continue;
    let libre = true;
    for (const k of [0, 1, -1, L, -L]) if (w[i + k] || copa[i + k] !== a[i + k] || Math.abs(a[i + k] - a[i]) > 1) libre = false;
    if (libre) { mejor = i; menos = d; }
  }
  return mejor < 0 ? null : { x: dentro(x0 - m + (mejor % L)), y: a[mejor], z: dentro(z0 - m + Math.floor(mejor / L)) };
}

/** Un sitio tapado al que se llega por el aire desde la boca. */
function dentroDeCueva(g: Generador, boca: Punto): Punto | null {
  const C = CAJA, x0 = boca.x - C / 2, y0 = boca.y - C + 24, z0 = boca.z - C / 2;
  if (y0 < 0) return null;
  const cubos = new Uint16Array(C ** 3), a = new Int16Array(C * C), b = new Uint16Array(C * C);
  g.rellenar(x0, y0, z0, C, cubos);
  g.relieve(x0, z0, 1, C, false, a, b, new Int16Array(C * C));
  const en = (x: number, y: number, z: number) => x + C * (z + C * y);
  const visto = new Uint8Array(C ** 3), cola = [en(C / 2, boca.y - y0, C / 2)];
  visto[cola[0]] = 1;
  for (const i of cola) {
    const x = i % C, z = Math.floor(i / C) % C, y = Math.floor(i / (C * C));
    if (x < 1 || z < 1 || y < 1 || x > C - 2 || z > C - 2 || y > C - DE_PIE - 1) continue;
    if (a[x + C * z] - y0 - y > TAPADA && cabe(cubos, C, i)) return { x: dentro(x0 + x), y: y0 + y, z: dentro(z0 + z) };
    for (const v of [i + 1, i - 1, i + C, i - C, i - C * C, i + C * C]) {
      if (visto[v] || cubos[v] !== AIRE) continue;
      visto[v] = 1;
      // No sale a pasear por la superficie.
      if (Math.floor(v / (C * C)) + y0 < a[v % (C * C)] + 1 || v === i + C * C) cola.push(v);
    }
  }
  return null;
}
