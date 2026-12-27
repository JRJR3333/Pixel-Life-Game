// Lo que hay tirado por el mundo: cosas sueltas y los bultos que deja el jugador al morir.
import { CUBO, Estado, MUNDO, copiaCercana, envolver, type EstadoEn, type Monton, type Punto, type Vista } from '../comun/puerta.ts';
import { FICHA_SUELO, leerFicha } from './fichas.ts';

const LADO = MUNDO.lado * CUBO;
const CAE = 8; // m/s

export interface Tirado {
  en: Punto;
  /** Una cosa suelta lleva un montón; un bulto, todo lo que llevaba el jugador. */
  lleva: Monton[];
  bulto: boolean;
  /** Segundos que le quedan. */
  queda: number;
}

export class Suelo {
  readonly ficha = leerFicha('suelo', FICHA_SUELO);
  cosas: Tirado[] = [];
  private segundos = 0;
  private readonly estadoEn: EstadoEn;

  constructor(estadoEn: EstadoEn) { this.estadoEn = estadoEn; }

  get bultos(): Tirado[] { return this.cosas.filter((c) => c.bulto); }

  soltar(m: Monton, en: Punto): void {
    if (!(m.cantidad > 0)) return;
    // Lo igual que cae al lado se junta: así un árbol entero no son cientos de cosas.
    const junto = this.cosas.find((c) => !c.bulto && c.lleva[0].id === m.id && lejos(c.en, en) < this.ficha.junta);
    if (junto) { junto.lleva[0].cantidad += m.cantidad; junto.queda = this.ficha.dura * 60; return; }
    this.anadir({ en: { ...en }, lleva: [{ ...m }], bulto: false, queda: this.ficha.dura * 60 }, this.ficha.maximo);
  }

  dejarBulto(lleva: Monton[], en: Punto): void {
    if (lleva.length) this.anadir({ en: { ...en }, lleva, bulto: true, queda: this.ficha.dura * 60 }, this.ficha.bultos);
  }

  /** Al pasar del máximo se pierde lo más antiguo de su clase. */
  private anadir(t: Tirado, maximo: number): void {
    this.cosas.push(t);
    const suyos = this.cosas.filter((c) => c.bulto === t.bulto);
    if (suyos.length > maximo) this.cosas.splice(this.cosas.indexOf(suyos[0]), 1);
  }

  /** guardar: mete en la mochila lo que quepa y devuelve cuántos han entrado. */
  avanzar(dt: number, jugador: Punto, guardar: (m: Monton) => number): void {
    this.segundos += dt;
    for (const c of this.cosas) {
      c.queda -= dt;
      const x = Math.floor(c.en.x / CUBO), z = Math.floor(c.en.z / CUBO);
      const y = Math.ceil(c.en.y / CUBO - 1e-6) - 1, debajo = this.estadoEn(x, y, z);
      if (debajo !== Estado.solido && debajo !== Estado.sinCargar) c.en.y = Math.max(y * CUBO, c.en.y - CAE * dt);
      if (c.en.y < 0) c.queda = 0;
      if (lejos(c.en, jugador) > this.ficha.alcance) continue;
      for (const m of c.lleva) m.cantidad -= guardar(m);
      c.lleva = c.lleva.filter((m) => m.cantidad > 0);
    }
    this.cosas = this.cosas.filter((c) => c.queda > 0 && c.lleva.length > 0);
  }

  vistas(cerca: Punto): Vista[] {
    return this.cosas.map((c) => ({
      figura: c.bulto ? 'cesta' : c.lleva[0].id, gesto: 'quieto', fase: this.segundos, giro: 0,
      x: copiaCercana(c.en.x, cerca.x, LADO), y: c.en.y, z: copiaCercana(c.en.z, cerca.z, LADO),
    }));
  }

  datos(): Tirado[] { return this.cosas; }

  deDatos(d: unknown, existe: (id: string) => boolean): void {
    if (!Array.isArray(d)) return;
    for (const t of d as Partial<Tirado>[]) {
      const p = t?.en;
      if (!p || ![p.x, p.y, p.z, t.queda].every(Number.isFinite) || !Array.isArray(t.lleva)) continue;
      const lleva = t.lleva.filter((m) => m && typeof m.id === 'string' && existe(m.id) && Number.isInteger(m.cantidad) && m.cantidad > 0);
      if (lleva.length) this.cosas.push({ en: { x: envolver(p.x, LADO), y: p.y, z: envolver(p.z, LADO) }, lleva, bulto: !!t.bulto, queda: t.queda! });
    }
  }
}

const lejos = (a: Punto, b: Punto): number =>
  Math.hypot(copiaCercana(a.x, b.x, LADO) - b.x, a.y - b.y, copiaCercana(a.z, b.z, LADO) - b.z);
