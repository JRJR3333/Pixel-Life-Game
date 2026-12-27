// Fichas de aspecto de los bloques. Para cambiar un color o un dibujo basta con tocar esta lista.

/** Cómo se reparten los tonos dentro de una textura. */
export type Trazo = 'matas' | 'terrones' | 'ondas' | 'losas' | 'granos' | 'nevada' | 'grietas' | 'corteza' | 'anillos' | 'follaje' | 'agua' | 'brasas'
  | 'tablas' | 'paja' | 'trenza' | 'ladrillo' | 'llamas' | 'hielo' | 'nube' | 'tela';

export interface Dibujo {
  trazo: Trazo;
  /** De oscuro a claro. Pocos y con las sombras frías: es lo que da un aspecto propio. */
  tonos: number[];
  /** Hierba que cuelga por el lado de cada cubo y solo deja ver calvas de tierra: las laderas se ven verdes, no a rayas. */
  flecos?: number[];
  /** Trozos de mineral metidos en la roca: sombra y brillo. */
  vetas?: [number, number];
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
const PIEDRA = [0x59577a, 0x706e8e, 0x8480a0, 0x9a95b0];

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
  hielo: { trazo: 'hielo', tonos: [0x7fa9d6, 0xa3cbe6, 0xbfe0ee, 0xf0fbff] },
  vapor: { trazo: 'nube', tonos: [0xc9cfe2, 0xdde2ee, 0xeef1f7, 0xffffff] },
  gas: { trazo: 'nube', tonos: [0x7f9a4e, 0xa0b860, 0xbccd78, 0xdde6a0] },
  fuego: { trazo: 'llamas', tonos: [0xb92f3c, 0xec6a35, 0xfbb044, 0xfff0a0] },
  brasas: { trazo: 'brasas', tonos: [0x3a2433, 0xb93a35, 0xf07a38, 0xffc65c] },
  ceniza: { trazo: 'granos', tonos: [0x5d5866, 0x76707c, 0x938c94, 0xb5adb0] },
  // Minerales: la misma piedra con trozos de color.
  carbon: { trazo: 'grietas', tonos: PIEDRA, vetas: [0x1d1a2b, 0x3d3850] },
  cobre: { trazo: 'grietas', tonos: PIEDRA, vetas: [0xb0603f, 0x62b59a] },
  estano: { trazo: 'grietas', tonos: PIEDRA, vetas: [0xb9bccb, 0xeef0f5] },
  hierro: { trazo: 'grietas', tonos: PIEDRA, vetas: [0x9c4a3a, 0xd98f62] },
  arcilla: { trazo: 'nevada', tonos: [0x8f5f5c, 0xa8736a, 0xba8478, 0xcf9d8c] },
  barro: { trazo: 'terrones', tonos: [0x4a3536, 0x5f4640, 0x75584b, 0x8f7059] },
  adobe: { trazo: 'ladrillo', tonos: [0x8d5f4b, 0xb07c59, 0xc79369, 0xdcae80] },
  piedra_tallada: { trazo: 'ladrillo', tonos: [0x4f4c6b, 0x77748f, 0x8d89a4, 0xaba6bb] },
  ramas: { trazo: 'paja', tonos: [0x3f2a35, 0x634540, 0x85614e, 0xa88561] },
  paja: { trazo: 'paja', tonos: [0x9a6e3f, 0xc4964d, 0xdfb760, 0xf4d983] },
  tabla: { trazo: 'tablas', tonos: [0x6f4a42, 0xa3734f, 0xbb8a5d, 0xd4a874] },
  cesta: { trazo: 'trenza', tonos: [0x74503f, 0xa67a4c, 0xc79a5c, 0xe3bd7a] },
  piel: { trazo: 'matas', tonos: [0x5b3a36, 0x7f5546, 0xa17257, 0xc49a74] },
  trigo: { trazo: 'paja', tonos: [0x8f8a45, 0xc9a24c, 0xe6c264, 0xfbe59a] },
  bayas: { trazo: 'follaje', tonos: [0x2c5442, 0x3f7350, 0x5a9160, 0x8fb56c], vetas: [0x8a2f5c, 0xe0607a] },
  carne: { trazo: 'nevada', tonos: [0x7d2f3c, 0xa84448, 0xb8504c, 0xf0cdb8] },
  tela_a: { trazo: 'tela', tonos: [0x8a3340, 0xb24a4a, 0xc9605a, 0xe89a7a] },
  tela_b: { trazo: 'tela', tonos: [0x2b5474, 0x3f7793, 0x5592a8, 0x93c4c4] },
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
  hielo: { arriba: 'hielo', lados: 'hielo', abajo: 'hielo', opacidad: 0.85 },
  vapor: { arriba: 'vapor', lados: 'vapor', abajo: 'vapor', opacidad: 0.3 },
  gas: { arriba: 'gas', lados: 'gas', abajo: 'gas', opacidad: 0.4 },
  fuego: { arriba: 'fuego', lados: 'fuego', abajo: 'fuego', brillo: 1 },
  brasas: { arriba: 'brasas', lados: 'brasas', abajo: 'brasas', brillo: 1 },
  ceniza: { arriba: 'ceniza', lados: 'ceniza', abajo: 'ceniza' },
  carbon: { arriba: 'carbon', lados: 'carbon', abajo: 'carbon' },
  cobre: { arriba: 'cobre', lados: 'cobre', abajo: 'cobre' },
  estano: { arriba: 'estano', lados: 'estano', abajo: 'estano' },
  hierro: { arriba: 'hierro', lados: 'hierro', abajo: 'hierro' },
  arcilla: { arriba: 'arcilla', lados: 'arcilla', abajo: 'arcilla' },
  barro: { arriba: 'barro', lados: 'barro', abajo: 'barro' },
  adobe: { arriba: 'adobe', lados: 'adobe', abajo: 'adobe' },
  piedra_tallada: { arriba: 'piedra_tallada', lados: 'piedra_tallada', abajo: 'piedra_tallada' },
  ramas: { arriba: 'ramas', lados: 'ramas', abajo: 'ramas' },
  paja: { arriba: 'paja', lados: 'paja', abajo: 'paja' },
  tabla: { arriba: 'tabla', lados: 'tabla', abajo: 'tabla' },
  mesa: { arriba: 'cesta', lados: 'tabla', abajo: 'tabla' },
  cesta: { arriba: 'cesta', lados: 'cesta', abajo: 'cesta' },
  piel: { arriba: 'piel', lados: 'piel', abajo: 'piel' },
  trigo: { arriba: 'trigo', lados: 'trigo', abajo: 'trigo' },
  bayas: { arriba: 'bayas', lados: 'bayas', abajo: 'bayas' },
  carne: { arriba: 'carne', lados: 'carne', abajo: 'carne' },
  tela_a: { arriba: 'tela_a', lados: 'tela_a', abajo: 'tela_a' },
  tela_b: { arriba: 'tela_b', lados: 'tela_b', abajo: 'tela_b' },
};
