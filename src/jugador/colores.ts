// Color de cada bloque para el mapa y la mochila. Lo decide Arte.
import { aspectoDe } from '../arte/puerta.ts';
import { Estado } from '../comun/puerta.ts';
import { BLOQUES } from '../mundo/puerta.ts';
import type { Colores } from './mapa.ts';

export function coloresDeBloques(): Colores {
  const bloques = BLOQUES.map((b) => {
    if (b.estado === Estado.aire) return 0;
    const c = aspectoDe(b.aspecto).colorMapa;
    return typeof c === 'number' ? c : parseInt(c.slice(1), 16);
  });
  return { bloques, agua: bloques[BLOQUES.findIndex((b) => b.id === 'agua')] };
}
