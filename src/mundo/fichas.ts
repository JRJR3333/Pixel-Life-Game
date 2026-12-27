// FICHAS DE BLOQUES. Para añadir uno: copia una ficha y cambia lo que haga falta.
// `hereda` copia otra ficha entera. `aspecto` es el nombre con el que Arte lo dibuja; si falta, es el del bloque.
import { type Bloque, Estado } from '../comun/puerta.ts';

export interface DatosBloque {
  hereda?: string;
  estado?: 'solido' | 'liquido' | 'gas';
  aspecto?: string;
}

const DATOS: Record<string, DatosBloque> = {
  hierba: { estado: 'solido' },
  tierra: { estado: 'solido' },
  arena: { estado: 'solido' },
  grava: { hereda: 'arena' },
  piedra: { estado: 'solido' },
  piedra_clara: { hereda: 'piedra' },
  piedra_oscura: { hereda: 'piedra' },
  nieve: { estado: 'solido' },
  roca_fondo: { hereda: 'piedra' },
  tronco: { estado: 'solido' },
  tronco_pino: { hereda: 'tronco' },
  hojas: { estado: 'solido' },
  hojas_claras: { hereda: 'hojas' },
  hojas_pino: { hereda: 'hojas' },
  agua: { estado: 'liquido' },
  lava: { estado: 'liquido' },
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
    return { id, estado: Estado[d.estado], aspecto: d.aspecto ?? id };
  });
}

export const AIRE = 0;
/** El número de un bloque es su puesto; el 0 es el aire. Puede cambiar entre versiones y no se guarda nunca. */
export const BLOQUES: readonly Bloque[] = [{ id: 'aire', estado: Estado.aire, aspecto: '' }, ...componer(DATOS)];

export function numeroDeBloque(id: string): number {
  const n = BLOQUES.findIndex((b) => b.id === id);
  if (n < 0) throw new Error(`No existe el bloque «${id}»`);
  return n;
}
