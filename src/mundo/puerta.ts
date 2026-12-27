// Puerta del área 2: es lo único que las demás áreas usan de esta carpeta. No usa la página: sirve en un hilo aparte.
import type { Generador } from '../comun/puerta.ts';
import { GeneradorTerreno } from './generador.ts';

export { BLOQUES } from './fichas.ts';
export { VERSION_GENERADOR } from './ajustes.ts';

export const crearGenerador = (semilla: string): Generador => new GeneradorTerreno(semilla);
