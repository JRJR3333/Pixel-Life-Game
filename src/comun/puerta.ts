// Lo que comparten todas las áreas. Lo mantiene el área 1.

/** Lado de un cubo, en metros. 1 unidad de Three.js = 1 metro. Fijo: cambiarlo invalida las partidas. */
export const CUBO = 0.25;

/** Qué hay en un cubo, visto por las reglas. */
export const Estado = {
  aire: 0,
  solido: 1,
  liquido: 2,
  gas: 3,
  /** La zona aún no ha llegado. Se trata como sólido, para no caer por ella. */
  sinCargar: 4,
} as const;
export type Estado = (typeof Estado)[keyof typeof Estado];

/** Coordenadas de cubo enteras. Quien responde aplica la vuelta del mundo. */
export type EstadoEn = (x: number, y: number, z: number) => Estado;

/** Metros. */
export interface Punto { x: number; y: number; z: number }

/** Datos que un área enseña en la pantalla de medidas. */
export type Datos = Record<string, string | number>;

/** Resto siempre positivo: devuelve un valor en [0, lado). */
export const envolver = (valor: number, lado: number): number => ((valor % lado) + lado) % lado;

/** Copia de `valor` más cercana a `cerca` en un mundo que da la vuelta cada `lado`. */
export const copiaCercana = (valor: number, cerca: number, lado: number): number =>
  valor + Math.round((cerca - valor) / lado) * lado;

// --- Terreno: acuerdo entre Mundo (2), Arte (6) y Motor (1) ---

/** Tamaño del mundo de prueba, en cubos. El lado es potencia de 2 y el mundo da la vuelta en x y en z. */
export const MUNDO = { lado: 8192, alto: 768, mar: 200 } as const;

/** Lo que las reglas y el dibujo necesitan de un bloque. Su número es el puesto en la lista; el 0 es el aire. */
export interface Bloque {
  /** Estable para siempre: es lo que se guardará en la partida. */
  id: string;
  estado: Estado;
  /** Ficha de aspecto, en Arte. */
  aspecto: string;
  /** Golpes a mano para quitarlo, de 1 a 200; null si no se puede quitar. Mientras falte, cuenta como 1. */
  golpes?: number | null;
  /** Id del bloque o del útil que da al quitarlo; null si no da nada. Mientras falte, se da a sí mismo. */
  suelta?: string | null;
  /** Metros que alumbra. */
  luz?: number;
  /** Puntos de vida por segundo que quita al tocarlo, y puntos de sed que calma al beberlo. */
  quema?: number;
  sed?: number;
  /** Para que las reglas y las herramientas no miren nombres: `madera`, `piedra`, `calienta`, `cae`. */
  etiquetas?: readonly string[];
}

/** Para ver y cambiar cubos sueltos. Lo da Motor; coordenadas de cubo enteras, y se aplica la vuelta del mundo. */
export interface Cubos {
  /** Número de bloque, o -1 si la zona no ha llegado. Fuera del alto del mundo, 0. */
  bloqueEn(x: number, y: number, z: number): number;
  /**
   * Deja `bloque` en ese cubo; con 0 lo quita. `estadoEn` y `bloqueEn` lo ven al momento y el dibujo, unas imágenes después.
   * Devuelve false, sin cambiar nada, si la zona no ha llegado, no se puede cambiar esa altura (y = 0 y fuera del mundo) o ya había ese bloque.
   * No mira si se puede quitar ni si estorba a alguien: eso lo decide quien llama, con las fichas de Mundo.
   */
  poner(x: number, y: number, z: number, bloque: number): boolean;
}

/**
 * Terreno sacado de la semilla. Lo hace Mundo y lo llama Motor desde un hilo aparte, así que no puede usar la página.
 * El resultado depende solo de la semilla y de las coordenadas, nunca del orden de las llamadas.
 * x, z pueden salirse del mundo: quien genera les da la vuelta.
 */
export interface Generador {
  /**
   * Rellena un dado de `lado` cubos con números de bloque, con esquina en (x0, y0, z0).
   * Índice: x + lado * (z + lado * y). Por debajo de y = 0, sólido; por encima del alto, aire.
   */
  rellenar(x0: number, y0: number, z0: number, lado: number, salida: Uint16Array): void;
  /**
   * El terreno visto desde arriba: `lado` × `lado` columnas separadas `paso` cubos. Índice: i + lado * k.
   * alturas: primer cubo libre sobre el suelo, o sobre la copa si `conArboles`. bloques: el de esa superficie.
   * agua: primer cubo libre sobre el agua, o 0 si la columna no tiene.
   */
  relieve(x0: number, z0: number, paso: number, lado: number, conArboles: boolean,
    alturas: Int16Array, bloques: Uint16Array, agua: Int16Array): void;
  /** Cubo donde se ponen los pies al empezar: llano, seco y despejado. */
  nacimiento(): Punto;
}

/**
 * Cómo se ve un bloque: número de capa de cada cara, opacidad y brillo de 0 a 1, y color para el mapa.
 * Cada capa son 64 × 64 puntos que cubren 4 × 4 cubos. Arriba y abajo se coloca con x, z; a los lados, con x o z, e y.
 */
export interface Aspecto {
  arriba: number; lados: number; abajo: number;
  opacidad: number; brillo: number; colorMapa: number | string;
}

/** Lo que Arte da a Motor. */
export interface Arte {
  /** Falla si el aspecto no existe. */
  aspectoDe(id: string): Aspecto;
  /** Cuántas capas hay; como mucho 1.024. */
  CAPAS: number;
  /** La capa del suelo que a veces se cambia por otra con flores, y cuáles son esas: `cuantas` seguidas a partir de `desde`. */
  FLORES: { capa: number; desde: number; cuantas: number };
  /**
   * RGB en sRGB, capa tras capa; la fila 0 de cada una es la de abajo. La cuarta cifra no es opacidad: dice cuánto varía
   * el color de un cubo a otro y de una zona a otra.
   */
  pintarCapas(): Uint8Array;
}

export * from './partes.ts';
export * from './mundos.ts';
