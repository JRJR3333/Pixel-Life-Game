// Dónde está el suelo en cualquier columna del mundo, también donde no se ha cargado.
import { MUNDO, type Generador } from '../comun/puerta.ts';

const LADO = 16, MAX_CUADROS = 256, VUELTA = MUNDO.lado - 1;

/**
 * Primer cubo libre sobre el suelo, sin árboles ni agua y contando lo construido.
 * bloqueEn: número de bloque, o -1 si no ha llegado. cambioEn: lo cambiado ahí, si se ha cambiado. solido: por número de bloque.
 */
export function crearSuelo(
  gen: Pick<Generador, 'relieve'>, bloqueEn: (x: number, y: number, z: number) => number,
  cambioEn: (x: number, y: number, z: number) => number | undefined, solido: readonly boolean[],
): (x: number, z: number) => number {
  // El de la semilla no cambia: se guarda por cuadros, porque quien pregunta suele moverse cerca.
  const cuadros = new Map<number, Int16Array>();
  const bloques = new Uint16Array(LADO * LADO), agua = new Int16Array(LADO * LADO);
  const deSemilla = (x: number, z: number): number => {
    const clave = (x >> 4) + (z >> 4) * (MUNDO.lado / LADO);
    let c = cuadros.get(clave);
    if (!c) {
      c = new Int16Array(LADO * LADO);
      gen.relieve(x & ~15, z & ~15, 1, LADO, false, c, bloques, agua);
      if (cuadros.size >= MAX_CUADROS) cuadros.delete(cuadros.keys().next().value!);
      cuadros.set(clave, c);
    }
    return c[(x & 15) + LADO * (z & 15)];
  };
  return (x, z) => {
    x = Math.floor(x) & VUELTA; z = Math.floor(z) & VUELTA;
    let y = deSemilla(x, z);
    const vacio = (b: number) => b >= 0 && !solido[b];
    while (y > 1 && vacio(cambioEn(x, y - 1, z) ?? bloqueEn(x, y - 1, z))) y--;
    // Hacia arriba solo cuenta lo puesto que toca el suelo: ni copas ni techos.
    while (y < MUNDO.alto && solido[cambioEn(x, y, z) ?? 0]) y++;
    return y;
  };
}
