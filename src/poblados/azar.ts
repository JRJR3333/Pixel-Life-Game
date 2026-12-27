// Azar repetible: con los mismos números sale siempre lo mismo.

/** Entero de 32 bits a partir de otros enteros. */
export function revolver(...n: number[]): number {
  let h = 0x9e3779b9;
  for (const v of n) {
    h = Math.imul(h ^ v, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return h >>> 0;
}

export function numeroDe(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Devuelve de 0 a 1, sin llegar a 1. */
export type Dado = () => number;

export function crearDado(semilla: number): Dado {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uno cualquiera de la lista. */
export const uno = <T>(lista: readonly T[], dado: Dado): T => lista[Math.floor(dado() * lista.length)];

/** Elige un puesto de la lista según su peso; -1 si no pesa ninguno. */
export function sortear(pesos: readonly number[], dado: Dado): number {
  let r = dado() * pesos.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pesos.length; i++) if (pesos[i] > 0 && (r -= pesos[i]) < 0) return i;
  for (let i = pesos.length - 1; i >= 0; i--) if (pesos[i] > 0) return i;
  return -1;
}
