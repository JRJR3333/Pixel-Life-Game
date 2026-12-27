// Lo que cada parte del juego quiere conservar, en el navegador. Lo construido va aparte, en guardado.ts.
const BASE = 'pixel-life-game-partida', TABLA = 'partes';

export type Guardadas = Record<string, unknown>;
export interface Partida { guardadas: Guardadas; guardar(partes: Guardadas): void }

/** Sin navegador que guarde, o si tarda, se juega igual pero no se conserva. */
export const partidaSinGuardar = (): Partida => ({ guardadas: {}, guardar() {} });

const esperar = <T>(p: IDBRequest<T>) => new Promise<T>((si, no) => { p.onsuccess = () => si(p.result); p.onerror = () => no(p.error); });

/** mundo: semilla y versión del generador. */
export async function abrirPartida(mundo: string): Promise<Partida> {
  const abrir = indexedDB.open(BASE, 1);
  abrir.onupgradeneeded = () => abrir.result.createObjectStore(TABLA);
  const base = await esperar(abrir);
  const guardadas: unknown = await esperar(base.transaction(TABLA).objectStore(TABLA).get(mundo));
  return {
    guardadas: guardadas && typeof guardadas === 'object' ? guardadas as Guardadas : {},
    guardar(partes) {
      const t = base.transaction(TABLA, 'readwrite');
      t.objectStore(TABLA).put(partes, mundo);
      t.commit(); // sin esperar: la página puede estar cerrándose
      t.onerror = t.onabort = () => { console.error('No se ha podido guardar la partida', t.error); };
    },
  };
}
