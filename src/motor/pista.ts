// Pista de pruebas de la fase 1. No sale de la semilla: son cajas escritas a mano, en cubos.
import { Estado, type EstadoEn, type Punto, CUBO } from '../comun/puerta.ts';
import { LADO_MUNDO } from './ajustes.ts';

/** Primer cubo libre por encima del suelo; coincide con el nivel del mar. */
export const SUELO = 200;
/** Esquina de la pista en el mundo, en cubos. */
export const ORIGEN = 4096;
/** Lado y alto de la pista, en cubos. */
export const ANCHO = 128;
export const ALTO = 32;

/** Caja maciza: esquina y tamaño en cubos, contados desde la esquina de la pista y desde el suelo. */
export interface Caja { x: number; y: number; z: number; ancho: number; alto: number; fondo: number; color: number }
/** Rótulo que mira hacia +z; centro en cubos. */
export interface Rotulo { texto: string; x: number; y: number; z: number }

const ESCALON = 0x7fb069, MURO = 0xc8553d, TUNEL = 0x4a7fa7, ESCALERA = 0xe0a458;

export const cajas: Caja[] = [];
export const rotulos: Rotulo[] = [];

const caja = (color: number, x: number, y: number, z: number, ancho: number, alto: number, fondo: number) =>
  void cajas.push({ x, y, z, ancho, alto, fondo, color });

// De frente al empezar: cinco escalones sueltos, de 1 a 5 cubos de alto.
for (let alto = 1; alto <= 5; alto++) {
  const x = 32 + (alto - 1) * 14;
  caja(ESCALON, x, 0, 56, 8, alto, 8);
  rotulos.push({ texto: String(alto), x: x + 4, y: alto + 4, z: 56 });
}

// Al fondo: muro con una puerta de 4 cubos de ancho y 8 de alto.
caja(MURO, 28, 0, 24, 34, 16, 2);
caja(MURO, 66, 0, 24, 34, 16, 2);
caja(MURO, 62, 8, 24, 4, 8, 2);
rotulos.push({ texto: 'Puerta', x: 64, y: 12, z: 26 });

// A la izquierda: túnel de 5 cubos de alto por dentro.
caja(TUNEL, 8, 0, 52, 2, 5, 28);
caja(TUNEL, 14, 0, 52, 2, 5, 28);
caja(TUNEL, 8, 5, 52, 8, 2, 28);
rotulos.push({ texto: 'Túnel: agáchate', x: 12, y: 10, z: 80 });

// A la derecha: escalera de peldaños de 1 cubo hasta una plataforma a 12 cubos (3 m).
for (let i = 0; i < 12; i++) caja(ESCALERA, 108, 0, 88 - i * 2, 8, i + 1, 2);
caja(ESCALERA, 106, 0, 52, 12, 12, 14);
rotulos.push({ texto: 'Escalera', x: 112, y: 18, z: 66 });

const solidos = new Uint8Array(ANCHO * ANCHO * ALTO);
for (const c of cajas)
  for (let y = c.y; y < c.y + c.alto; y++)
    for (let z = c.z; z < c.z + c.fondo; z++)
      for (let x = c.x; x < c.x + c.ancho; x++) solidos[x + ANCHO * (z + ANCHO * y)] = 1;

const VUELTA = LADO_MUNDO - 1;

export const estadoEn: EstadoEn = (x, y, z) => {
  if (y < SUELO) return Estado.solido;
  const px = (x & VUELTA) - ORIGEN, py = y - SUELO, pz = (z & VUELTA) - ORIGEN;
  if (px < 0 || pz < 0 || px >= ANCHO || pz >= ANCHO || py >= ALTO) return Estado.aire;
  return solidos[px + ANCHO * (pz + ANCHO * py)] ? Estado.solido : Estado.aire;
};

/** Pies del jugador al empezar, en metros. */
export const nacimiento: Punto = {
  x: (ORIGEN + 64) * CUBO, y: SUELO * CUBO, z: (ORIGEN + 88) * CUBO,
};
