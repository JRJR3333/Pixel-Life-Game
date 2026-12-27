// Ajustes y topes del motor, juntos para poder enlazarlos más adelante a un panel.
import { MUNDO } from '../comun/puerta.ts';

export interface Ajustes {
  /** Tope de puntos de pantalla por punto de dibujo: más es más nítido y más caro. */
  nitidezMaxima: number;
  /** Hasta dónde puede bajar sola si el aparato no llega. */
  nitidezMinima: number;
  /** Puntos de lado del mapa de sombras; 0 las quita. */
  sombras: number;
  /** Metros a los que la niebla empieza y tapa del todo. */
  niebla: [number, number];
  /** Metros hasta donde se ve el terreno. */
  vista: number;
  /** Cuánto dura el detalle: un trozo se parte si está a menos de esto por su lado. */
  detalle: number;
  /** Hilos que generan terreno. */
  obreros: number;
  /** Segundos como mucho que avanza el juego en una imagen. */
  pasoMaximo: number;
}

const ORDENADOR: Ajustes = { nitidezMaxima: 2, nitidezMinima: 1, sombras: 2048, niebla: [220, 480], vista: 512, detalle: 2.2, obreros: 3, pasoMaximo: 0.1 };
const MOVIL: Ajustes = { ...ORDENADOR, nitidezMaxima: 1.5, sombras: 1024, niebla: [110, 245], vista: 256, detalle: 1.5, obreros: 2 };

export const elegirAjustes = (tactil: boolean): Ajustes => (tactil ? MOVIL : ORDENADOR);

/** Cubos de lado del mundo de prueba. */
export const LADO_MUNDO = MUNDO.lado;
