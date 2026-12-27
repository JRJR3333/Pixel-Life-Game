// Cuentas del mapa: colores del terreno visto desde arriba y qué parte del mundo se ha descubierto. Sin pantalla.
import { envolver, MUNDO } from '../comun/puerta.ts';

/** El terreno desde arriba: `lado` × `lado` columnas separadas `paso` cubos. Índice: i + lado * k. */
export interface Relieve { alturas: Int16Array; bloques: Uint16Array; agua: Int16Array }
/** Lo calcula Motor en un hilo aparte. Coordenadas y paso, en cubos. */
export type PedirRelieve = (x0: number, z0: number, paso: number, lado: number) => Promise<Relieve>;

/** Color de cada bloque por su número, 0xRRGGBB. */
export interface Colores { bloques: number[]; agua: number }

/** RGBA de una pieza. Las cuestas que miran al norte salen más claras, y el agua honda, más oscura. */
export function pintarPieza(r: Relieve, colores: Colores, paso: number): Uint8ClampedArray<ArrayBuffer> {
  const { alturas, bloques, agua } = r, n = alturas.length, lado = Math.sqrt(n);
  const salida = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    let color: number, luz: number;
    if (agua[i]) {
      color = colores.agua;
      luz = 1.1 - Math.min(0.4, (agua[i] - alturas[i]) * 0.02);
    } else {
      color = colores.bloques[bloques[i]];
      // La primera fila no tiene vecina al norte: usa la cuesta de la siguiente.
      const a = i < lado ? i : i - lado, cuesta = (alturas[a + lado] - alturas[a]) / paso;
      luz = 1 - Math.max(-0.3, Math.min(0.3, cuesta * 0.5));
    }
    salida[i * 4] = (color >> 16) * luz;
    salida[i * 4 + 1] = ((color >> 8) & 255) * luz;
    salida[i * 4 + 2] = (color & 255) * luz;
    salida[i * 4 + 3] = 255;
  }
  return salida;
}

/** Cubos de lado de cada celda de lo descubierto: 8 m. */
export const CELDA = 32;
export const CELDAS = MUNDO.lado / CELDA;

/** Qué celdas se han visto, un bit cada una: 8 KB para todo el mundo. */
export class Descubierto {
  private readonly bits = new Uint8Array(CELDAS * CELDAS / 8);

  tiene(i: number, k: number): boolean {
    const n = i + k * CELDAS;
    return (this.bits[n >> 3] & (1 << (n & 7))) !== 0;
  }

  /** Marca lo que hay a `radio` cubos o menos; da la vuelta por los bordes. Devuelve si había algo nuevo. */
  marcar(x: number, z: number, radio: number): boolean {
    let nuevo = false;
    const ci = Math.floor(x / CELDA), ck = Math.floor(z / CELDA), r = Math.ceil(radio / CELDA);
    for (let k = ck - r; k <= ck + r; k++) for (let i = ci - r; i <= ci + r; i++) {
      if (Math.hypot((i + 0.5) * CELDA - x, (k + 0.5) * CELDA - z) > radio) continue;
      const n = envolver(i, CELDAS) + envolver(k, CELDAS) * CELDAS, bit = 1 << (n & 7);
      if (this.bits[n >> 3] & bit) continue;
      this.bits[n >> 3] |= bit;
      nuevo = true;
    }
    return nuevo;
  }

  aTexto(): string {
    let s = '';
    for (const b of this.bits) s += String.fromCharCode(b);
    return btoa(s);
  }

  /** Un texto que no vale se ignora: se empieza sin nada descubierto. */
  deTexto(texto: string): void {
    let s: string;
    try { s = atob(texto); } catch { return; }
    if (s.length !== this.bits.length) return;
    for (let i = 0; i < s.length; i++) this.bits[i] = s.charCodeAt(i);
  }
}
