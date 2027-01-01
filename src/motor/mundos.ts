// Los mundos guardados: la lista, y crear, copiar, borrar y pasar a un archivo. Abrirlos es de arranque.ts.
// La clave con la que se guarda lo de cada uno (guardado.ts y partida.ts) es su id.
import { MODOS, MUNDO, type Modo, type Mundo, type Mundos } from '../comun/puerta.ts';
import { abrirBase, esperar } from './bases.ts';
import { abrirCambios, deMundo, type ZonaGuardada } from './guardado.ts';
import { abrirPartes, type Guardadas } from './partida.ts';

/** El de antes de que hubiera varios. Su clave no cambia nunca: con ella está guardado lo que se construyó. */
export const PRIMERO = { id: 'pixel-life/1', semilla: 'pixel-life', version: 1 } as const;
const abrirLista = () => abrirBase('pixel-life-game-mundos', 'mundos');

/** version: la del generador con la que nació; con otra saldría otro terreno. */
export type Ficha = Omit<Mundo, 'ajeno'> & { version: number };
const LARGO = 40; // letras del nombre y de la semilla

const limpio = (t: unknown, si_no: string) => (typeof t === 'string' ? t.replace(/\s+/g, ' ').trim().slice(0, LARGO) : '') || si_no;
const modoDe = (m: unknown): Modo => (MODOS.includes(m as Modo) ? m as Modo : 'supervivencia');
const alAzar = () => String(crypto.getRandomValues(new Uint32Array(1))[0]);

// --- Archivo ---

const FORMATO = 'pixel-life-mundo';
const MAX_BYTES = 256 * 2 ** 20; // ya descomprimido
const POR_ZONA = 32 ** 3, MAX_ZONAS = (MUNDO.lado / 32) ** 2;
type Zonas = [columna: number, zy: number, zona: ZonaGuardada][];
export interface Contenido { ficha: Pick<Ficha, 'nombre' | 'semilla' | 'modo' | 'era' | 'creado' | 'version'>; partida: Guardadas; zonas: Zonas }

export function aArchivo({ ficha, partida, zonas }: Contenido): Promise<Blob> {
  const { nombre, semilla, modo, era, creado, version } = ficha;
  const texto = JSON.stringify({
    formato: FORMATO, ficha: { nombre, semilla, modo, era, creado, version }, partida,
    zonas: zonas.map(([c, zy, z]) => [c, zy, z.nombres, [...z.indices], [...z.valores]]),
  });
  return new Response(new Blob([texto]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
}

const entero = (n: unknown, hasta: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < hasta;
const lista = (v: unknown, hasta: number): v is unknown[] => Array.isArray(v) && v.length <= hasta;
function exigir(bien: boolean): asserts bien { if (!bien) throw new Error('Ese archivo no es un mundo de Pixel Life, o está dañado.'); }

/** El archivo puede venir de cualquiera: no se guarda nada que no tenga la forma exacta. */
export async function deArchivo(archivo: Blob): Promise<Contenido> {
  let d: Record<string, unknown>;
  try {
    const lector = archivo.stream().pipeThrough(new DecompressionStream('gzip')).getReader(), partes: Uint8Array<ArrayBuffer>[] = [];
    for (let bytes = 0; ;) {
      const { done, value } = await lector.read();
      if (done) break;
      partes.push(value as Uint8Array<ArrayBuffer>);
      if ((bytes += value.length) > MAX_BYTES) { void lector.cancel(); throw new Error('Demasiado grande'); }
    }
    d = JSON.parse(await new Blob(partes).text(), (k, v) => (k === '__proto__' ? undefined : v));
  } catch { d = {}; }
  exigir(d?.formato === FORMATO && !!d.ficha && typeof d.ficha === 'object' && !!d.partida && typeof d.partida === 'object' && !Array.isArray(d.partida) && lista(d.zonas, MAX_ZONAS));
  const f = d.ficha as Record<string, unknown>;
  exigir(typeof f.semilla === 'string' && f.semilla !== '' && f.semilla.length <= LARGO && entero(f.version, 1e6));
  const zonas = d.zonas.map((z): Zonas[number] => {
    exigir(lista(z, 5) && z.length === 5);
    const [c, zy, nombres, indices, valores] = z;
    exigir(entero(c, 2 ** 32) && entero(zy, MUNDO.alto / 32) && lista(nombres, POR_ZONA) && lista(indices, POR_ZONA) && lista(valores, POR_ZONA));
    exigir(indices.length === valores.length && nombres.every((n) => typeof n === 'string' && n.length <= 64));
    exigir(indices.every((i) => entero(i, POR_ZONA)) && valores.every((v) => entero(v, nombres.length)));
    const Lista = nombres.length > 256 ? Uint16Array : Uint8Array;
    return [c, zy, { nombres: nombres as string[], indices: Uint16Array.from(indices as number[]), valores: Lista.from(valores as number[]) }];
  });
  return {
    ficha: {
      nombre: limpio(f.nombre, 'Mundo traído'), semilla: f.semilla, modo: modoDe(f.modo), era: typeof f.era === 'string' ? f.era.slice(0, LARGO) : '',
      creado: Number.isFinite(f.creado) ? f.creado as number : Date.now(), version: f.version,
    },
    partida: d.partida as Guardadas, zonas,
  };
}

// --- Guardados en el navegador ---

export interface Registro extends Omit<Mundos, 'abrir'> {
  /** La ficha de un mundo que se puede abrir; si no se puede, falla y dice por qué. */
  paraAbrir(id: string): Promise<Ficha>;
  /** Cambia lo que se sabe de él. No falla: si no se puede guardar, lo dice en la consola. */
  anotar(id: string, que: Partial<Pick<Ficha, 'visto' | 'era' | 'foto'>>): Promise<void>;
}

export function crearRegistro(version: number): Registro {
  const fuera = ({ version: v, ...m }: Ficha): Mundo => ({ ...m, ajeno: v !== version });

  /** Lo construido y la partida de un mundo. */
  async function leer(id: string): Promise<Pick<Contenido, 'partida' | 'zonas'>> {
    const [cambios, partes] = await Promise.all([abrirCambios(), abrirPartes()]), t = cambios.leer();
    const [claves, zonas, partida] = await Promise.all([
      esperar(t.getAllKeys(deMundo(id))), esperar(t.getAll(deMundo(id))), esperar(partes.leer().get(id)),
    ]);
    return { partida: partida ?? {}, zonas: claves.map((c, i) => [(c as [string, number, number])[1], (c as [string, number, number])[2], zonas[i]]) };
  }
  async function vaciar(id: string): Promise<void> {
    const c = (await abrirCambios()).escribir(), p = (await abrirPartes()).escribir();
    c.tabla.delete(deMundo(id));
    p.tabla.delete(id);
    await Promise.all([c.fin, p.fin]);
  }
  async function anotarFicha(f: Ficha): Promise<void> {
    const l = (await abrirLista()).escribir();
    l.tabla.put(f, f.id);
    await l.fin;
  }
  /** La ficha va la última: si algo se corta a medias, el mundo no llega a la lista. */
  async function estrenar(datos: Omit<Ficha, 'id' | 'visto'>, { partida, zonas }: Pick<Contenido, 'partida' | 'zonas'>): Promise<Mundo> {
    const f: Ficha = { ...datos, id: crypto.randomUUID(), visto: Date.now() };
    try {
      const c = (await abrirCambios()).escribir(), p = (await abrirPartes()).escribir();
      for (const [columna, zy, z] of zonas) c.tabla.put(z, [f.id, columna, zy]);
      if (Object.keys(partida).length) p.tabla.put(partida, f.id);
      await Promise.all([c.fin, p.fin]);
      await anotarFicha(f);
    } catch (error) {
      await vaciar(f.id).catch(() => {});
      console.error(error);
      throw new Error('No se ha podido guardar el mundo. Puede que no quede sitio en el navegador.');
    }
    return fuera(f);
  }
  /** El primer mundo es de antes de la lista: entra en ella si tiene algo guardado. */
  async function adoptar(): Promise<void> {
    if (await esperar((await abrirLista()).leer().getKey(PRIMERO.id))) return;
    const [hayCambios, hayPartida] = await Promise.all([
      esperar((await abrirCambios()).leer().count(deMundo(PRIMERO.id))), esperar((await abrirPartes()).leer().count(PRIMERO.id)),
    ]);
    if (!hayCambios && !hayPartida) return;
    const ahora = Date.now();
    await anotarFicha({ ...PRIMERO, nombre: 'Mi mundo', modo: 'supervivencia', era: '', creado: ahora, visto: ahora });
  }
  async function ficha(id: string): Promise<Ficha> {
    await adoptar();
    const f: Ficha | undefined = await esperar((await abrirLista()).leer().get(id));
    if (!f) throw new Error('Ese mundo ya no está.');
    return f;
  }
  async function cambiar(id: string, que: Partial<Ficha>): Promise<void> { await anotarFicha({ ...await ficha(id), ...que }); }

  return {
    async lista() {
      await adoptar();
      const todas: Ficha[] = await esperar((await abrirLista()).leer().getAll());
      return todas.sort((a, b) => b.visto - a.visto).map(fuera);
    },
    crear: ({ nombre, semilla, modo }) => estrenar(
      { nombre: limpio(nombre, 'Mundo nuevo'), semilla: limpio(semilla, alAzar()), modo: modoDe(modo), era: '', creado: Date.now(), version },
      { partida: {}, zonas: [] },
    ),
    async renombrar(id, nombre) { await cambiar(id, { nombre: limpio(nombre, 'Mundo nuevo') }); },
    async duplicar(id) {
      const f = await ficha(id), copia = ' (copia)';
      return estrenar({ ...f, nombre: f.nombre.slice(0, LARGO - copia.length) + copia, creado: Date.now() }, await leer(id));
    },
    async borrar(id) {
      // Primero de la lista: si se corta a medias, no queda un mundo vacío con su nombre.
      const l = (await abrirLista()).escribir();
      l.tabla.delete(id);
      await l.fin;
      await vaciar(id);
    },
    async sacar(id) { return aArchivo({ ficha: await ficha(id), ...await leer(id) }); },
    async meter(archivo) { const { ficha: f, ...resto } = await deArchivo(archivo); return estrenar(f, resto); },
    async paraAbrir(id) {
      const f = await ficha(id);
      if (f.version !== version) throw new Error('Este mundo es de otra versión del juego y aquí no se puede abrir.');
      return f;
    },
    anotar: (id, que) => cambiar(id, que).catch((error) => { console.error('No se ha podido anotar el mundo', error); }),
  };
}
