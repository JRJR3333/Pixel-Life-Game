// Qué cubo hay delante de la mira y en qué línea se colocan los que se ponen sin soltar. Solo números.
import { CUBO, Estado, type EstadoEn } from '../comun/puerta.ts';

/** Cubo del mundo, en cubos enteros. */
export interface Celda { x: number; y: number; z: number }
const EJES = ['x', 'y', 'z'] as const;

export interface Apuntado {
  cubo: Celda;
  /** El hueco pegado a la cara que se mira: donde iría un cubo nuevo. */
  hueco: Celda;
  /** Metros hasta él. */
  lejos: number;
}

export const igual = (a: Celda | null, b: Celda | null): boolean =>
  a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.z === b.z);

/**
 * Primer sólido en línea recta desde `origen` (metros) hacia `direccion` (de largo 1), a `max` metros o menos.
 * Líquidos y gases no cuentan. Lo que aún no ha cargado corta la vista. `ignora`: cubos que se tratan como aire.
 */
export function apuntar(estadoEn: EstadoEn, origen: Celda, direccion: Celda, max: number, ignora?: (c: Celda) => boolean): Apuntado | null {
  const c = { x: 0, y: 0, z: 0 }, sentido = { x: 0, y: 0, z: 0 };
  const falta = { x: 0, y: 0, z: 0 }, cada = { x: 0, y: 0, z: 0 }; // metros hasta la próxima cara y entre caras
  for (const e of EJES) {
    const o = origen[e] / CUBO, d = direccion[e];
    c[e] = Math.floor(o);
    sentido[e] = Math.sign(d);
    cada[e] = d ? CUBO / Math.abs(d) : Infinity;
    falta[e] = d ? (d > 0 ? c[e] + 1 - o : o - c[e]) * cada[e] : Infinity;
  }
  let lejos = 0, hueco: Celda | null = null; // si se empieza dentro de un cubo no hay cara
  for (;;) {
    const s = estadoEn(c.x, c.y, c.z);
    if (s === Estado.sinCargar) return null;
    if (s === Estado.solido && !ignora?.(c)) return hueco && { cubo: { ...c }, hueco, lejos };
    const e = falta.x < falta.y ? (falta.x < falta.z ? 'x' : 'z') : falta.y < falta.z ? 'y' : 'z';
    if (falta[e] > max) return null;
    lejos = falta[e];
    hueco = { ...c };
    c[e] += sentido[e];
    falta[e] += cada[e];
  }
}

/** ¿Se llega a un líquido antes que a un sólido? Devuelve su cubo. */
export function apuntarLiquido(estadoEn: EstadoEn, origen: Celda, direccion: Celda, max: number): Celda | null {
  const a = apuntar((x, y, z) => { const s = estadoEn(x, y, z); return s === Estado.liquido ? Estado.solido : s; }, origen, direccion, max);
  return a && estadoEn(a.cubo.x, a.cubo.y, a.cubo.z) === Estado.liquido ? a.cubo : null;
}

/** Lo que se coloca sin soltar el botón: una línea recta que sale del primer cubo. */
export class Linea {
  private readonly puestos: Celda[] = [];
  private eje: (typeof EJES)[number] | null = null;

  tiene(c: Celda): boolean { return this.puestos.some((p) => igual(p, c)); }

  /** Dónde toca poner ahora si se está mirando a `mira`; null si aún no toca. */
  siguiente(mira: Celda): Celda | null {
    const primero = this.puestos[0], ultimo = this.puestos.at(-1);
    if (!primero || !ultimo) return mira;
    // El segundo cubo decide la dirección: aquella en la que más se ha movido la mira.
    const eje = this.eje ?? EJES.reduce((a, b) => (Math.abs(mira[b] - primero[b]) > Math.abs(mira[a] - primero[a]) ? b : a));
    const d = Math.sign(mira[eje] - ultimo[eje]);
    if (!d) return null;
    const c = { ...ultimo, [eje]: ultimo[eje] + d };
    return this.tiene(c) ? null : c;
  }

  anotar(c: Celda): void {
    const primero = this.puestos[0];
    if (primero && !this.eje) this.eje = EJES.find((e) => c[e] !== primero[e]) ?? null;
    this.puestos.push(c);
  }
}
