// Lluvia y temperatura del aire. Salen del tiempo de juego y de la semilla: no hay nada que guardar.
import { CLIMA, TEMPERATURA } from './ajustes.ts';
import { MAR } from './medidas.ts';
import { azar, numeroDe, suave } from './ruido.ts';

/** De 0 a 1. En la primera racha de la partida nunca llueve. */
export function lluviaEn(segundos: number, semilla: string): number {
  const racha = Math.floor(segundos / CLIMA.cada), sal = numeroDe(semilla) + 900;
  const llueve = (k: number) => (k > 0 && azar(k, 0, sal) / 4294967296 < CLIMA.lluvia ? 1 : 0);
  return llueve(racha - 1) + (llueve(racha) - llueve(racha - 1)) * suave(0, 0.15, segundos / CLIMA.cada - racha);
}

/** Grados del aire a esa altura, sin contar fuego ni lava. */
export const aireA = (y: number, luz: number, lluvia: number): number =>
  TEMPERATURA.base - (y - MAR) / TEMPERATURA.cubosPorGrado - TEMPERATURA.noche * (1 - luz) - CLIMA.enfria * lluvia;
