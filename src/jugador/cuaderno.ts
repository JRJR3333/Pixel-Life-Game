// Panel que para el juego: fabricar y el poblado de cerca, un trato con alguien, o la muerte.
import type { Avance, Monton, Poblado, Receta, Trato } from '../comun/puerta.ts';
import { boton, nodo } from './tactil.ts';

const ESTILO = `
.ju-caja.ju-cuaderno{width:min(720px,94%);padding:16px}
.ju-hojas{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:20px;align-items:start}
.ju-hoja{display:grid;gap:8px}
.ju-hoja h3{margin:0;font-size:16px}
.ju-receta{display:flex;align-items:center;gap:10px;padding:6px 0;border-top:1px solid rgba(255,255,255,.14)}
.ju-receta div{flex:1}.ju-receta small{display:block;font-weight:400;font-size:13px;color:#c3ccd3}
.ju-dibujo{flex:none;width:32px;height:32px;image-rendering:pixelated;border-radius:4px}
.ju-pie{position:sticky;bottom:0;box-shadow:0 0 0 16px #1b2126}
.ju-boton:disabled{opacity:.45;cursor:default}
`;

export interface Cosas { nombre(id: string): string; dibujo(id: string): HTMLElement; tiene(id: string): number }
const contar = (m: Monton, cosas: Cosas): string => `${m.cantidad} × ${cosas.nombre(m.id)}`;

export class Cuaderno {
  readonly panel: HTMLElement;
  private readonly caja: HTMLElement;
  private readonly estilo = document.createElement('style');
  private readonly cosas: Cosas;
  private readonly cerrar: () => void;

  constructor(padre: HTMLElement, cosas: Cosas, cerrar: () => void) {
    this.cosas = cosas; this.cerrar = cerrar;
    this.estilo.textContent = ESTILO;
    document.head.append(this.estilo);
    this.panel = nodo(padre, 'div', 'ju-panel');
    this.panel.hidden = true;
    this.caja = nodo(this.panel, 'div', 'ju-caja ju-cuaderno');
  }

  /** cerca: ¿está al lado lo que pide la receta? */
  bolsa(recetas: readonly Receta[], cerca: (bloque: string) => boolean, poblado: { p: Poblado; a: Avance; metros: number } | null, hacer: (r: Receta) => void): void {
    const arriba = this.caja.scrollTop;
    this.caja.replaceChildren();
    const hojas = nodo(this.caja, 'div', 'ju-hojas');
    const h = nodo(hojas, 'section', 'ju-hoja');
    nodo(h, 'h2', '', 'Fabricar');
    if (!recetas.length) nodo(h, 'p', '', 'Todavía no sabes fabricar nada.');
    for (const r of this.mejores(recetas, cerca)) {
      const fila = nodo(h, 'div', 'ju-receta'), falta = !!r.junto && !cerca(r.junto);
      fila.append(this.cosas.dibujo(r.da.id));
      const texto = nodo(fila, 'div', '', this.cosas.nombre(r.da.id) + (r.da.cantidad > 1 ? ` × ${r.da.cantidad}` : ''));
      nodo(texto, 'small', '', r.pide.map((m) => `${this.cosas.nombre(m.id)} ${this.cosas.tiene(m.id)}/${m.cantidad}`).join(' · '));
      if (r.junto) nodo(texto, 'small', '', `${falta ? 'Hay que estar' : 'Estás'} junto a: ${this.cosas.nombre(r.junto)}`);
      const b = boton(fila, '', 'Hacer');
      b.disabled = this.falta(r, cerca) > 0;
      b.addEventListener('click', () => hacer(r));
    }
    if (poblado) this.poblado(nodo(hojas, 'section', 'ju-hoja'), poblado);
    this.pie('Seguir');
    this.caja.scrollTop = arriba;
  }

  /** Cuánto falta para poder hacerla, de 0 (nada) en adelante. */
  private falta(r: Receta, cerca: (bloque: string) => boolean): number {
    return r.pide.reduce((n, m) => n + 1 - Math.min(1, this.cosas.tiene(m.id) / m.cantidad), r.junto && !cerca(r.junto) ? 1 : 0);
  }

  /** Lo mismo se puede hacer con varios materiales: de cada cosa, solo la receta que está más cerca de salir. */
  private mejores(recetas: readonly Receta[], cerca: (bloque: string) => boolean): Receta[] {
    const una = new Map<string, Receta>();
    for (const r of recetas) {
      const otra = una.get(r.da.id);
      if (!otra || this.falta(r, cerca) < this.falta(otra, cerca)) una.set(r.da.id, r);
    }
    return [...una.values()].sort((a, b) => Number(this.falta(a, cerca) > 0) - Number(this.falta(b, cerca) > 0));
  }

  private poblado(h: HTMLElement, { p, a, metros }: { p: Poblado; a: Avance; metros: number }): void {
    nodo(h, 'h2', '', p.nombre);
    nodo(h, 'p', '', `${a.era}. ${p.personas} personas, a ${Math.round(metros)} m.`);
    if (a.problema) { nodo(h, 'h3', '', 'Su problema'); nodo(h, 'p', '', a.problema); }
    if (a.ayuda) { nodo(h, 'h3', '', 'Cómo ayudar'); nodo(h, 'p', '', a.ayuda); }
    nodo(h, 'h3', '', 'Lo que saben');
    nodo(h, 'p', '', a.sabe.length ? a.sabe.join(', ') : 'Nada todavía.');
  }

  trato(quien: string, t: Trato, aceptar: () => void): void {
    this.caja.replaceChildren();
    nodo(this.caja, 'h2', '', quien);
    for (const [titulo, m] of [['Te pide', t.pide], ['Te da', t.da]] as const) {
      const fila = nodo(this.caja, 'div', 'ju-receta');
      fila.append(this.cosas.dibujo(m.id));
      nodo(fila, 'div', '', `${titulo}: ${contar(m, this.cosas)}`);
    }
    const tienes = this.cosas.tiene(t.pide.id), b = boton(this.caja, 'ju-seguir', 'Cambiar');
    if (tienes < t.pide.cantidad) { b.disabled = true; nodo(this.caja, 'p', '', `Llevas ${contar({ id: t.pide.id, cantidad: tienes }, this.cosas)}.`); }
    b.addEventListener('click', aceptar);
    boton(this.caja, '', 'Ahora no').addEventListener('click', this.cerrar);
  }

  muerte(causa: string, bulto: boolean, minutos: number): void {
    this.caja.replaceChildren();
    nodo(this.caja, 'h2', '', 'Has muerto');
    nodo(this.caja, 'p', '', `Te ha matado ${causa}.${bulto
      ? `\nLo que llevabas está donde caíste, marcado en el mapa. Dura ${minutos} minutos de juego.` : ''}`);
    this.pie('Seguir jugando');
  }

  /** Se queda a la vista aunque la lista sea larga. */
  private pie(texto: string): void { boton(this.caja, 'ju-seguir ju-pie', texto).addEventListener('click', this.cerrar); }

  destruir(): void { this.panel.remove(); this.estilo.remove(); }
}
