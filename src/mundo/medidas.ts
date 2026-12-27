// Medidas del mundo, en cubos, y cuentas para dar la vuelta por los bordes.
import { MUNDO } from '../comun/puerta.ts';

export const LADO = MUNDO.lado, ALTO = MUNDO.alto, MAR = MUNDO.mar;

/** Coordenada dentro del mundo. */
export const dentro = (v: number) => v & (LADO - 1);
/** Diferencia más corta entre dos coordenadas de un mundo que da la vuelta. */
export const corta = (d: number) => ((d + LADO / 2) & (LADO - 1)) - LADO / 2;
