// Lo construido, guardado en el navegador. Se guardan ids de bloque, no números: los números cambian entre versiones.
import type { Bloque } from '../comun/puerta.ts';
import type { Cambios } from './cambios.ts';

const BASE = 'pixel-life-game', TABLA = 'cambios';
const ESPERA = 500; // ms: como mucho un guardado en este tiempo

/** Una zona cambiada. `valores` apunta a `nombres`, con un byte si caben: las partidas de antes llevan dos. */
export interface ZonaGuardada { indices: Uint16Array; valores: Uint8Array | Uint16Array; nombres: string[] }

export function empaquetar(zona: ReadonlyMap<number, number>, bloques: readonly Bloque[], perdidos?: ReadonlyMap<number, string>): ZonaGuardada {
  const nombres: string[] = [], puesto = new Map<string, number>();
  const indices = new Uint16Array(zona.size + (perdidos?.size ?? 0)), valores = new Uint16Array(indices.length);
  let n = 0;
  const meter = (i: number, id: string) => {
    if (!puesto.has(id)) puesto.set(id, nombres.push(id) - 1);
    indices[n] = i;
    valores[n++] = puesto.get(id)!;
  };
  for (const [i, b] of zona) meter(i, bloques[b].id);
  for (const [i, id] of perdidos ?? []) meter(i, id);
  return { indices: indices.slice(0, n), valores: nombres.length > 256 ? valores.slice(0, n) : Uint8Array.from(valores.subarray(0, n)), nombres };
}

/** perdidos: los que ya no tienen ficha. No se ponen, pero se conservan al volver a guardar. */
export function desempaquetar(z: ZonaGuardada, bloques: readonly Bloque[]): { zona: Map<number, number>; perdidos: Map<number, string> } {
  const numeros = z.nombres.map((id) => bloques.findIndex((b) => b.id === id));
  const zona = new Map<number, number>(), perdidos = new Map<number, string>();
  z.indices.forEach((i, k) => {
    const b = numeros[z.valores[k]];
    if (b < 0) perdidos.set(i, z.nombres[z.valores[k]]); else zona.set(i, b);
  });
  return { zona, perdidos };
}

const esperar = <T>(p: IDBRequest<T>) => new Promise<T>((si, no) => { p.onsuccess = () => si(p.result); p.onerror = () => no(p.error); });

/**
 * Carga en `cambios` lo guardado de este mundo y, desde entonces, guarda cada zona que se toque.
 * mundo: semilla y versión del generador; otra versión es otro mundo, y lo de la anterior no se borra.
 * hasta: si se corta antes de terminar de cargar, no se guarda nada en esta sesión.
 */
export async function abrirGuardado(mundo: string, cambios: Cambios, bloques: readonly Bloque[], hasta: AbortSignal): Promise<void> {
  const abrir = indexedDB.open(BASE, 1);
  abrir.onupgradeneeded = () => abrir.result.createObjectStore(TABLA);
  const base = await esperar(abrir);
  // Claves: [mundo, columna, altura de zona].
  const rango = IDBKeyRange.bound([mundo], [mundo, []]);
  const tabla = base.transaction(TABLA).objectStore(TABLA);
  const [claves, zonas] = await Promise.all([esperar(tabla.getAllKeys(rango)), esperar(tabla.getAll(rango))]);
  hasta.throwIfAborted(); // ya se está jugando sin esto: no se mezcla
  const perdidos = new Map<string, Map<number, string>>();
  claves.forEach((c, i) => {
    const [, clave, zy] = c as [string, number, number], d = desempaquetar(zonas[i], bloques);
    cambios.cargar(clave, zy, d.zona);
    if (d.perdidos.size) perdidos.set(`${clave},${zy}`, d.perdidos);
  });

  let reloj = 0;
  const guardar = () => {
    clearTimeout(reloj);
    reloj = 0;
    const tocadas = cambios.sacarTocadas();
    if (!tocadas.length) return;
    const t = base.transaction(TABLA, 'readwrite'), donde = t.objectStore(TABLA);
    for (const { clave, zy, zona } of tocadas) {
      const p = perdidos.get(`${clave},${zy}`);
      for (const i of zona.keys()) p?.delete(i);
      donde.put(empaquetar(zona, bloques, p), [mundo, clave, zy]);
    }
    t.commit(); // sin esperar: la página puede estar cerrándose
    t.onerror = t.onabort = () => { console.error('No se ha podido guardar', t.error); };
  };
  cambios.alTocar = () => { reloj ||= window.setTimeout(guardar, ESPERA); };
  // En el móvil la página puede cerrarse sin avisar: se guarda en cuanto se oculta.
  document.addEventListener('visibilitychange', () => { if (document.hidden) guardar(); });
  addEventListener('pagehide', guardar);
  void navigator.storage?.persist?.();
}
