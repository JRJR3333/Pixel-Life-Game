// Fichas de aspecto de los bloques. Para cambiar un color o un dibujo basta con tocar esta lista.

/** Cómo se reparten los tonos dentro de una textura. */
export type Trazo = 'matas' | 'granos' | 'nevada' | 'anillos' | 'brasas' | 'cesped' | 'suelo' | 'roca' | 'estratos' | 'playa' | 'nieve' | 'madera' | 'hojarasca' | 'oleaje'
  | 'tablas' | 'paja' | 'trenza' | 'ladrillo' | 'llamas' | 'hielo' | 'nube' | 'tela';

export interface Dibujo {
  trazo: Trazo;
  /** De oscuro a claro. Pocos y con las sombras frías: es lo que da un aspecto propio. */
  tonos: number[];
  /** Hierba que cuelga por el lado de cada cubo y solo deja ver calvas de tierra: las laderas se ven verdes, no a rayas. */
  flecos?: number[];
  /** Cuánto varía el color de un cubo a otro y de una zona a otra del mundo, de 0 a 1. Por defecto, 0,25. */
  cambia?: number;
  /** Florecillas: pétalo y centro. */
  flores?: [number, number];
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

const HIERBA = [0x3f6327, 0x587f35, 0x719a45, 0x93b65e];
const TIERRA = [0x49331f, 0x67492f, 0x83603f, 0xa48058];
const PIEDRA = [0x59595b, 0x737373, 0x8a8987, 0xa6a5a0];
const CLARA = [0x86827a, 0xa39f95, 0xbab6ab, 0xd3cfc4];
const OSCURA = [0x2f3034, 0x424347, 0x55565a, 0x6e6f72];

export const DIBUJOS: Record<string, Dibujo> = {
  hierba: { trazo: 'cesped', tonos: HIERBA, cambia: 1 },
  hierba_lado: { trazo: 'suelo', tonos: TIERRA, flecos: HIERBA, cambia: 0.4 },
  hierba_margaritas: { trazo: 'cesped', tonos: HIERBA, cambia: 0.8, flores: [0xf4f1e6, 0xe8b93a] },
  hierba_amapolas: { trazo: 'cesped', tonos: HIERBA, cambia: 0.8, flores: [0xc9372c, 0x2b1a16] },
  hierba_moradas: { trazo: 'cesped', tonos: HIERBA, cambia: 0.8, flores: [0x8a63c4, 0xd9c8ef] },
  tierra: { trazo: 'suelo', tonos: TIERRA, cambia: 0.5 },
  arena: { trazo: 'playa', tonos: [0xb59a68, 0xcfb680, 0xdec898, 0xeedeb6], cambia: 0.35 },
  grava: { trazo: 'granos', tonos: [0x57524d, 0x79736c, 0x98928a, 0xbab4aa], cambia: 0.4 },
  // Los tres tonos de piedra comparten matiz: de lejos se separan, pero son la misma montaña.
  piedra: { trazo: 'roca', tonos: PIEDRA, cambia: 0.35 },
  piedra_lado: { trazo: 'estratos', tonos: PIEDRA, cambia: 0.35 },
  piedra_clara: { trazo: 'roca', tonos: CLARA, cambia: 0.3 },
  piedra_clara_lado: { trazo: 'estratos', tonos: CLARA, cambia: 0.3 },
  piedra_oscura: { trazo: 'roca', tonos: OSCURA, cambia: 0.3 },
  piedra_oscura_lado: { trazo: 'estratos', tonos: OSCURA, cambia: 0.3 },
  nieve: { trazo: 'nieve', tonos: [0xa9bbd0, 0xc6d4e2, 0xd9e3ec, 0xeaf0f5], cambia: 0.12 },
  roca_fondo: { trazo: 'roca', tonos: [0x131316, 0x202024, 0x2f2f34, 0x444449] },
  tronco: { trazo: 'madera', tonos: [0x35271a, 0x554029, 0x715839, 0x907551], cambia: 0.5 },
  tronco_corte: { trazo: 'anillos', tonos: [0x6b4f33, 0x9c7a4f, 0xb89564, 0xd0b07f] },
  hojas: { trazo: 'hojarasca', tonos: [0x1b3612, 0x32591d, 0x4b7d2c, 0x72a546], cambia: 1 },
  hojas_claras: { trazo: 'hojarasca', tonos: [0x5e3a12, 0x9c6420, 0xcb8f34, 0xe9bd5e], cambia: 1 },
  hojas_pino: { trazo: 'hojarasca', tonos: [0x10251a, 0x1e3f2a, 0x315b3c, 0x50805a], cambia: 0.8 },
  tronco_pino: { trazo: 'madera', tonos: [0x3a2417, 0x5f3f28, 0x7e5737, 0xa0754d], cambia: 0.5 },
  tronco_pino_corte: { trazo: 'anillos', tonos: [0x7d5436, 0xae8253, 0xc79c68, 0xdeb985] },
  agua: { trazo: 'oleaje', tonos: [0x1d5590, 0x2767a5, 0x347bb8, 0x69a8d8] },
  lava: { trazo: 'brasas', tonos: [0x7a1f3d, 0xd6433b, 0xf98a3c, 0xffdc73] },
  hielo: { trazo: 'hielo', tonos: [0x86b0dd, 0xa5cbea, 0xbfddf2, 0xf0fafe] },
  vapor: { trazo: 'nube', tonos: [0xc9cfe2, 0xdde2ee, 0xeef1f7, 0xffffff] },
  gas: { trazo: 'nube', tonos: [0x7f9a4e, 0xa0b860, 0xbccd78, 0xdde6a0] },
  fuego: { trazo: 'llamas', tonos: [0xb92f3c, 0xec6a35, 0xfbb044, 0xfff0a0] },
  brasas: { trazo: 'brasas', tonos: [0x3a2433, 0xb93a35, 0xf07a38, 0xffc65c] },
  ceniza: { trazo: 'granos', tonos: [0x56544f, 0x6f6d69, 0x8b8985, 0xaeaba6] },
  // Minerales: la misma piedra con trozos de color.
  carbon: { trazo: 'roca', tonos: PIEDRA, vetas: [0x18181a, 0x3c3c40] },
  cobre: { trazo: 'roca', tonos: PIEDRA, vetas: [0xb0603f, 0x62b59a] },
  estano: { trazo: 'roca', tonos: PIEDRA, vetas: [0xb9bccb, 0xeef0f5] },
  hierro: { trazo: 'roca', tonos: PIEDRA, vetas: [0x9c4a3a, 0xd98f62] },
  arcilla: { trazo: 'roca', tonos: [0x8b6350, 0xa47860, 0xb88b71, 0xcda488] },
  barro: { trazo: 'suelo', tonos: [0x3c2c1e, 0x52402d, 0x6a553d, 0x867051] },
  adobe: { trazo: 'ladrillo', tonos: [0x84603f, 0xa98258, 0xc09a6d, 0xd6b388] },
  piedra_tallada: { trazo: 'ladrillo', tonos: [0x4a4a4a, 0x787775, 0x8e8d8a, 0xaba9a4] },
  ramas: { trazo: 'paja', tonos: [0x3a2b1d, 0x5d472f, 0x7c6242, 0xa08559] },
  paja: { trazo: 'paja', tonos: [0x9a6e3f, 0xc4964d, 0xdfb760, 0xf4d983] },
  tabla: { trazo: 'tablas', tonos: [0x6a4b2f, 0x9b7448, 0xb58c59, 0xcfa870] },
  cesta: { trazo: 'trenza', tonos: [0x74503f, 0xa67a4c, 0xc79a5c, 0xe3bd7a] },
  piel: { trazo: 'matas', tonos: [0x5b3a36, 0x7f5546, 0xa17257, 0xc49a74] },
  trigo: { trazo: 'paja', tonos: [0x8f8a45, 0xc9a24c, 0xe6c264, 0xfbe59a] },
  bayas: { trazo: 'hojarasca', tonos: [0x1f3f18, 0x386627, 0x548a38, 0x7db053], vetas: [0x8f1d2c, 0xe0454a], cambia: 0.6 },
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
