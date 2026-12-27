// Fichas de aspecto de los bloques. Para cambiar un color o un dibujo basta con tocar esta lista.

/** Cómo se reparten los tonos dentro de una textura. */
export type Trazo = 'matas' | 'terrones' | 'ondas' | 'losas' | 'granos' | 'nevada' | 'grietas' | 'corteza' | 'anillos' | 'follaje' | 'agua' | 'brasas';

export interface Dibujo {
  trazo: Trazo;
  /** De oscuro a claro. Pocos y con las sombras frías: es lo que da un aspecto propio. */
  tonos: number[];
  /** Hierba que cuelga por el lado de cada cubo y solo deja ver calvas de tierra: las laderas se ven verdes, no a rayas. */
  flecos?: number[];
}

export interface FichaAspecto {
  /** Nombre del dibujo de cada cara. */
  arriba: string;
  lados: string;
  abajo: string;
  /** 0 a 1. Por defecto, 1. */
  opacidad?: number;
  /** Cuánto se ve por sí mismo a oscuras, de 0 a 1. Por defecto, 0. */
  brillo?: number;
  /** Color en el minimapa y a lo lejos. Por defecto, la media de la cara de arriba. */
  colorMapa?: number;
}

const HIERBA = [0x3f6b62, 0x5f8a5a, 0x86a552, 0xb4bd5c];
const TIERRA = [0x4d3040, 0x6d4146, 0x8b574d, 0xa8705a];

export const DIBUJOS: Record<string, Dibujo> = {
  hierba: { trazo: 'matas', tonos: HIERBA },
  hierba_lado: { trazo: 'terrones', tonos: TIERRA, flecos: HIERBA },
  tierra: { trazo: 'terrones', tonos: TIERRA },
  arena: { trazo: 'ondas', tonos: [0xc58a72, 0xdfae83, 0xefc995, 0xf9deae] },
  grava: { trazo: 'granos', tonos: [0x5a4a5c, 0x7d6b75, 0xa08d8c, 0xc4b2a6] },
  // Los tres tonos de piedra comparten matiz: de lejos se separan, pero son la misma montaña.
  piedra: { trazo: 'grietas', tonos: [0x59577a, 0x706e8e, 0x8480a0, 0x9a95b0] },
  piedra_lado: { trazo: 'losas', tonos: [0x59577a, 0x706e8e, 0x8480a0, 0x9a95b0] },
  piedra_clara: { trazo: 'grietas', tonos: [0x8a7f97, 0xa89cae, 0xbdb0bc, 0xd3c7cb] },
  piedra_clara_lado: { trazo: 'losas', tonos: [0x8a7f97, 0xa89cae, 0xbdb0bc, 0xd3c7cb] },
  piedra_oscura: { trazo: 'grietas', tonos: [0x35334f, 0x464364, 0x565276, 0x6a6588] },
  piedra_oscura_lado: { trazo: 'losas', tonos: [0x35334f, 0x464364, 0x565276, 0x6a6588] },
  nieve: { trazo: 'nevada', tonos: [0xb3bfe0, 0xd3dcf0, 0xe9eef8, 0xffffff] },
  roca_fondo: { trazo: 'grietas', tonos: [0x17152a, 0x25213c, 0x352e50, 0x4a3f66] },
  tronco: { trazo: 'corteza', tonos: [0x3b2737, 0x583a43, 0x76504e, 0x96695a] },
  tronco_corte: { trazo: 'anillos', tonos: [0x76504e, 0xa87a5c, 0xc99a6d, 0xe0b985] },
  hojas: { trazo: 'follaje', tonos: [0x1f4650, 0x2f655f, 0x46846a, 0x74a672] },
  hojas_claras: { trazo: 'follaje', tonos: [0x5c6b3e, 0x858c45, 0xb0a94f, 0xd9c868] },
  hojas_pino: { trazo: 'follaje', tonos: [0x1b2f48, 0x264859, 0x356468, 0x548a7c] },
  tronco_pino: { trazo: 'corteza', tonos: [0x4a2a35, 0x74423f, 0x9a5c49, 0xbd7d57] },
  tronco_pino_corte: { trazo: 'anillos', tonos: [0x9a5c49, 0xc18a5f, 0xdba972, 0xeec78c] },
  agua: { trazo: 'agua', tonos: [0x26758b, 0x2b8295, 0x3a94a0, 0x62b3b3] },
  lava: { trazo: 'brasas', tonos: [0x7a1f3d, 0xd6433b, 0xf98a3c, 0xffdc73] },
};

export const ASPECTOS: Record<string, FichaAspecto> = {
  hierba: { arriba: 'hierba', lados: 'hierba_lado', abajo: 'tierra' },
  tierra: { arriba: 'tierra', lados: 'tierra', abajo: 'tierra' },
  arena: { arriba: 'arena', lados: 'arena', abajo: 'arena' },
  grava: { arriba: 'grava', lados: 'grava', abajo: 'grava' },
  piedra: { arriba: 'piedra', lados: 'piedra_lado', abajo: 'piedra' },
  piedra_clara: { arriba: 'piedra_clara', lados: 'piedra_clara_lado', abajo: 'piedra_clara' },
  piedra_oscura: { arriba: 'piedra_oscura', lados: 'piedra_oscura_lado', abajo: 'piedra_oscura' },
  nieve: { arriba: 'nieve', lados: 'nieve', abajo: 'nieve' },
  roca_fondo: { arriba: 'roca_fondo', lados: 'roca_fondo', abajo: 'roca_fondo' },
  tronco: { arriba: 'tronco_corte', lados: 'tronco', abajo: 'tronco_corte' },
  hojas: { arriba: 'hojas', lados: 'hojas', abajo: 'hojas' },
  hojas_claras: { arriba: 'hojas_claras', lados: 'hojas_claras', abajo: 'hojas_claras' },
  hojas_pino: { arriba: 'hojas_pino', lados: 'hojas_pino', abajo: 'hojas_pino' },
  tronco_pino: { arriba: 'tronco_pino_corte', lados: 'tronco_pino', abajo: 'tronco_pino_corte' },
  agua: { arriba: 'agua', lados: 'agua', abajo: 'agua', opacidad: 0.7 },
  lava: { arriba: 'lava', lados: 'lava', abajo: 'lava', brillo: 1 },
};
