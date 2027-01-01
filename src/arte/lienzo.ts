// Medidas de las texturas y azar que se repite siempre igual.

/** Puntos de lado de una textura. Cubre CUBOS_POR_DIBUJO × CUBOS_POR_DIBUJO cubos. */
export const PUNTOS = 64;
export const CUBOS_POR_DIBUJO = 4;

export type Azar = () => number;
/** Azar que se repite siempre igual para el mismo nombre. */
export function azarDe(nombre: string): Azar {
  let s = 2166136261;
  for (const letra of nombre) s = Math.imul(s ^ letra.charCodeAt(0), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Lo que se sale por un lado entra por el otro. */
export const dentro = (v: number): number => ((v % PUNTOS) + PUNTOS) % PUNTOS;
