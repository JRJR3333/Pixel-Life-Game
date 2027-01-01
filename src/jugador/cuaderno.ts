// Panel que para el juego: fabricar y el poblado de cerca, un trato con alguien, o la muerte.
import type { Avance, Monton, Poblado, Receta, Trato } from '../comun/puerta.ts';
import { boton, nodo } from './tactil.ts';

const ESTILO = `
.ju-panel.ju-sobre{background:rgba(12,14,12,.3);align-items:flex-start;padding:calc(14px + env(safe-area-inset-top)) 0 calc(64px + env(safe-area-inset-bottom))}
.ju-caja.ju-cuaderno{width:min(400px,94%);max-height:100%;padding:12px 14px}
.ju-caja.ju-bolsa{display:flex;flex-direction:column;gap:8px;height:min(100%,330px);overflow:hidden}
.ju-hojas{display:flex;gap:6px;flex:none}
.ju-hojas .ju-boton{padding:0 11px;background:none;border-color:transparent;color:#d5d3ca;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ju-hojas .ju-boton[aria-pressed=true]{color:#fff;border-color:transparent transparent var(--vivo);border-radius:0;font-weight:800}
.ju-hojas .ju-cerrar{flex:none;width:44px;padding:0;margin-left:auto;background:var(--fondo);border-color:var(--filo);color:#fff;font-size:20px}
.ju-hoja{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;display:grid;gap:8px;align-content:start}.ju-hoja *{touch-action:pan-y}
.ju-hoja h3{margin:6px 0 0;font-size:16px}
.ju-hoja.ju-partida{display:grid;grid-template-columns:188px 1fr;gap:14px;overflow:hidden;align-content:stretch}
.ju-casillas{display:grid;grid-template-columns:repeat(3,56px);gap:7px;align-content:start;overflow-y:auto;min-height:0;padding:2px}
.ju-casillas.ju-anchas{grid-template-columns:repeat(auto-fill,56px)}
.ju-boton.ju-casilla{position:relative;width:56px;height:56px;padding:2px;display:grid;place-items:center;background:rgba(0,0,0,.35);border-color:rgba(233,230,220,.3)}
.ju-casilla.ju-elegida{border:3px solid var(--vivo)}
.ju-casilla.ju-falta .ju-dibujo{opacity:.4}
.ju-casilla .ju-dibujo{width:44px;height:44px}
.ju-detalle{display:flex;flex-direction:column;gap:5px;min-height:0;overflow-y:auto}
.ju-detalle b{font-size:17px;line-height:1.15}
.ju-detalle .ju-boton{margin-top:auto;flex:none}
.ju-pide{display:flex;align-items:center;gap:6px;font-size:14px;font-weight:400;line-height:1.15}.ju-pide.ju-no{color:#ffb09e}
.ju-pide .ju-dibujo{width:30px;height:30px}
.ju-receta{display:flex;align-items:center;gap:10px}
.ju-dibujo{flex:none;width:36px;height:36px;image-rendering:pixelated;border-radius:4px;object-fit:contain}
.ju-boton:disabled{opacity:.45;cursor:default}
`;

export interface Bolsa {
  recetas: readonly Receta[];
  /** ¿Está al lado lo que pide la receta? */
  cerca(bloque: string): boolean;
  poblado: { p: Poblado; a: Avance; metros: number } | null;
  hacer(r: Receta): void;
  huecos: readonly (Monton | null)[];
  elegido: number;
  /** En creativo, todo lo que hay, para cogerlo; null en supervivencia. */
  todo: readonly string[] | null;
  coger(id: string): void;
  llevar(hueco: number): void;
}
export interface Cosas { nombre(id: string): string; dibujo(id: string): HTMLElement; tiene(id: string): number }
const contar = (m: Monton, cosas: Cosas): string => `${m.cantidad} × ${cosas.nombre(m.id)}`;

export class Cuaderno {
  readonly panel: HTMLElement;
  private readonly caja: HTMLElement;
  private readonly estilo = document.createElement('style');
  private readonly cosas: Cosas;
  private readonly cerrar: () => void;
  private hoja: 'todo' | 'fabricar' | 'mochila' | 'poblado' = 'fabricar';
  private elegida = '';

  constructor(padre: HTMLElement, cosas: Cosas, cerrar: () => void) {
    this.cosas = cosas; this.cerrar = cerrar;
    this.estilo.textContent = ESTILO;
    document.head.append(this.estilo);
    this.panel = nodo(padre, 'div', 'ju-panel');
    this.panel.hidden = true;
    this.caja = nodo(this.panel, 'div', 'ju-caja ju-cuaderno');
  }

  bolsa(b: Bolsa): void {
    const { recetas, cerca, poblado } = b, arriba = this.caja.querySelector('.ju-casillas,.ju-hoja')?.scrollTop ?? 0;
    this.abrir(true);
    const cabeza = nodo(this.caja, 'div', 'ju-hojas');
    if (this.hoja === 'poblado' && !poblado) this.hoja = 'fabricar';
    if (b.todo && this.hoja === 'fabricar') this.hoja = 'todo'; // en creativo no hace falta fabricar
    for (const [id, nombre] of [b.todo ? ['todo', 'Bloques'] as const : ['fabricar', 'Fabricar'] as const, ['mochila', 'Mochila'], ['poblado', poblado?.p.nombre]] as const) {
      if (!nombre) continue;
      const h = boton(cabeza, '', nombre);
      h.setAttribute('aria-pressed', String(this.hoja === id));
      h.addEventListener('click', () => { this.hoja = id; this.bolsa(b); });
    }
    const cerrar = boton(cabeza, 'ju-cerrar', '×');
    cerrar.setAttribute('aria-label', 'Cerrar');
    cerrar.addEventListener('click', this.cerrar);
    const h = nodo(this.caja, 'section', 'ju-hoja');
    if (this.hoja === 'poblado') this.poblado(h, poblado!);
    else if (this.hoja === 'mochila') this.mochila(h, b);
    else if (this.hoja === 'todo') this.todo(h, b);
    else if (recetas.length) this.fabricar(h, b, this.mejores(recetas, cerca));
    else nodo(h, 'p', '', 'Todavía no sabes fabricar nada.');
    const lista = this.caja.querySelector('.ju-casillas,.ju-hoja');
    if (lista) lista.scrollTop = arriba;
  }

  private fabricar(h: HTMLElement, b: Bolsa, recetas: readonly Receta[]): void {
    h.classList.add('ju-partida');
    const lista = nodo(h, 'div', 'ju-casillas'), r = recetas.find((x) => x.da.id === this.elegida) ?? recetas[0];
    for (const x of recetas) {
      const c = this.casilla(lista, x.da, x === r);
      c.classList.toggle('ju-falta', this.falta(x, b.cerca) > 0);
      c.addEventListener('click', () => { this.elegida = x.da.id; this.bolsa(b); });
    }
    const d = nodo(h, 'div', 'ju-detalle'), lejos = !!r.junto && !b.cerca(r.junto);
    nodo(d, 'b', '', this.cosas.nombre(r.da.id) + (r.da.cantidad > 1 ? ` × ${r.da.cantidad}` : ''));
    for (const m of r.pide) {
      const tiene = this.cosas.tiene(m.id), fila = nodo(d, 'div', `ju-pide${tiene < m.cantidad ? ' ju-no' : ''}`);
      fila.append(this.cosas.dibujo(m.id));
      nodo(fila, 'span', '', `${contar(m, this.cosas)}\nTienes ${tiene}`).style.whiteSpace = 'pre-line';
    }
    if (r.junto) nodo(d, 'div', `ju-pide${lejos ? ' ju-no' : ''}`, `${lejos ? 'Hay que estar' : 'Estás'} junto a: ${this.cosas.nombre(r.junto)}`);
    const hacer = boton(d, 'ju-seguir', 'Fabricar');
    hacer.disabled = this.falta(r, b.cerca) > 0;
    hacer.addEventListener('click', () => { this.elegida = r.da.id; b.hacer(r); });
  }

  private mochila(h: HTMLElement, b: Bolsa): void {
    nodo(h, 'p', '', 'Toca algo para llevarlo en la mano.');
    const lista = nodo(h, 'div', 'ju-casillas ju-anchas');
    b.huecos.forEach((x, i) => {
      const c = this.casilla(lista, x, i === b.elegido);
      c.addEventListener('click', () => b.llevar(i));
    });
  }

  private todo(h: HTMLElement, b: Bolsa): void {
    nodo(h, 'p', '', 'Toca algo para llevarlo en la mano. No se gasta.');
    const lista = nodo(h, 'div', 'ju-casillas ju-anchas');
    for (const id of b.todo!) this.casilla(lista, { id, cantidad: 1 }, id === b.huecos[b.elegido]?.id).addEventListener('click', () => b.coger(id));
  }

  private casilla(padre: HTMLElement, x: Monton | null, elegida: boolean): HTMLButtonElement {
    const c = boton(padre, `ju-casilla${elegida ? ' ju-elegida' : ''}`, '');
    c.setAttribute('aria-label', x ? contar(x, this.cosas) : 'Vacío');
    c.setAttribute('aria-pressed', String(elegida));
    if (x) c.append(this.cosas.dibujo(x.id));
    if (x && x.cantidad > 1) nodo(c, 'span', 'ju-cantidad', String(x.cantidad));
    return c;
  }

  /** sobre: la bolsa va encima del juego, sin tapar los mandos; un trato o la muerte, en el centro. */
  private abrir(sobre: boolean): void {
    this.panel.classList.toggle('ju-sobre', sobre);
    this.caja.classList.toggle('ju-bolsa', sobre);
    this.caja.replaceChildren();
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
    nodo(h, 'p', '', `${a.era}. ${p.personas} personas, a ${Math.round(metros)} m.`);
    if (a.problema) { nodo(h, 'h3', '', 'Su problema'); nodo(h, 'p', '', a.problema); }
    if (a.ayuda) { nodo(h, 'h3', '', 'Cómo ayudar'); nodo(h, 'p', '', a.ayuda); }
    nodo(h, 'h3', '', 'Lo que saben');
    nodo(h, 'p', '', a.sabe.length ? a.sabe.join(', ') : 'Nada todavía.');
  }

  trato(quien: string, t: Trato, aceptar: () => void): void {
    this.abrir(false);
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
    this.abrir(false);
    nodo(this.caja, 'h2', '', 'Has muerto');
    nodo(this.caja, 'p', '', `Te ha matado ${causa}.${bulto
      ? `\nLo que llevabas está donde caíste, marcado en el mapa. Dura ${minutos} minutos de juego.` : ''}`);
    boton(this.caja, 'ju-seguir', 'Seguir jugando').addEventListener('click', this.cerrar);
  }

  destruir(): void { this.panel.remove(); this.estilo.remove(); }
}
