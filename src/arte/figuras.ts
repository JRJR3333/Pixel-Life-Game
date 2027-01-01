// FICHAS DE FIGURAS: personas, animales y útiles, hechos de cajas. Para cambiar una, toca sus números.
// Metros. Miran hacia -z; la derecha es +x. Cada pieza cuelga de la articulación de otra.

import type { Vista } from '../comun/puerta.ts';

export type Trio = readonly [number, number, number];
export type Oficio = NonNullable<Vista['oficio']>;

export interface Pieza {
  /** Qué parte del cuerpo es: lo usan las posturas. */
  papel: string;
  /** Puesto en la lista de la pieza de la que cuelga; -1 si es la primera. */
  de: number;
  /** Articulación, contada desde la de la pieza de la que cuelga. */
  en: Trio;
  /** Ancho, alto y largo. */
  caja: Trio;
  /** Del centro de la caja a su articulación. */
  centro: Trio;
  color: number;
  /** Lo ancha que es por arriba respecto a por abajo: evita que todo parezca un ladrillo. */
  punta: number;
  gira: Trio;
}

export interface Figura {
  piezas: Pieza[];
  /** Largo de la pierna: marca el paso. */
  pierna: number;
  ancho: number; alto: number; largo: number;
}

/** Los rasgos que se heredan, en orden. Cada uno va de 0 a 1. */
const GENES_ANIMAL = ['color', 'tono', 'tamano', 'patas', 'orejas', 'manchas'] as const;
export const GENES_PERSONA = ['piel', 'pelo', 'ojos', 'altura', 'anchura', 'peinado'] as const;

/** Color de una escala de 0 a 1. */
export function escala(colores: readonly number[], g: number): number {
  const t = Math.min(Math.max(g, 0), 1) * (colores.length - 1), i = Math.min(Math.floor(t), colores.length - 2), f = t - i;
  const mezcla = (n: number) => Math.round(((colores[i] >> n) & 255) * (1 - f) + ((colores[i + 1] >> n) & 255) * f);
  return (mezcla(16) << 16) | (mezcla(8) << 8) | mezcla(0);
}
const aclarar = (color: number, cuanto: number) => escala(cuanto < 0 ? [color, 0x1c1626] : [color, 0xfff4e0], Math.abs(cuanto));

/** Va montando una figura. */
class Taller {
  readonly piezas: Pieza[] = [];
  /** Añade una caja y devuelve su puesto. `centro` sin decir: cuelga hacia abajo de la articulación. */
  caja(papel: string, de: number, en: Trio, caja: Trio, color: number, mas: { centro?: Trio; punta?: number; gira?: Trio } = {}): number {
    const { centro = [0, -caja[1] / 2, 0], punta = 1, gira = [0, 0, 0] } = mas;
    return this.piezas.push({ papel, de, en, caja, centro, color, punta, gira }) - 1;
  }
}

// --- Personas ---

const PIEL = [0xf0c8a4, 0xd9a47c, 0xb57a55, 0x84543f, 0x543530];
const PELO = [0x2a2130, 0x54352f, 0x8c5634, 0xc98b45, 0xe6c477];
const OJOS = [0x3b2a2c, 0x5a7a4a, 0x4a7fa5];
/** Ropa de cada oficio: túnica, faldón y complemento. */
const ROPA: Record<Oficio | 'nadie', Trio> = {
  constructor: [0xa86a45, 0x6b4439, 0xd8b070],
  vendedor: [0xc9a45c, 0x8a5a45, 0xb24a4a],
  cazador: [0x646f48, 0x4a3f3c, 0x8f8a80],
  recolector: [0x86a05a, 0x6d5140, 0xe0bd72],
  artesano: [0x66708a, 0x4a4d58, 0xa8a8a8],
  nadie: [0x4f8a8b, 0x4b4a63, 0xe39a5b],
};

function persona(g: readonly number[], edad: number, oficio?: Oficio, color?: number): Figura {
  const t = new Taller(), nino = 1 - edad;
  const piel = escala(PIEL, g[0]), pelo = escala(PELO, g[1]), ojos = escala(OJOS, g[2]);
  const [tunica, faldon, detalle] = ROPA[oficio ?? 'nadie'];
  const a = (0.88 + 0.24 * g[4]) * (1 - 0.1 * nino), pierna = 1 - 0.28 * nino, c = 1 + 0.45 * nino;
  const cadera = 0.85 * pierna;
  const tronco = t.caja('tronco', -1, [0, cadera, 0], [0.27 * a, 0.5, 0.2 * a], tunica, { centro: [0, 0.27, 0], punta: 1.28 });
  t.caja('faldon', tronco, [0, 0.09, 0], [0.33 * a, 0.27, 0.25 * a], faldon, { punta: 0.86 });
  t.caja('cinto', tronco, [0, 0.11, 0], [0.3 * a, 0.05, 0.225 * a], color ?? detalle, { centro: [0, 0, 0] });
  // Banda cruzada con el color del poblado: se reconoce de lejos.
  t.caja('banda', tronco, [0, 0.31, -0.108 * a], [0.07, 0.42, 0.02], color ?? detalle, { centro: [0, 0, 0], gira: [0, 0, 0.55] });
  const cabeza = t.caja('cabeza', tronco, [0, 0.55, 0], [0.23 * c, 0.27 * c, 0.24 * c], piel, { centro: [0, 0.16 * c, -0.01], punta: 1.1 });
  t.caja('cuello', tronco, [0, 0.5, 0], [0.1, 0.1, 0.1], aclarar(piel, -0.12), { centro: [0, 0.04, 0] });
  const cara = -0.135 * c;
  for (const lado of [1, -1]) t.caja('ojo', cabeza, [0.06 * c * lado, 0.17 * c, cara], [0.034 * c, 0.05 * c, 0.012], ojos, { centro: [0, 0, 0] });
  t.caja('nariz', cabeza, [0, 0.12 * c, cara - 0.012], [0.035 * c, 0.055 * c, 0.035], aclarar(piel, -0.08), { centro: [0, 0, 0], punta: 0.6 });
  t.caja('pelo', cabeza, [0, 0.285 * c, 0.005], [0.275 * c, 0.085 * c, 0.275 * c], pelo, { centro: [0, 0.01, 0], punta: 0.82 });
  const peinado = Math.floor(Math.min(g[5], 0.999) * 4);
  const largo = [0.12, 0.2, 0.34, 0.16][peinado] * c;
  t.caja('pelo', cabeza, [0, 0.28 * c, 0.115 * c], [0.26 * c, largo, 0.05], pelo);
  if (peinado === 3) t.caja('pelo', cabeza, [0, 0.33 * c, 0.05], [0.1, 0.1, 0.1], pelo, { centro: [0, 0.04, 0], punta: 0.7 });
  if (peinado === 0 && edad > 0.9) t.caja('barba', cabeza, [0, 0.07 * c, cara], [0.17, 0.1, 0.04], pelo, { centro: [0, 0, 0], punta: 1.4 });
  for (const [i, lado] of [[0, 1], [1, -1]]) {
    const brazo = t.caja(`brazo${i}`, tronco, [0.215 * a * lado, 0.49, 0], [0.105 * a, 0.27, 0.115 * a], tunica, { punta: 1.2 });
    const codo = t.caja(`codo${i}`, brazo, [0, -0.255, 0], [0.08 * a, 0.23, 0.085 * a], piel, { punta: 1.15 });
    t.caja(`mano${i}`, codo, [0, -0.22, 0], [0.085, 0.1, 0.095], aclarar(piel, 0.08), { punta: 0.9 });
    const muslo = t.caja(`pierna${i}`, tronco, [0.08 * a * lado, 0, 0], [0.13 * a, 0.42 * pierna, 0.145 * a], aclarar(faldon, -0.1), { punta: 1.15 });
    const rodilla = t.caja(`rodilla${i}`, muslo, [0, -0.4 * pierna, 0], [0.095 * a, 0.38 * pierna, 0.105 * a], piel, { punta: 1.2 });
    t.caja(`pie${i}`, rodilla, [0, -0.37 * pierna, 0], [0.105 * a, 0.08, 0.23], aclarar(faldon, -0.25), { centro: [0, -0.04, -0.045], punta: 0.85 });
  }
  return { piezas: t.piezas, pierna: cadera, ancho: 0.55, alto: 1.75, largo: 0.4 };
}

// --- Animales de cuatro patas ---

interface Cuadrupedo {
  /** Ancho, alto y largo del cuerpo. */
  cuerpo: Trio;
  pata: { largo: number; grueso: number };
  /** Largo del cuello y lo inclinado que va: 0 en horizontal, 1,57 hacia arriba. */
  cuello: { largo: number; grueso: number; sube: number };
  cabeza: Trio;
  hocico: Trio;
  oreja: Trio;
  cola: { largo: number; grueso: number; cae: number };
  /** Escala de color del pelaje, para el gen «color». */
  pelaje: readonly number[];
  vientre: number;
  patas: number;
  morro: number;
  ojo?: number;
  /** Chepa o lana sobre el lomo: cuánto sobresale. */
  lomo?: number;
  cuernos?: 'ramas' | 'colmillos';
}

const CUADRUPEDOS: Record<string, Cuadrupedo> = {
  conejo: {
    cuerpo: [0.15, 0.16, 0.27], pata: { largo: 0.09, grueso: 0.045 }, cuello: { largo: 0.04, grueso: 0.1, sube: 0.9 },
    cabeza: [0.115, 0.115, 0.13], hocico: [0.06, 0.05, 0.04], oreja: [0.035, 0.15, 0.02], cola: { largo: 0.05, grueso: 0.06, cae: 0.2 },
    pelaje: [0x8a6a58, 0xb59a80, 0xd9ccbb, 0x6b6670], vientre: 0xeee3d3, patas: 0xa58a72, morro: 0xd9a08c,
  },
  ciervo: {
    cuerpo: [0.36, 0.44, 1.05], pata: { largo: 0.72, grueso: 0.09 }, cuello: { largo: 0.42, grueso: 0.19, sube: 0.95 },
    cabeza: [0.18, 0.2, 0.26], hocico: [0.11, 0.11, 0.15], oreja: [0.07, 0.15, 0.03], cola: { largo: 0.14, grueso: 0.07, cae: 0.9 },
    pelaje: [0x7d4b3a, 0xa9694a, 0xc58d5e], vientre: 0xe6cfae, patas: 0x6d463c, morro: 0x3a2a30, cuernos: 'ramas',
  },
  oveja: {
    cuerpo: [0.42, 0.42, 0.78], pata: { largo: 0.36, grueso: 0.08 }, cuello: { largo: 0.16, grueso: 0.18, sube: 0.7 },
    cabeza: [0.17, 0.19, 0.22], hocico: [0.12, 0.11, 0.09], oreja: [0.11, 0.05, 0.03], cola: { largo: 0.13, grueso: 0.09, cae: 1.3 },
    pelaje: [0xf1e6d6, 0xd8c6b0, 0x8a8078], vientre: 0xd9cbb8, patas: 0x48403a, morro: 0x574c45, lomo: 0.07,
  },
  lobo: {
    cuerpo: [0.27, 0.32, 0.8], pata: { largo: 0.46, grueso: 0.085 }, cuello: { largo: 0.2, grueso: 0.22, sube: 0.45 },
    cabeza: [0.2, 0.19, 0.2], hocico: [0.1, 0.1, 0.17], oreja: [0.06, 0.1, 0.03], cola: { largo: 0.38, grueso: 0.1, cae: 0.95 },
    pelaje: [0x4c4b49, 0x706d68, 0x97928a, 0x39352f], vientre: 0xbab4aa, patas: 0x5d5a55, morro: 0x242220, ojo: 0xf2c14e, lomo: 0.035,
  },
  jabali: {
    cuerpo: [0.36, 0.44, 0.92], pata: { largo: 0.32, grueso: 0.09 }, cuello: { largo: 0.12, grueso: 0.32, sube: 0 },
    cabeza: [0.25, 0.28, 0.27], hocico: [0.13, 0.14, 0.2], oreja: [0.07, 0.1, 0.03], cola: { largo: 0.2, grueso: 0.03, cae: 1.2 },
    pelaje: [0x4b3d31, 0x67503c, 0x382f27], vientre: 0x7a6552, patas: 0x362b23, morro: 0xb07a70, lomo: 0.06, cuernos: 'colmillos',
  },
  oso: {
    cuerpo: [0.62, 0.68, 1.3], pata: { largo: 0.5, grueso: 0.2 }, cuello: { largo: 0.2, grueso: 0.42, sube: 0.25 },
    cabeza: [0.36, 0.34, 0.32], hocico: [0.18, 0.16, 0.18], oreja: [0.1, 0.1, 0.05], cola: { largo: 0.08, grueso: 0.1, cae: 0.8 },
    pelaje: [0x563c29, 0x785537, 0x392c22], vientre: 0x6b4e38, patas: 0x3f2f24, morro: 0xb58a68, lomo: 0.09,
  },
};

function cuadrupedo(f: Cuadrupedo, g: readonly number[], edad: number): Figura {
  const t = new Taller(), cria = 1 - edad;
  const pelo = aclarar(escala(f.pelaje, g[0]), (g[1] - 0.5) * 0.35 + cria * 0.12);
  const [an, al, la] = [f.cuerpo[0] * (1 - 0.1 * cria), f.cuerpo[1], f.cuerpo[2] * (1 - 0.2 * cria)];
  const pata = f.pata.largo * (0.88 + 0.24 * g[3]) * (1 - 0.15 * cria), c = 1 + 0.4 * cria, oreja = (0.75 + 0.5 * g[4]);
  const lomo = t.caja('tronco', -1, [0, pata + al * 0.45, 0], [an, al, la], pelo, { centro: [0, 0, 0], punta: 0.86 });
  t.caja('vientre', lomo, [0, -al * 0.38, 0], [an * 0.9, al * 0.3, la * 0.86], f.vientre, { centro: [0, 0, 0] });
  if (f.lomo) t.caja('lomo', lomo, [0, al * 0.4, -la * 0.16], [an * 0.8, al * 0.35 + f.lomo, la * 0.55], aclarar(pelo, -0.14), { centro: [0, 0, 0], punta: 0.75 });
  if (g[5] > 0.55) for (const [x, z] of [[0.36, 0.2], [-0.36, -0.05]])
    t.caja('mancha', lomo, [an * x, al * 0.12, la * z], [an * 0.34, al * 0.4, la * 0.24], aclarar(pelo, g[1] > 0.5 ? -0.3 : 0.4), { centro: [0, 0, 0] });
  const { largo, grueso, sube } = f.cuello, cl = largo * (1 - 0.25 * cria);
  const cuello = t.caja('cuello', lomo, [0, al * 0.22, -la * 0.44], [grueso, grueso, cl + grueso * 0.6], pelo, { centro: [0, 0, -cl / 2], gira: [sube, 0, 0] });
  const [hw, hh, hl] = [f.cabeza[0] * c, f.cabeza[1] * c, f.cabeza[2] * c], [mw, mh, ml] = [f.hocico[0] * c, f.hocico[1] * c, f.hocico[2] * c];
  const cabeza = t.caja('cabeza', cuello, [0, 0, -cl], [hw, hh, hl], pelo, { centro: [0, hh * 0.2, -hl * 0.3], punta: 0.85, gira: [-sube, 0, 0] });
  t.caja('hocico', cabeza, [0, 0, -hl * 0.8], [mw, mh, ml], aclarar(pelo, 0.15), { centro: [0, 0, -ml / 2 + 0.01], punta: 0.85 });
  t.caja('morro', cabeza, [0, mh * 0.25, -hl * 0.8 - ml], [mw * 0.6, mh * 0.45, 0.03], f.morro, { centro: [0, 0, 0] });
  for (const lado of [1, -1]) {
    t.caja('ojo', cabeza, [hw * 0.46 * lado, hh * 0.32, -hl * 0.6], [0.02, hh * 0.18, hl * 0.13], f.ojo ?? 0x241c28, { centro: [0, 0, 0] });
    t.caja('oreja', cabeza, [hw * 0.34 * lado, hh * 0.62, -hl * 0.1], [f.oreja[0] * c, f.oreja[1] * oreja * c, f.oreja[2]], aclarar(pelo, -0.18),
      { centro: [0, f.oreja[1] * oreja * c * 0.45, 0], punta: 0.6, gira: [0.15, 0, -0.3 * lado] });
    if (f.cuernos === 'ramas' && edad > 0.7) {
      const cuerno = t.caja('cuerno', cabeza, [0.05 * lado, hh * 0.65, 0], [0.035, 0.42, 0.035], 0xc9ab82, { centro: [0, 0.2, 0], punta: 0.7, gira: [-0.35, 0, -0.5 * lado] });
      for (const [y, z] of [[0.18, -0.5], [0.32, 0.5]]) t.caja('cuerno', cuerno, [0, y, 0], [0.028, 0.18, 0.028], 0xdcc49a, { centro: [0, 0.08, 0], punta: 0.6, gira: [z, 0, 0.4 * lado] });
    }
    if (f.cuernos === 'colmillos' && edad > 0.7) t.caja('colmillo', cabeza, [mw * 0.55 * lado, 0, -hl * 0.8 - ml * 0.7], [0.025, 0.1, 0.025], 0xf3e8cf, { centro: [0, 0.03, 0], punta: 0.5 });
  }
  [[1, -1], [-1, -1], [1, 1], [-1, 1]].forEach(([x, z], i) => {
    const gr = f.pata.grueso;
    const muslo = t.caja(`pata${i}`, lomo, [(an / 2 - gr * 0.55) * x, -al * 0.3, (la / 2 - gr * 0.8) * z], [gr * 1.15, pata * 0.6 + al * 0.05, gr * 1.35], aclarar(pelo, -0.06), { punta: 1.25 });
    t.caja(`cana${i}`, muslo, [0, -pata * 0.52 - al * 0.03, 0], [gr * 0.8, pata * 0.48 + al * 0.12 - 0.0, gr * 0.85], f.patas);
  });
  t.caja('cola', lomo, [0, al * 0.32, la * 0.48], [f.cola.grueso, f.cola.grueso, f.cola.largo], aclarar(pelo, -0.08),
    { centro: [0, 0, f.cola.largo / 2], gira: [f.cola.cae, 0, 0] });
  const alto = pata + al + Math.sin(sube) * cl + hh * 0.7;
  return { piezas: t.piezas, pierna: pata, ancho: an, alto, largo: la + Math.cos(sube) * cl + hl };
}

// --- Aves, peces, abejas y víboras ---

interface Ave { cuerpo: Trio; pata: number; cabeza: number; pico: Trio; cola: Trio; plumas: readonly number[]; ala: number; cresta?: number; pechera: number }
const AVES: Record<string, Ave> = {
  gallina: { cuerpo: [0.2, 0.2, 0.28], pata: 0.12, cabeza: 0.1, pico: [0.035, 0.03, 0.05], cola: [0.06, 0.18, 0.1], plumas: [0xf0e4d2, 0xc98a55, 0x8b4b3c, 0x4a3b4a], ala: 0.2, cresta: 0xd1493f, pechera: 0xe6c79c },
  pajaro: { cuerpo: [0.08, 0.08, 0.13], pata: 0.035, cabeza: 0.065, pico: [0.018, 0.016, 0.03], cola: [0.045, 0.015, 0.09], plumas: [0x3f7fa0, 0xd9703f, 0x7a9a4b, 0x5c4a5e], ala: 0.13, pechera: 0xf0d6a8 },
};

function ave(f: Ave, g: readonly number[], edad: number): Figura {
  const t = new Taller(), pluma = aclarar(edad < 0.5 ? 0xf2cf72 : escala(f.plumas, g[0]), (g[1] - 0.5) * 0.3), c = 1 + 0.4 * (1 - edad);
  const [an, al, la] = f.cuerpo, pata = f.pata * (0.85 + 0.3 * g[3]);
  const cuerpo = t.caja('tronco', -1, [0, pata + al * 0.45, 0], [an, al, la], pluma, { centro: [0, 0, 0], punta: 0.8 });
  t.caja('pechera', cuerpo, [0, -al * 0.05, -la * 0.42], [an * 0.75, al * 0.75, la * 0.25], f.pechera, { centro: [0, 0, 0], punta: 0.8 });
  const k = f.cabeza * c, cabeza = t.caja('cuello', cuerpo, [0, al * 0.4, -la * 0.4], [k * 0.9, k * 1.5, k], pluma, { centro: [0, k * 0.6, 0], punta: 0.85 });
  t.caja('pico', cabeza, [0, k * 0.85, -k * 0.5], f.pico, 0xe9a23f, { centro: [0, 0, -f.pico[2] / 2], punta: 0.7 });
  for (const lado of [1, -1]) {
    t.caja('ojo', cabeza, [k * 0.42 * lado, k, -k * 0.2], [0.012, k * 0.2, k * 0.2], 0x241c28, { centro: [0, 0, 0] });
    t.caja(lado > 0 ? 'ala0' : 'ala1', cuerpo, [an * 0.46 * lado, al * 0.3, 0], [f.ala * 0.12, f.ala, la * 0.7], aclarar(pluma, -0.18), { punta: 1.2 });
    const p = t.caja(lado > 0 ? 'pata0' : 'pata1', cuerpo, [an * 0.22 * lado, -al * 0.4, 0], [an * 0.09, pata + al * 0.05, an * 0.09], 0xd9943f);
    t.caja('pie', p, [0, -pata - al * 0.03, 0], [an * 0.18, 0.012, an * 0.3], 0xd9943f, { centro: [0, 0, -an * 0.08] });
  }
  if (f.cresta && edad > 0.7) {
    t.caja('cresta', cabeza, [0, k * 1.35, 0], [k * 0.2, k * 0.4, k * 0.8], f.cresta, { centro: [0, k * 0.15, 0], punta: 0.7 });
    t.caja('cresta', cabeza, [0, k * 0.65, -k * 0.55], [k * 0.25, k * 0.35, k * 0.12], f.cresta);
  }
  t.caja('cola', cuerpo, [0, al * 0.3, la * 0.45], f.cola, aclarar(pluma, -0.28), { centro: [0, f.cola[1] * 0.3, f.cola[2] * 0.4], gira: [-0.3, 0, 0], punta: 1.2 });
  return { piezas: t.piezas, pierna: pata, ancho: an, alto: pata + al + k * 1.4, largo: la + 0.1 };
}

function pez(g: readonly number[], edad: number): Figura {
  const t = new Taller(), escama = aclarar(escala([0x5a8a96, 0xc9764a, 0x8f9a5a, 0xa8a4b8], g[0]), (g[1] - 0.5) * 0.3);
  const cuerpo = t.caja('tronco', -1, [0, 0.08, 0], [0.07, 0.13, 0.2], escama, { centro: [0, 0, 0], punta: 0.6 });
  t.caja('vientre', cuerpo, [0, -0.045, 0], [0.065, 0.04, 0.17], 0xeadfc8, { centro: [0, 0, 0] });
  t.caja('cabeza', cuerpo, [0, -0.005, -0.1], [0.06, 0.09, 0.08], aclarar(escama, -0.12), { centro: [0, 0, -0.03], punta: 0.7 });
  for (const lado of [1, -1]) {
    t.caja('ojo', cuerpo, [0.031 * lado, 0.01, -0.135], [0.012, 0.022, 0.022], 0x1e1a26, { centro: [0, 0, 0] });
    t.caja('aleta', cuerpo, [0.035 * lado, -0.02, -0.03], [0.01, 0.05, 0.05], aclarar(escama, 0.25), { gira: [0, 0, 0.7 * lado] });
  }
  const media = t.caja('media', cuerpo, [0, 0, 0.09], [0.045, 0.085, 0.1], escama, { centro: [0, 0, 0.04], punta: 0.7 });
  t.caja('cola', media, [0, 0, 0.09], [0.012, 0.13, 0.07], aclarar(escama, 0.25), { centro: [0, 0, 0.03], punta: 1.2 });
  t.caja('aleta', cuerpo, [0, 0.06, 0.01], [0.012, 0.05, 0.1], aclarar(escama, 0.25), { centro: [0, 0.02, 0], punta: 0.7 });
  return { piezas: t.piezas, pierna: 0.2 * (0.5 + edad / 2), ancho: 0.08, alto: 0.16, largo: 0.4 };
}

/** Algo más grande que una de verdad: si no, no se vería. */
function abeja(): Figura {
  const t = new Taller(), cuerpo = t.caja('tronco', -1, [0, 0.03, 0], [0.045, 0.045, 0.04], 0xf0b43c, { centro: [0, 0, 0] });
  t.caja('raya', cuerpo, [0, 0, 0.028], [0.048, 0.048, 0.018], 0x2b2230, { centro: [0, 0, 0] });
  t.caja('raya', cuerpo, [0, 0, 0.045], [0.04, 0.04, 0.02], 0xf0b43c, { centro: [0, 0, 0] });
  t.caja('cabeza', cuerpo, [0, 0, -0.03], [0.036, 0.036, 0.025], 0x2b2230, { centro: [0, 0, 0] });
  for (const lado of [1, -1]) t.caja(lado > 0 ? 'ala0' : 'ala1', cuerpo, [0.012 * lado, 0.022, 0], [0.004, 0.06, 0.035], 0xe8f1f5);
  return { piezas: t.piezas, pierna: 0.05, ancho: 0.1, alto: 0.08, largo: 0.1 };
}

const ANILLOS = 8;
function vibora(g: readonly number[]): Figura {
  const t = new Taller(), piel = aclarar(escala([0x7a6b4a, 0x8f5a42, 0x5f6e58], g[0]), (g[1] - 0.5) * 0.3);
  let antes = -1;
  for (let i = 0; i < ANILLOS; i++) {
    const gr = i === 0 ? 0.055 : 0.05 * (1 - Math.max(0, i - 3) * 0.17);
    antes = t.caja(`anillo${i}`, antes, i === 0 ? [0, 0.025, -0.3] : [0, 0, 0.088], [gr, gr * 0.85, 0.095], i % 2 ? aclarar(piel, -0.35) : piel, { centro: [0, 0, 0.045], punta: 0.8 });
    if (i === 0) {
      t.caja('cabeza', antes, [0, 0.008, 0], [0.07, 0.04, 0.08], aclarar(piel, -0.15), { centro: [0, 0, -0.03], punta: 0.8 });
      for (const lado of [1, -1]) t.caja('ojo', antes, [0.03 * lado, 0.02, -0.045], [0.014, 0.014, 0.014], 0xf2c14e, { centro: [0, 0, 0] });
      t.caja('lengua', antes, [0, 0, -0.07], [0.012, 0.005, 0.05], 0xc23b4a, { centro: [0, 0, -0.02] });
    }
  }
  return { piezas: t.piezas, pierna: 0.2, ancho: 0.15, alto: 0.06, largo: 0.75 };
}

// --- Útiles. El origen es por donde se agarran; el mango sube. ---

type Trozo = [en: Trio, caja: Trio, color: number, punta?: number, gira?: Trio];
const MADERA = 0x7c6242, CUERDA = 0xd8b070, SILEX = 0x7c7b78, CARNE = 0xb8504c, FUEGO = 0xfbb044;

export const UTILES: Record<string, Trozo[]> = {
  palo: [[[0, 0.12, 0], [0.035, 0.55, 0.035], MADERA, 0.8], [[0.03, 0.25, 0], [0.02, 0.1, 0.02], MADERA, 0.8, [0, 0, -0.8]]],
  piedra_mano: [[[0, 0, 0], [0.1, 0.09, 0.12], SILEX, 0.7]],
  hacha: [[[0, 0.14, 0], [0.035, 0.5, 0.035], MADERA], [[0, 0.34, -0.05], [0.04, 0.11, 0.17], SILEX, 1], [[0, 0.34, -0.14], [0.025, 0.17, 0.05], 0xa9a8a3, 1], [[0, 0.33, 0], [0.055, 0.07, 0.055], CUERDA]],
  pico: [[[0, 0.14, 0], [0.035, 0.52, 0.035], MADERA], [[0, 0.38, -0.12], [0.045, 0.05, 0.22], SILEX, 0.8, [-0.25, 0, 0]], [[0, 0.38, 0.12], [0.045, 0.05, 0.22], SILEX, 0.8, [0.25, 0, 0]], [[0, 0.37, 0], [0.055, 0.07, 0.055], CUERDA]],
  pala: [[[0, 0.16, 0], [0.035, 0.6, 0.035], MADERA], [[0, 0.52, 0], [0.15, 0.2, 0.03], SILEX, 0.7], [[0, 0.42, 0], [0.055, 0.05, 0.055], CUERDA]],
  lanza: [[[0, 0.2, 0], [0.03, 1.4, 0.03], MADERA], [[0, 0.97, 0], [0.06, 0.18, 0.025], SILEX, 0.25], [[0, 0.87, 0], [0.045, 0.06, 0.045], CUERDA]],
  mazo: [[[0, 0.12, 0], [0.035, 0.46, 0.035], MADERA], [[0, 0.36, 0], [0.12, 0.13, 0.2], 0x5d472f, 0.95], [[0, 0.36, 0], [0.13, 0.04, 0.12], CUERDA]],
  antorcha: [[[0, 0.1, 0], [0.04, 0.42, 0.04], MADERA], [[0, 0.32, 0], [0.065, 0.08, 0.065], 0x4a3340], [[0, 0.42, 0], [0.09, 0.15, 0.09], FUEGO, 0.45], [[0, 0.42, 0], [0.05, 0.2, 0.05], 0xfff0a0, 0.4]],
  cesta: [[[0, -0.12, 0], [0.24, 0.16, 0.2], 0xc79a5c, 1.2], [[0, -0.045, 0], [0.24, 0.03, 0.2], 0x74503f], [[0, 0, 0], [0.22, 0.025, 0.03], 0x85614e], [[0.105, -0.03, 0], [0.02, 0.08, 0.03], 0x85614e], [[-0.105, -0.03, 0], [0.02, 0.08, 0.03], 0x85614e]],
  huevo: [[[0, 0.045, 0], [0.075, 0.09, 0.075], 0xf0dfc4, 0.7], [[0, 0.04, 0], [0.09, 0.045, 0.09], 0xf0dfc4, 0.9], [[0.02, 0.06, -0.035], [0.02, 0.02, 0.015], 0xc99a7a]],
  carne: [[[0, 0.03, 0], [0.13, 0.07, 0.17], CARNE, 0.85], [[0, 0.05, 0.02], [0.05, 0.04, 0.09], 0xf0cdb8], [[0, 0.03, 0.12], [0.03, 0.03, 0.1], 0xf3e8cf]],
  carne_asada: [[[0, 0.03, 0], [0.13, 0.07, 0.17], 0x8a4b36, 0.85], [[0, 0.05, 0.02], [0.05, 0.04, 0.09], 0xc98a55], [[0, 0.03, 0.12], [0.03, 0.03, 0.1], 0xf3e8cf]],
  bayas: [[[0.03, 0.03, 0], [0.05, 0.05, 0.05], 0xb23a5a, 0.8], [[-0.03, 0.03, 0.015], [0.05, 0.05, 0.05], 0x8a2f5c, 0.8], [[0, 0.065, -0.005], [0.045, 0.045, 0.045], 0xd0506a, 0.8], [[0, 0.1, 0], [0.06, 0.015, 0.03], 0x6f9a52]],
  pescado: [[[0, 0.03, 0], [0.06, 0.09, 0.2], 0x7fa3ad, 0.6], [[0, 0.03, 0.13], [0.012, 0.11, 0.06], 0xa9c4c8, 1.2], [[0, 0.03, -0.11], [0.05, 0.06, 0.05], 0x5a7f8c]],
  cuenco: [[[0, 0.03, 0], [0.13, 0.07, 0.13], 0xb07c59, 1.4], [[0, 0.062, 0], [0.15, 0.012, 0.15], 0x3f9ea6]],
  piel: [[[0, 0.015, 0], [0.3, 0.03, 0.36], 0xa17257], [[0, 0.02, 0], [0.12, 0.03, 0.2], 0x7f5546]],
  abrigo: [[[0, 0.18, 0], [0.32, 0.36, 0.14], 0x7f5546, 1.15], [[0, 0.35, 0], [0.3, 0.07, 0.18], 0xe6d2b4], [[0, 0.02, 0], [0.33, 0.05, 0.17], 0xe6d2b4], [[0, 0.16, 0], [0.33, 0.04, 0.155], 0xd8b070]],
  trigo: [-0.03, 0, 0.03].flatMap((x): Trozo[] => [[[x, 0.08, 0], [0.012, 0.34, 0.012], 0xc4964d, 1, [0, 0, -x * 4]], [[x * 2.1, 0.28, 0], [0.03, 0.12, 0.03], 0xf4d983, 0.6]]),
  lana: [[[0, 0.06, 0], [0.2, 0.12, 0.18], 0xf1e6d6, 0.8], [[0.05, 0.11, 0.02], [0.1, 0.07, 0.1], 0xfff8ec, 0.8], [[-0.06, 0.09, -0.04], [0.09, 0.08, 0.1], 0xd8c6b0, 0.8]],
  pluma: [[[0, 0.12, 0], [0.012, 0.3, 0.012], 0xf3e8cf], [[0, 0.17, 0], [0.07, 0.17, 0.012], 0xc98a55, 0.5], [[0, 0.24, 0], [0.04, 0.05, 0.014], 0x8b4b3c, 0.5]],
  miel: [[[0, 0.05, 0], [0.13, 0.1, 0.13], 0xf0a93c, 0.8], [[0, 0.105, 0], [0.11, 0.02, 0.11], 0xffdc73], [[0.045, 0.02, -0.05], [0.03, 0.05, 0.04], 0xffc65c]],
  semillas: [[[0, 0.01, 0], [0.03, 0.02, 0.04], 0xdfb760], [[0.04, 0.01, 0.02], [0.03, 0.02, 0.03], 0xc4964d], [[-0.03, 0.01, 0.03], [0.03, 0.02, 0.03], 0xf4d983]],
};

function util(id: string): Figura {
  const t = new Taller();
  t.caja('util', -1, [0, 0, 0], [0.001, 0.001, 0.001], 0);
  let alto = 0;
  for (const [en, caja, color, punta = 1, gira] of UTILES[id]) {
    t.caja('trozo', 0, en, caja, color, { centro: [0, 0, 0], punta, gira });
    alto = Math.max(alto, en[1] + caja[1] / 2);
  }
  return { piezas: t.piezas, pierna: 1, ancho: 0.2, alto, largo: 0.2 };
}

// --- Todas ---

const ANIMALES = [...Object.keys(CUADRUPEDOS), ...Object.keys(AVES), 'pez', 'abeja', 'vibora'];
/** Qué figuras hay y qué significa cada uno de sus genes. */
export const GENES: Record<string, readonly string[]> = { persona: GENES_PERSONA, ...Object.fromEntries(ANIMALES.map((a) => [a, GENES_ANIMAL])) };
const MEDIOS = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5];

/** Tamaño respecto al adulto medio. */
export function talla(figura: string, edad: number, genes: readonly number[] = MEDIOS): number {
  if (!Object.hasOwn(GENES, figura)) return 1;
  const g = genes[figura === 'persona' ? 3 : 2] ?? 0.5;
  return (0.38 + 0.62 * edad) * (figura === 'persona' ? 0.92 + 0.16 * g : 0.85 + 0.3 * g);
}

/** Monta una figura. Falla si no existe. */
export function montar(figura: string, edad = 1, genes: readonly number[] = MEDIOS, oficio?: Oficio, color?: number): Figura {
  const g = MEDIOS.map((m, i) => genes[i] ?? m);
  if (figura === 'persona') return persona(g, edad, oficio, color);
  if (Object.hasOwn(CUADRUPEDOS, figura)) return cuadrupedo(CUADRUPEDOS[figura], g, edad);
  if (Object.hasOwn(AVES, figura)) return ave(AVES[figura], g, edad);
  if (figura === 'pez') return pez(g, edad);
  if (figura === 'abeja') return abeja();
  if (figura === 'vibora') return vibora(g);
  if (Object.hasOwn(UTILES, figura)) return util(figura);
  throw new Error(`No existe la figura «${figura}»`);
}

/** Metros que ocupa, para choques y para apuntar. */
export function medidas(figura: string, edad = 1, genes?: readonly number[]): { ancho: number; alto: number; largo: number } {
  if (!Object.hasOwn(GENES, figura) && !Object.hasOwn(UTILES, figura)) return { ancho: 0.17, alto: 0.17, largo: 0.17 }; // un bloque suelto
  const { ancho, alto, largo } = montar(figura, edad, genes), t = talla(figura, edad, genes);
  return { ancho: ancho * t, alto: alto * t, largo: largo * t };
}
