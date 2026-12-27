// Cambio de prueba del bloqueo entre áreas; no se une.
// Ajustes y topes del motor, juntos para poder enlazarlos más adelante a un panel.

export interface Ajustes {
  /** Tope de puntos de pantalla por punto de dibujo: más es más nítido y más caro. */
  nitidezMaxima: number;
  /** Hasta dónde puede bajar sola si el aparato no llega. */
  nitidezMinima: number;
  /** Puntos de lado del mapa de sombras; 0 las quita. */
  sombras: number;
  /** Metros a los que la niebla empieza y tapa del todo. */
  niebla: [number, number];
  /** Segundos como mucho que avanza el juego en una imagen. */
  pasoMaximo: number;
}

const ORDENADOR: Ajustes = { nitidezMaxima: 2, nitidezMinima: 1, sombras: 2048, niebla: [60, 140], pasoMaximo: 0.1 };
const MOVIL: Ajustes = { ...ORDENADOR, nitidezMaxima: 1.5, sombras: 1024, niebla: [40, 100] };

export const elegirAjustes = (tactil: boolean): Ajustes => (tactil ? MOVIL : ORDENADOR);

/** Cubos de lado del mundo de prueba. Potencia de 2. */
export const LADO_MUNDO = 8192;
