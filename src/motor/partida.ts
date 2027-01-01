// Lo que cada parte del juego quiere conservar, en el navegador. Lo construido va aparte, en guardado.ts.
import { abrirBase, esperar } from './bases.ts';

export const abrirPartes = () => abrirBase('pixel-life-game-partida', 'partes');

export type Guardadas = Record<string, unknown>;
export interface Partida {
  guardadas: Guardadas;
  /** Se resuelve cuando está escrito. Si falla, lo dice en la consola y sigue. */
  guardar(partes: Guardadas): Promise<void>;
}

/** Sin navegador que guarde, o si tarda, se juega igual pero no se conserva. */
export const partidaSinGuardar = (): Partida => ({ guardadas: {}, async guardar() {} });

/** mundo: la clave con la que se guarda. */
export async function abrirPartida(mundo: string): Promise<Partida> {
  const base = await abrirPartes(), guardadas: unknown = await esperar(base.leer().get(mundo));
  return {
    guardadas: guardadas && typeof guardadas === 'object' ? guardadas as Guardadas : {},
    guardar(partes) {
      const t = base.escribir();
      t.tabla.put(partes, mundo);
      t.ya(); // sin esperar: la página puede estar cerrándose
      return t.fin.catch((error) => { console.error('No se ha podido guardar la partida', error); });
    },
  };
}
