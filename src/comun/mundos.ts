// Varios mundos guardados: lo que Motor da a la pantalla de inicio de Jugador.

export type Modo = 'supervivencia' | 'creativo';
export const MODOS: readonly Modo[] = ['supervivencia', 'creativo'];

export interface Mundo {
  /** No cambia nunca. */
  id: string;
  nombre: string;
  semilla: string;
  modo: Modo;
  /** La más avanzada de sus poblados; vacía si aún no se ha jugado. */
  era: string;
  /** Milisegundos, como Date.now(). `visto`: la última vez que se jugó. */
  creado: number;
  visto: number;
  /** Cómo se veía al salir. */
  foto?: Blob;
  /** Es de otra versión del terreno y esta no sabe abrirlo. Se conserva, y se puede sacar o borrar. */
  ajeno: boolean;
}

/** Todo falla con un Error que se puede enseñar tal cual. */
export interface Mundos {
  /** El jugado más recientemente, primero. */
  lista(): Promise<Mundo[]>;
  /** Con la semilla vacía, sale una al azar. Con el nombre vacío, «Mundo nuevo». */
  crear(datos: { nombre: string; semilla: string; modo: Modo }): Promise<Mundo>;
  renombrar(id: string, nombre: string): Promise<void>;
  /** Una copia entera, con «(copia)» en el nombre. */
  duplicar(id: string): Promise<Mundo>;
  /** Para siempre: quien llama ya lo ha confirmado. */
  borrar(id: string): Promise<void>;
  /** El mundo entero en un archivo, y de vuelta como uno más. */
  sacar(id: string): Promise<Blob>;
  meter(archivo: Blob): Promise<Mundo>;
  /** Carga el mundo y empieza a jugar. `avance`, de 0 a 1, para la animación; se resuelve cuando ya se ve todo. */
  abrir(id: string, avance?: (parte: number) => void): Promise<void>;
}

/**
 * Pantalla de inicio, de Jugador: `crearInicio({ raiz, mundos }): Inicio`. Motor la usa en cuanto su puerta la da, y solo en la versión privada.
 * Mientras está a la vista no hay ningún mundo abierto. Al resolverse `abrir`, se oculta ella sola.
 */
export interface Inicio { mostrar(): void; ocultar(): void }
export interface OpcionesInicio { raiz: HTMLElement; mundos: Mundos }

/**
 * Lo que Motor da de más a `crearJugador` cuando hay varios mundos.
 * `salir` guarda, lo desmonta todo (también al jugador) y enseña el inicio.
 */
export interface DeMundo { mundo: string; modo: Modo; salir(): Promise<void> }
