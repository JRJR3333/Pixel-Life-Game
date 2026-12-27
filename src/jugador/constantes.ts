// Vida, hambre, sed y temperatura del cuerpo. Solo números, para poder probarlo solo.
import { FICHA_VIDA, leerFicha } from './fichas.ts';

const entre = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

export class Constantes {
  readonly ficha = leerFicha('vida', FICHA_VIDA);
  /** De 0 a 100. En hambre y sed, 100 es saciado. */
  vida = 100;
  hambre = 100;
  sed = 100;
  /** Grados del cuerpo. */
  cuerpo = this.ficha.normal;
  /** Lo último que ha hecho daño; se enseña al morir. */
  causa = '';

  /** Ajuste de desarrollador: ni daño ni hambre. No se guarda. */
  intocable = false;

  get muerto(): boolean { return this.vida <= 0; }
  /** -1 si pasa frío hasta hacerse daño, 1 si pasa calor, 0 si está bien. */
  get malestar(): -1 | 0 | 1 { return this.cuerpo < this.ficha.frio ? -1 : this.cuerpo > this.ficha.calor ? 1 : 0; }

  /** ambiente: grados del sitio. abrigo: grados que da lo que se lleva; protege del frío y no da calor. */
  avanzar(dt: number, ambiente: number, abrigo: number): void {
    if (this.muerto || this.intocable) return;
    const f = this.ficha;
    this.hambre = Math.max(0, this.hambre - (dt / (f.hambre * 60)) * 100);
    this.sed = Math.max(0, this.sed - (dt / (f.sed * 60)) * 100);
    const falta = Math.min(0, ambiente + abrigo - f.fresco), sobra = Math.max(0, ambiente - f.calido);
    const quiere = entre(f.normal + (falta + sobra) * f.influye, 25, 45);
    this.cuerpo += (quiere - this.cuerpo) * (1 - Math.exp(-dt / f.tarda));

    if (this.hambre <= 0) this.herir(f.dano * dt, 'el hambre');
    if (this.sed <= 0) this.herir(f.dano * dt, 'la sed');
    if (this.malestar) this.herir(f.dano * dt, this.malestar < 0 ? 'el frío' : 'el calor');
    if (!this.muerto && !this.malestar && this.hambre > 50 && this.sed > 50) this.vida = Math.min(100, this.vida + f.cura * dt);
  }

  herir(cuanto: number, causa: string): void {
    if (this.muerto || this.intocable || !(cuanto > 0)) return;
    this.vida = Math.max(0, this.vida - cuanto);
    this.causa = causa;
  }

  tomar(da: { hambre?: number; sed?: number; vida?: number }): void {
    if (this.muerto) return;
    for (const k of ['hambre', 'sed', 'vida'] as const) this[k] = entre(this[k] + (da[k] ?? 0), 0, 100);
  }

  /** Puntos de vida que cuesta llegar al suelo a esa velocidad (m/s). */
  caida(rapidez: number, gravedad: number): number {
    return Math.max(0, (rapidez * rapidez) / (2 * gravedad) - this.ficha.caidaLibre) * this.ficha.caidaDano;
  }

  revivir(): void {
    this.vida = this.hambre = this.sed = 100;
    this.cuerpo = this.ficha.normal;
    this.causa = '';
  }

  datos(): Record<string, number> { return { vida: this.vida, hambre: this.hambre, sed: this.sed, cuerpo: this.cuerpo }; }

  /** Lo que falte o no valga se queda como en una partida nueva. */
  deDatos(d: unknown): void {
    const g = (d ?? {}) as Record<string, unknown>;
    for (const k of ['vida', 'hambre', 'sed'] as const) if (Number.isFinite(g[k])) this[k] = entre(g[k] as number, 0, 100);
    if (Number.isFinite(g.cuerpo)) this.cuerpo = entre(g.cuerpo as number, 25, 45);
  }
}
