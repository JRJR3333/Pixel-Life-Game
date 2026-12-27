// Lo que se hereda. Cada gen va de 0 a 1 y 0,5 es lo normal en su especie.
import type { Dado } from './azar.ts';

/** Los primeros son de aspecto: qué significa cada uno lo dice Arte en su lista GENES. */
export const DE_ASPECTO = 6;
/** Los de después ya se heredan y se guardan, pero nacen todos iguales hasta que Juan quiera usarlos: basta con subir su `reparto`. */
export const DE_CUERPO = {
  velocidad: { puesto: 6, reparto: 0, margen: 0.2 },
  vida: { puesto: 7, reparto: 0, margen: 0.3 },
  fuerza: { puesto: 8, reparto: 0, margen: 0.3 },
  caracter: { puesto: 9, reparto: 0, margen: 0.5 },
};
const CUANTOS = 10;
const NORMAL = 0.5;
/** Lo que puede variar un hijo respecto al padre del que toma el gen. */
const CAMBIO = 0.08;

export type Genes = number[];

const reparto = (i: number) => (i < DE_ASPECTO ? 1 : Object.values(DE_CUERPO).find((g) => g.puesto === i)!.reparto);
const montar = (valor: (i: number) => number): Genes =>
  Array.from({ length: CUANTOS }, (_, i) => Math.round(Math.min(1, Math.max(0, valor(i))) * 100) / 100);

export const alAzar = (dado: Dado): Genes => montar((i) => NORMAL + (dado() - 0.5) * reparto(i));

/** Cada gen sale de uno de los dos padres, con un cambio pequeño. */
export const heredar = (a: Genes, b: Genes, dado: Dado): Genes =>
  montar((i) => (dado() < 0.5 ? a : b)[i] + (dado() * 2 - 1) * CAMBIO * reparto(i));

/** Lo que multiplica un gen de cuerpo: nunca baja de la mitad ni pasa del 150 % de lo normal. */
export const factor = (genes: Genes, cual: keyof typeof DE_CUERPO): number =>
  1 + (genes[DE_CUERPO[cual].puesto] * 2 - 1) * Math.min(0.5, DE_CUERPO[cual].margen);

export const repasar = (v: unknown): Genes =>
  montar((i) => (Array.isArray(v) && Number.isFinite(v[i]) ? v[i] : NORMAL));
