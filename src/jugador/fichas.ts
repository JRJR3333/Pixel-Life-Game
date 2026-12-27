// Fichas del área 3. Para cambiar cómo se mueve el jugador basta con tocar los números de "valor".

export interface Estadistica { valor: number; min: number; max: number; unidad: string }
const e = (valor: number, min: number, max: number, unidad: string): Estadistica => ({ valor, min, max, unidad });

export const FICHA_JUGADOR = {
  ancho: e(0.46, 0.3, 0.7, 'm'), // algo menos de 2 cubos, para entrar en huecos de 2
  alto: e(7, 6, 8, 'cubos'),
  altoAgachado: e(5, 3, 6, 'cubos'),
  salto: e(3, 1, 8, 'cubos'),
  escalon: e(1, 0, 2, 'cubos'),
  andar: e(4, 1, 10, 'm/s'),
  correr: e(6, 1, 10, 'm/s'),
  agachado: e(1.8, 0.5, 10, 'm/s'),
  gravedad: e(24, 5, 60, 'm/s²'),
  caidaMaxima: e(40, 10, 80, 'm/s'),
  agarreSuelo: e(14, 2, 40, '1/s'), // lo rápido que se alcanza la velocidad pedida
  agarreAire: e(3, 0, 40, '1/s'),
};

export const FICHA_CAMARA = {
  campo: e(70, 50, 100, 'grados'),
  distancia: e(3, 1, 6, 'm'),
  altura: e(0.45, 0, 1, 'm sobre los ojos, en tercera persona'),
  suavidad: e(11, 4, 30, '1/s'), // lo rápido que la vista alcanza al cuerpo al subir o bajar escalones
  distanciaMinima: e(0.9, 0.5, 2, 'm'), // más cerca que esto, pasa a primera persona
  ojos: e(0.13, 0.1, 0.4, 'm bajo la coronilla'),
};

export const FICHA_MAPA = {
  lado: e(104, 64, 200, 'puntos, y también metros que enseña'),
  porSegundo: e(4, 1, 10, 'dibujos por segundo'),
  descubre: e(96, 50, 200, 'm alrededor del jugador'),
};

export const FICHA_MANOS = {
  alcance: e(4, 2, 8, 'm'),
  golpes: e(4, 1, 10, 'por segundo'),
  poner: e(6, 1, 10, 'cubos por segundo, sin soltar'),
};

export const FICHA_MOCHILA = {
  huecos: e(9, 1, 9, 'huecos'),
  porHueco: e(256, 1, 999, 'bloques iguales'),
};

export type Ficha = Record<string, Estadistica>;
export type Valores<F extends Ficha> = { [K in keyof F]: number };

/** Devuelve los números sueltos y falla con un mensaje claro si alguno se sale de sus límites. */
export function leerFicha<F extends Ficha>(nombre: string, ficha: F): Valores<F> {
  const salida = {} as Valores<F>;
  for (const clave in ficha) {
    const { valor, min, max, unidad } = ficha[clave];
    if (!(valor >= min && valor <= max)) {
      throw new Error(`Ficha ${nombre}, ${clave}: ${valor} ${unidad} se sale de ${min} a ${max}`);
    }
    salida[clave] = valor;
  }
  return salida;
}

export type Tecla = 'adelante' | 'atras' | 'izquierda' | 'derecha' | 'saltar' | 'agachar' | 'vista' | 'mapa';

/** Qué tecla lanza cada acción. Sin Ctrl ni F5: se los queda el navegador. */
export const TECLAS: Record<Tecla, string[]> = {
  adelante: ['KeyW', 'ArrowUp'],
  atras: ['KeyS', 'ArrowDown'],
  izquierda: ['KeyA', 'ArrowLeft'],
  derecha: ['KeyD', 'ArrowRight'],
  saltar: ['Space'],
  agachar: ['ShiftLeft', 'ShiftRight'],
  vista: ['KeyV'],
  mapa: ['KeyM'],
};

/** Tacto de los controles. */
export const FICHA_CONTROLES = {
  dobleToque: e(0.3, 0.1, 0.6, 's'), // entre las dos pulsaciones, en teclado
  dobleToqueDedo: e(0.4, 0.1, 0.8, 's'), // el pulgar es más lento que una tecla
  correrDesde: e(0.5, 0.1, 1, 'parte del radio, hacia delante'),
  raton: e(0.0022, 0.0005, 0.01, 'rad/punto'),
  dedo: e(0.0055, 0.001, 0.02, 'rad/punto'),
  radioJoystick: e(52, 30, 90, 'puntos'),
  zonaMuerta: e(0.15, 0, 0.5, 'parte del radio'),
};
