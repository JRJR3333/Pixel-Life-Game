// Lo que lleva el jugador. Cada hueco guarda muchos bloques iguales.
import { FICHA_MOCHILA, leerFicha } from './fichas.ts';

export interface Hueco { id: string; cantidad: number }

export class Mochila {
  readonly ficha = leerFicha('mochila', FICHA_MOCHILA);
  readonly huecos: (Hueco | null)[] = Array.from({ length: this.ficha.huecos }, () => null);
  elegido = 0;
  /** Sube con cada cambio: así la pantalla solo se repinta cuando hace falta. */
  version = 0;

  get enMano(): Hueco | null { return this.huecos[this.elegido]; }

  elegir(n: number): void {
    const total = this.huecos.length;
    this.elegido = ((n % total) + total) % total;
    this.version++;
  }

  /** Guarda uno: con los suyos o en el primer hueco libre. Devuelve false si no cabe. */
  guardar(id: string): boolean {
    const suyo = this.huecos.find((h) => h?.id === id && h.cantidad < this.ficha.porHueco);
    if (suyo) suyo.cantidad++;
    else {
      const libre = this.huecos.indexOf(null);
      if (libre < 0) return false;
      this.huecos[libre] = { id, cantidad: 1 };
    }
    this.version++;
    return true;
  }

  /** Gasta uno del hueco elegido. */
  gastar(): void {
    const h = this.enMano;
    if (!h) return;
    if (--h.cantidad === 0) this.huecos[this.elegido] = null;
    this.version++;
  }
}
