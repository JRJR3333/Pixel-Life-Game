// Lo que comparten todas las áreas. Lo mantiene el área 1.

/** Lado de un cubo, en metros. 1 unidad de Three.js = 1 metro. Fijo: cambiarlo invalida las partidas. */
export const CUBO = 0.25;

/** Qué hay en un cubo, visto por las reglas. */
export const Estado = {
  aire: 0,
  solido: 1,
  liquido: 2,
  gas: 3,
  /** La zona aún no ha llegado. Se trata como sólido, para no caer por ella. */
  sinCargar: 4,
} as const;
export type Estado = (typeof Estado)[keyof typeof Estado];

/** Coordenadas de cubo enteras. Quien responde aplica la vuelta del mundo. */
export type EstadoEn = (x: number, y: number, z: number) => Estado;

/** Metros. */
export interface Punto { x: number; y: number; z: number }

/** Datos que un área enseña en la pantalla de medidas. */
export type Datos = Record<string, string | number>;

/** Resto siempre positivo: devuelve un valor en [0, lado). */
export const envolver = (valor: number, lado: number): number => ((valor % lado) + lado) % lado;

/** Copia de `valor` más cercana a `cerca` en un mundo que da la vuelta cada `lado`. */
export const copiaCercana = (valor: number, cerca: number, lado: number): number =>
  valor + Math.round((cerca - valor) / lado) * lado;
