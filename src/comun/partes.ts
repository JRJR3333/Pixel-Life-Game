// Versión 0.1: cómo encajan las partes vivas del juego (materia, animales y poblados, historia, sonido y jugador).
// Cada área hace su parte y la da en su puerta.ts, como `crear...(entorno, guardado)`; Motor las crea, las avanza, las dibuja y las guarda.
import type { Object3D } from 'three';
import type { Cubos, Datos, EstadoEn, Punto } from './puerta.ts';

/** Coordenadas de cubo enteras. */
export interface Celda { x: number; y: number; z: number }
/** Un montón de bloques o de útiles, por id. */
export interface Monton { id: string; cantidad: number }

// --- Tiempo ---

/** Segundos de juego que dura un día. */
export const DIA = 1200;
/** Solo corre mientras se juega: ni en pausa ni con el juego cerrado. */
export interface Reloj {
  /** Segundos de juego desde que empezó la partida. */
  readonly segundos: number;
  /** Días enteros que han pasado. */
  readonly dia: number;
  /** De 0 a 1: 0 medianoche, 0.25 amanece, 0.5 mediodía, 0.75 anochece. */
  readonly hora: number;
  /** De 0 (noche cerrada) a 1 (pleno día). */
  readonly luz: number;
}

// --- Sucesos: para avisar a otra área sin conocerla ---

export interface MapaSucesos {
  /** Un cubo ha cambiado, lo haya cambiado quien lo haya cambiado. Lo emite Motor. Números de bloque. */
  cubo: Celda & { antes: number; ahora: number };
  /**
   * Lo que hace el JUGADOR; nunca los personajes, el agua ni el fuego. `de`: id del bloque, animal o útil.
   * Lo emite Jugador, salvo `cazar`, que lo emite Poblados cuando muere un animal por su mano.
   */
  hecho: { tipo: 'golpear' | 'quitar' | 'poner' | 'encender' | 'fabricar' | 'comer' | 'cazar'; de: string; en: Punto };
  /** Un paso de alguien; bloque que pisa. */
  paso: { bloque: string; en: Punto; fuerza: number };
  /** Un poblado aprende algo, o el jugador le ha ayudado a acercarse. Lo emite Historia; el letrero es de Jugador. */
  descubierto: { id: string; poblado: number; texto: string };
  ayuda: { id: string; poblado: number; texto: string };
  /** El jugador recibe daño, en puntos de vida de 0 a 100. `causa` se enseña si muere. */
  dano: { cuanto: number; causa: string };
  /** El jugador recibe algo en la mochila, por ejemplo de un trueque. */
  recibe: Monton;
  /** Algo queda en el suelo: lo que suelta un animal, un árbol que cae, una mochila llena. Lo enseña y lo recoge Jugador. */
  cae: Monton & { en: Punto };
  /** Un ser hace ruido. `figura` y `animo`, los de Arte. */
  voz: { figura: string; animo: 'tranquilo' | 'alerta' | 'herido'; en: Punto; edad?: number };
  /** Un ruido suelto de los de Arte: `chapuzon`, `comer`, `descubrir`, `morir`... */
  efecto: { cual: string; en?: Punto };
  /** Partículas de Arte: `gas`, `humo`, `chispas`, `salpicadura`. Los trozos de un bloque roto los pone Motor. */
  particulas: { tipo: string; en: Punto; cuantas: number };
  /** Lleva al jugador a otro sitio, con los pies ahí, aunque no haya cargado. Solo para los trucos; lo atiende Jugador. */
  llevar: { en: Punto };
  /** Frase corta para enseñar al jugador. */
  aviso: { texto: string };
}
export interface Sucesos {
  emitir<T extends keyof MapaSucesos>(tipo: T, suceso: MapaSucesos[T]): void;
  /** Devuelve cómo dejar de escuchar. */
  escuchar<T extends keyof MapaSucesos>(tipo: T, hacer: (suceso: MapaSucesos[T]) => void): () => void;
}
export function crearSucesos(): Sucesos {
  const oyentes = new Map<keyof MapaSucesos, Set<(s: never) => void>>();
  return {
    emitir(tipo, suceso) { for (const f of oyentes.get(tipo) ?? []) f(suceso as never); },
    escuchar(tipo, hacer) {
      if (!oyentes.has(tipo)) oyentes.set(tipo, new Set());
      const lista = oyentes.get(tipo)!;
      lista.add(hacer);
      return () => { lista.delete(hacer); };
    },
  };
}

// --- Lo que Motor da a todas las partes, y lo que todas dan a Motor ---

export interface TodosLosCubos extends Cubos {
  /**
   * Muchos de una vez, que se dibujan juntos: obras, agua, derrumbes. Vale también donde la zona no ha llegado:
   * el cambio se apunta y aparece al cargarla. Avisa con `cubo` solo de los que estaban cargados.
   */
  ponerVarios(cambios: readonly (Celda & { bloque: number })[]): void;
}
export interface Entorno {
  semilla: string;
  reloj: Reloj;
  sucesos: Sucesos;
  estadoEn: EstadoEn;
  cubos: TodosLosCubos;
  /** Pies del jugador, en metros. */
  jugador: Readonly<Punto>;
  /**
   * Primer cubo libre sobre el suelo de esa columna, contando lo construido y sin contar árboles ni agua.
   * Vale en todo el mundo, también donde no se ha cargado, pero ahí tarda más: no llamarlo muchas veces por imagen.
   */
  sueloEn(x: number, z: number): number;
  /**
   * Las demás partes, para preguntarles cosas. Mientras se crean valen null y pueden faltar en las pruebas:
   * no usarlas dentro de `crear...`, solo desde `avanzar` o al llegar un suceso.
   */
  readonly materia: Materia | null;
  readonly vida: Vida | null;
  readonly historia: Historia | null;
  /** Los ajustes de desarrollador de todas las partes, para el panel de Jugador. Falta en la versión para jugar. */
  trucos?(): readonly Truco[];
}

/**
 * Un ajuste de desarrollador, para probar. El panel no sabe qué hace cada uno: enseña un botón por opción,
 * o uno solo con el nombre si no hay opciones. Añadir uno es añadir una ficha en su área.
 */
export interface Truco {
  id: string;
  /** Título bajo el que sale: `Tiempo`, `Lugar`, `Clima`, `Jugador`, `Animales`, `Poblados`. */
  grupo: string;
  nombre: string;
  opciones?: readonly { id: string; nombre: string }[];
  /** La opción puesta ahora, para los que se quedan elegidos; `si` o `no` en los que solo se encienden y apagan. */
  elegida?(): string;
  /** `opcion`: id de la elegida. Si devuelve un texto, el panel lo enseña. Puede llamarse en pausa. */
  usar(opcion?: string): string | void;
}

/**
 * Se crea con (entorno, guardado): `guardado` es lo que devolvió `guardar` la última vez, o null en una partida nueva.
 * Tiene que aguantar datos de una versión anterior.
 */
export interface Parte {
  /** Lo que añade a la escena, en metros. Cerca del borde del mundo, quien lo coloca usa `copiaCercana`. */
  readonly objeto?: Object3D;
  /** Una vez por imagen, solo mientras se juega. Lo que no quepa en su tiempo espera a la siguiente. */
  avanzar(segundos: number): void;
  /** Datos sencillos, que se puedan pasar a JSON. Se llama cada pocos segundos y al ocultar la página. */
  guardar?(): unknown;
  datos?(): Datos;
  /** Sus ajustes de desarrollador. Se pregunta cada vez que se abre el panel. */
  trucos?(): readonly Truco[];
}

// --- Mundo (2): materia y clima. crearMateria(entorno, guardado): Materia ---

export interface Clima {
  /** De 0 (nada) a 1 (mucha). Si en un sitio cae nieve o lluvia depende de `temperaturaEn`. */
  readonly lluvia: number;
  /** Grados. Cuenta la altura, la hora, la lluvia y lo que calienta cerca. */
  temperaturaEn(p: Punto): number;
}
export interface Materia extends Parte {
  readonly clima: Clima;
  /** Prende fuego a un cubo que arda, o en el hueco de encima. false si ahí no puede arder nada. */
  encender(x: number, y: number, z: number): boolean;
}
// Además, su puerta da `llanosDe(semilla): Punto[]`: en cubos, los centros reservados para los poblados.

// --- Poblados (4): animales y personas. crearVida(entorno, guardado): Vida ---

export interface Ser {
  id: number;
  /** Id de la ficha: `lobo`, `persona`. */
  especie: string;
  /** Lo que se enseña al apuntarle: «Lobo», «Ana, cazadora». */
  nombre: string;
  /** Metros hasta él. */
  distancia: number;
}
export interface Trato { pide: Monton; da: Monton }
export interface Poblado { id: number; nombre: string; centro: Punto; radio: number; personas: number }
/** Lo que hay que dibujar de un ser o de un útil suelto. Lo dibuja `crearFiguras`, de Arte: ahí están las claves. */
export interface Vista {
  figura: string;
  /** Los pies, en metros. */
  x: number; y: number; z: number;
  /** 0 mira hacia -z, como el jugador. */
  giro: number;
  gesto: 'quieto' | 'andar' | 'correr' | 'golpear' | 'sentado' | 'dormir' | 'comer' | 'nadar' | 'volar'
    | 'colocar' | 'atender' | 'acechar' | 'recoger' | 'tallar';
  /** Hace avanzar el gesto: metros recorridos al andar y correr; segundos en lo demás. */
  fase: number;
  /** 0 recién nacido, 1 adulto. Por defecto, 1. */
  edad?: number;
  /** Rasgos que se heredan, de 0 a 1. Los que falten valen 0,5. */
  genes?: readonly number[];
  oficio?: 'constructor' | 'vendedor' | 'cazador' | 'recolector' | 'artesano';
  color?: number;
  mano?: string;
  mirada?: number;
  alto?: number;
  /** De 0 a 1: destello al recibir daño. */
  golpe?: number;
}
export interface Vida extends Parte {
  /** Los que se ven ahora. Motor los junta con los de Jugador y los dibuja de una vez. */
  readonly vistas: readonly Vista[];
  /** Para la música: 0 nada, de 1 a 50 se acerca un enemigo, de 51 a 100 te ha visto o te ataca. */
  readonly peligro: number;
  readonly poblados: readonly Poblado[];
  /** Qué poblado tiene a alguien despierto que ve ese punto, o null. */
  testigo(en: Punto): number | null;
  /** El primero que corta la línea de la mira; `direccion` mide 1. */
  apuntar(origen: Punto, direccion: Punto, alcance: number): Ser | null;
  golpear(id: number, dano: number): void;
  /** ¿Hay alguien en ese cubo? Para no poner un bloque encima. */
  ocupa(c: Celda): boolean;
  /** Lo que ofrece ahora una persona, o null. */
  trato(id: number): Trato | null;
  /** Cierra el trato; Jugador ya ha quitado lo que pide y Vida emite `recibe`. Devuelve false si ya no vale. */
  aceptar(id: number): boolean;
}

// --- Historia (5): útiles, recetas y descubrimientos. crearHistoria(entorno, guardado): Historia ---

/** Algo que se lleva y no es un cubo. */
export interface Util {
  id: string;
  nombre: string;
  /** Lo que da al comerlo o beberlo, en puntos de 0 a 100. */
  come?: { hambre?: number; sed?: number; vida?: number };
  /** Cuántos golpes vale cada uno suyo, según la etiqueta del bloque. Sin etiqueta que coincida, 1. */
  golpes?: Record<string, number>;
  /** Puntos de vida que quita a un ser. A mano, 5. */
  dano?: number;
  /** Veces que se puede usar antes de gastarse; sin esto, no se gasta. */
  usos?: number;
  /** Grados que abriga si se lleva en la mochila. */
  abriga?: number;
}
export interface Receta {
  id: string;
  da: Monton;
  pide: readonly Monton[];
  /** Id del bloque que hay que tener a 3 m o menos: una mesa, una hoguera. */
  junto?: string;
}
/** Para el panel de un poblado. */
export interface Avance {
  era: string;
  sabe: readonly string[];
  /** El problema que tiene ahora y cómo se le puede ayudar; null si no queda nada por descubrir. */
  problema: string | null;
  ayuda: string | null;
}
export interface Historia extends Parte {
  /** Las que el jugador puede hacer ahora. */
  readonly recetas: readonly Receta[];
  avance(poblado: number): Avance;
  /** Para Poblados: qué edificios y costumbres tiene, cuánto mejora cada cosa y cuánta gente cabe. */
  conoce(poblado: number, id: string): boolean;
  mejoras(poblado: number): Readonly<Record<string, number>>;
  topePersonas(poblado: number): number;
}
// Además, su puerta da `UTILES: readonly Util[]`.
