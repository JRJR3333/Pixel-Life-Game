// AJUSTES DEL MUNDO, en cubos salvo que se diga otra cosa: 4 cubos = 1 metro.
// Los de arriba son del terreno. Cambiar cualquiera cambia los mundos de todas las semillas: hay que subir VERSION_GENERADOR.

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

// --- Reglas de la materia. Estos se pueden cambiar cuando se quiera: no tocan el terreno.

export const PASO = 0.1; // segundos entre dos pasos de las reglas

export const CAIDAS = { maximo: 300, porPaso: 2 };

export const LIQUIDOS = {
  /** Cubos que se revisan como mucho en cada paso, entre agua y lava. */
  porPaso: 200,
  /** Pasos entre dos avances. */
  agua: 2, lava: 8,
};

export const FUEGO = {
  /** Saltos en los que el contagio baja hasta cero. */
  saltos: 24,
  /** Cubos por incendio: el contagio baja a medida que se acerca, y a la vez no arden más. */
  maximo: 400,
  /** Segundos que arde un cubo: un mínimo y lo que se suma al azar. */
  dura: 3, masAzar: 3,
  /** Humo por segundo y cubo que arde, y cubos que lo echan como mucho en cada paso. */
  humo: 0.3, conHumo: 4,
};

export const ARBOL = {
  /** Madera seguida que se mira como mucho; si hay más, no cae. */
  madera: 800,
  hojas: 8000,
  /** Cubos que desaparecen por paso al derrumbarse. */
  porPaso: 120,
  /** Hojas que se repasan por paso, más o menos, para ver si siguen unidas a un árbol. */
  repaso: 1000,
  /** Cubos que la copa sube por encima de la madera, como mucho. */
  sobra: 8,
};

/** Hielo y hierba que rebrota: columnas al azar que se miran por segundo, y a qué distancia de los pies. */
export const LENTO = { columnas: 100, lejos: 40, alto: 14, brota: 0.08 };

export const TEMPERATURA = {
  /** Grados al nivel del agua, cubos que hay que subir para perder uno, y lo que baja de noche. */
  base: 15, cubosPorGrado: 16, noche: 5,
  /** Hasta dónde llega el calor de un cubo. */
  alcance: 8,
};

/** Cada racha dura `cada` segundos y en ella llueve o no, con esa probabilidad. La lluvia frena el fuego. */
export const CLIMA = { cada: 300, lluvia: 0.25, enfria: 3, frenaFuego: 0.8 };

/** Ajustes de desarrollador. Lluvia de 0 a 1; grados que se imponen al aire, como mucho o como poco. */
export const TRUCOS = { lluvia: { despejado: 0, lluvia: 0.6, tormenta: 1 }, helada: -8, calor: 40, delante: 16 };
