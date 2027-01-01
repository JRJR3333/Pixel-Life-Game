// Lo que lleva el jugador. Cada hueco guarda muchos bloques iguales.
import { FICHA_MOCHILA, leerFicha } from './fichas.ts';

/** usos: lo que le queda al primero antes de gastarse; sin esto, está nuevo o no se gasta. */
export interface Hueco { id: string; cantidad: number; usos?: number }

export class Mochila {
  readonly ficha = leerFicha('mochila', FICHA_MOCHILA);
  readonly huecos: (Hueco | null)[] = Array.from({ length: this.ficha.huecos }, () => null);
  elegido = 0;
  /** En creativo nada se gasta ni se guarda al romper. */
  sinFin = false;
  /** Sube con cada cambio: así la pantalla solo se repinta cuando hace falta. */
  version = 0;

  get enMano(): Hueco | null { return this.huecos[this.elegido]; }

  elegir(n: number): void {
    const total = Math.min(this.ficha.rapidos, this.huecos.length);
    this.elegido = ((n % total) + total) % total;
    this.version++;
  }

  /** Cambia lo que lleva en la mano por lo que hay en otro hueco. */
  traer(n: number): void {
    if (!(n in this.huecos)) return;
    [this.huecos[n], this.huecos[this.elegido]] = [this.huecos[this.elegido], this.huecos[n]];
    this.version++;
  }

  /** En creativo: deja en la mano lo elegido. */
  ponerEnMano(id: string): void { this.huecos[this.elegido] = { id, cantidad: 1 }; this.version++; }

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

  /** Guarda los que quepan y dice cuántos. */
  meter(id: string, cantidad: number): number {
    let n = 0;
    while (n < cantidad && this.guardar(id)) n++;
    return n;
  }

  cuantos(id: string): number { return this.huecos.reduce((n, h) => n + (h?.id === id ? h.cantidad : 0), 0); }

  /** Saca todos los que se piden, o ninguno. */
  sacar(id: string, cantidad: number): boolean {
    if (this.cuantos(id) < cantidad) return false;
    for (let i = this.huecos.length - 1; i >= 0 && cantidad > 0; i--) {
      const h = this.huecos[i];
      if (h?.id !== id) continue;
      const n = Math.min(h.cantidad, cantidad);
      cantidad -= n; h.cantidad -= n;
      if (!h.cantidad) this.huecos[i] = null;
    }
    this.version++;
    return true;
  }

  /** Un uso menos del útil en la mano; `dura`: los que aguanta uno nuevo. Devuelve true si se ha gastado. */
  desgastar(dura: number): boolean {
    const h = this.enMano;
    if (!h || this.sinFin) return false;
    h.usos = (h.usos ?? dura) - 1;
    this.version++;
    if (h.usos > 0) return false;
    delete h.usos;
    this.gastar();
    return true;
  }

  vaciar(): Hueco[] {
    const lleva = this.huecos.filter((h) => h !== null);
    this.huecos.fill(null);
    this.version++;
    return lleva;
  }

  aTexto(): string { return JSON.stringify({ elegido: this.elegido, huecos: this.huecos }); }

  /** Lo que no vale, o es de un bloque que ya no existe, se deja vacío. */
  deTexto(texto: string, existe: (id: string) => boolean): void {
    let g: { elegido?: unknown; huecos?: unknown } | null;
    try { g = JSON.parse(texto); } catch { return; }
    if (!Array.isArray(g?.huecos)) return;
    for (let i = 0; i < this.huecos.length; i++) {
      const h = g.huecos[i] as Partial<Hueco> | null | undefined;
      const vale = !!h && typeof h.id === 'string' && existe(h.id) && Number.isInteger(h.cantidad) && h.cantidad! > 0;
      this.huecos[i] = vale ? { id: h.id!, cantidad: Math.min(h.cantidad!, this.ficha.porHueco) } : null;
      if (vale && Number.isInteger(h.usos) && h.usos! > 0) this.huecos[i]!.usos = h.usos;
    }
    this.elegir(Number.isInteger(g.elegido) ? g.elegido as number : 0);
  }

  /** Gasta uno del hueco elegido. */
  gastar(): void {
    const h = this.enMano;
    if (!h || this.sinFin) return;
    if (--h.cantidad === 0) this.huecos[this.elegido] = null;
    this.version++;
  }
}
