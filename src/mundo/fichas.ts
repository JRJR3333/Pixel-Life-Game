// FICHAS DE BLOQUES. Para añadir uno: copia una ficha y cambia lo que haga falta.
// `hereda` copia otra ficha entera. `golpes`: de 1 a 200 a mano, o null si no se puede romper.
// `suelta`: bloque que deja al romperse, o null si no deja nada; si falta, se suelta a sí mismo.
// `aspecto` es el nombre con el que Arte lo dibuja; si falta, es el del bloque.
import { type Bloque, Estado } from '../comun/puerta.ts';

export interface DatosBloque {
  hereda?: string;
  estado?: 'solido' | 'liquido' | 'gas';
  aspecto?: string;
  golpes?: number | null;
  suelta?: string | null;
}

const DATOS: Record<string, DatosBloque> = {
  hierba: { hereda: 'tierra', suelta: 'tierra' },
  tierra: { estado: 'solido', golpes: 2 },
  arena: { estado: 'solido', golpes: 1 },
  grava: { hereda: 'arena' },
  piedra: { estado: 'solido', golpes: 12 },
  piedra_clara: { hereda: 'piedra' },
  piedra_oscura: { hereda: 'piedra' },
  nieve: { estado: 'solido', golpes: 1 },
  roca_fondo: { hereda: 'piedra', golpes: null },
  tronco: { estado: 'solido', golpes: 6 },
  tronco_pino: { hereda: 'tronco' },
  hojas: { estado: 'solido', golpes: 1 },
  hojas_claras: { hereda: 'hojas' },
  hojas_pino: { hereda: 'hojas' },
  agua: { estado: 'liquido', golpes: null },
  lava: { estado: 'liquido', golpes: null },
};

/** Completa las fichas y rechaza las que tienen errores, nombrando la ficha y el campo. */
export function componer(datos: Record<string, DatosBloque>): Bloque[] {
  const resolver = (id: string, vistos: string[]): DatosBloque => {
    const d = Object.hasOwn(datos, id) ? datos[id] : undefined;
    if (!d) throw new Error(`${vistos.at(-1)}.hereda: no existe la ficha «${id}»`);
    if (vistos.includes(id)) throw new Error(`${id}.hereda: herencia en círculo (${[...vistos, id].join(' → ')})`);
    if (!d.hereda) return d;
    // El aspecto no se hereda: cada bloque tiene el suyo mientras no diga otro.
    return { ...resolver(d.hereda, [...vistos, id]), aspecto: undefined, ...d };
  };
  return Object.keys(datos).map((id) => {
    const d = resolver(id, []);
    if (d.estado !== 'solido' && d.estado !== 'liquido' && d.estado !== 'gas') throw new Error(`${id}.estado: «${d.estado}» no vale`);
    const { golpes } = d;
    if (golpes === undefined) throw new Error(`${id}.golpes: falta; pon null si no se puede romper`);
    if (golpes !== null && !(Number.isInteger(golpes) && golpes >= 1 && golpes <= 200)) throw new Error(`${id}.golpes: ${golpes} no está entre 1 y 200`);
    if (d.suelta && !Object.hasOwn(datos, d.suelta)) throw new Error(`${id}.suelta: no existe la ficha «${d.suelta}»`);
    const suelta = golpes === null ? null : d.suelta === undefined ? id : d.suelta;
    return { id, estado: Estado[d.estado], aspecto: d.aspecto ?? id, golpes, suelta };
  });
}

export const AIRE = 0;
/** El número de un bloque es su puesto; el 0 es el aire. Puede cambiar entre versiones y no se guarda nunca. */
export const BLOQUES: readonly Bloque[] = [{ id: 'aire', estado: Estado.aire, aspecto: '', golpes: null, suelta: null }, ...componer(DATOS)];

export function numeroDeBloque(id: string): number {
  const n = BLOQUES.findIndex((b) => b.id === id);
  if (n < 0) throw new Error(`No existe el bloque «${id}»`);
  return n;
}
