// Puerta del área 2: es lo único que las demás áreas usan de esta carpeta. No usa la página: sirve en un hilo aparte.
import type { Generador, Punto } from '../comun/puerta.ts';
import { GeneradorTerreno } from './generador.ts';
import { Relieve } from './relieve.ts';
import { numeroDe } from './ruido.ts';

export { BLOQUES } from './fichas.ts';
export { VERSION_GENERADOR } from './ajustes.ts';

export const crearGenerador = (semilla: string): Generador => new GeneradorTerreno(semilla);
export { crearMateria } from './materia.ts';

/** Centros de los llanos reservados para los poblados, en cubos; `y` es el primer cubo libre. */
export function llanosDe(semilla: string): Punto[] {
  const forma = new Relieve(numeroDe(semilla));
  return forma.llanos.map(({ x, z }) => ({ x, y: forma.altura(x, z), z }));
}
