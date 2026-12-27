// AJUSTES DEL TERRENO, en cubos salvo que se diga otra cosa: 4 cubos = 1 metro.
// Cambiar cualquiera cambia los mundos de todas las semillas: hay que subir VERSION_GENERADOR.

export const VERSION_GENERADOR = 1;

export const TERRENO = {
  /** Cumbre más alta, contada desde el agua. */
  cumbre: 400,
  capaTierra: 5,
  /** Desde esta altura sobre el agua hay nieve. */
  nieve: 240,
  /** Cubos de escalón con la columna de al lado a partir de los que la ladera es de piedra. */
  ladera: 2,
};

export const RIOS = { ancho: 0.035, valle: 0.3, hondo: 9 };

export const LAGOS = {
  /** Un lago de montaña como mucho en cada celda de este lado. Potencia de 2. */
  celda: 1024,
  alturaMinima: 165, alturaMaxima: 290,
  radioMinimo: 26, radioMaximo: 48,
  hondo: 14,
  /** Desnivel máximo del sitio elegido, en cubos, de lado a lado. */
  desnivel: 60,
};

export const CUEVAS = {
  /** Grosor de las galerías: más es más ancho. */
  galeria: 0.1,
  /** Cuánto ruido hace falta para una sala: menos es más salas. */
  sala: 0.62,
  /** Las cuevas por debajo de este cubo están llenas de lava. */
  lava: 32,
  /** Cubos macizos que quedan entre una cueva y la superficie o el agua, salvo en las bocas. */
  techo: 8,
  /** Cuánto ruido hace falta para que una cueva pueda salir a la superficie: menos es más bocas. */
  bocas: 0.36,
};

export const POBLADOS = { cuantos: 2, separacion: 4096, radio: 1000, llano: 700 };

export const ARBOLES = {
  /** Un árbol como mucho en cada celda de este lado. Potencia de 2. */
  celda: 16,
  claro: 0.006, bosque: 0.24,
  altoMinimo: 20, altoMaximo: 36,
  /** Altura sobre el agua desde la que salen pinos, y a la que se acaban los árboles. */
  pinos: 85, limite: 215,
};
