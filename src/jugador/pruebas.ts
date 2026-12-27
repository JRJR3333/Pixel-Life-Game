// Panel de ajustes de desarrollador. Enseña los de todas las áreas sin saber qué hace cada uno.
import { boton, nodo } from './tactil.ts';
import type { TrucoDibujado } from './trucos.ts';

const ESTILO = `
.ju-caja.ju-pruebas{width:min(760px,94%);height:94%;padding:0;display:flex;flex-direction:column;gap:0;overflow:hidden}
.ju-pruebas header{display:flex;align-items:center;gap:12px;padding:10px 16px 10px 60px;border-bottom:1px solid rgba(255,255,255,.14)}
.ju-pruebas header p{flex:1;color:#9fd8ae}
.ju-lista{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:4px 16px 16px}
.ju-lista *{touch-action:pan-y}
.ju-lista h3{margin:14px 0 6px;font-size:16px}
.ju-truco{margin:0 0 12px}
.ju-truco>p{margin:0 0 6px}
.ju-opciones{display:flex;flex-wrap:wrap;gap:8px}
.ju-opciones .ju-boton{min-height:48px;display:flex;align-items:center;gap:8px}
.ju-opciones .ju-puesto{background:#3f7d53;border-color:#9fd8ae}
`;

export class PanelPruebas {
  readonly panel: HTMLElement;
  private readonly dice: HTMLElement;
  private readonly lista: HTMLElement;
  private readonly estilo = document.createElement('style');
  private repasar: (() => void)[] = [];

  constructor(padre: HTMLElement, cerrar: () => void) {
    this.estilo.textContent = ESTILO;
    document.head.append(this.estilo);
    this.panel = nodo(padre, 'div', 'ju-panel');
    this.panel.hidden = true;
    const caja = nodo(this.panel, 'div', 'ju-caja ju-pruebas'), cabeza = nodo(caja, 'header', '');
    nodo(cabeza, 'h2', '', 'Pruebas');
    this.dice = nodo(cabeza, 'p', '');
    this.dice.setAttribute('role', 'status');
    boton(cabeza, 'ju-seguir', 'Seguir').addEventListener('click', cerrar);
    this.lista = nodo(caja, 'div', 'ju-lista');
  }

  abrir(trucos: readonly TrucoDibujado[]): void {
    this.dice.textContent = '';
    this.lista.replaceChildren();
    this.repasar = [];
    const grupos = new Map<string, HTMLElement>();
    let sueltos: HTMLElement | null = null; // los de un solo botón van seguidos en la misma fila
    for (const t of trucos) {
      let g = grupos.get(t.grupo);
      if (!g) {
        g = nodo(this.lista, 'section', '');
        nodo(g, 'h3', '', t.grupo);
        grupos.set(t.grupo, g);
      }
      if (t.opciones || sueltos?.closest('section') !== g) {
        const fila: HTMLElement = nodo(g, 'div', 'ju-truco');
        if (t.opciones) nodo(fila, 'p', '', t.nombre);
        sueltos = nodo(fila, 'div', 'ju-opciones');
      }
      const botones: HTMLElement = sueltos!;
      if (t.opciones) sueltos = null;
      // Sin opciones, un solo botón, que está marcado cuando está encendido.
      for (const o of t.opciones ?? [{ id: undefined, nombre: t.nombre }]) {
        const b = boton(botones, '', '');
        if (o.id !== undefined && t.dibujo) b.append(t.dibujo(o.id));
        b.append(o.nombre);
        b.addEventListener('click', () => this.usar(t, o.id));
        if (t.elegida) this.repasar.push(() => {
          const puesto = t.elegida!() === (o.id ?? 'si');
          b.classList.toggle('ju-puesto', puesto);
          b.setAttribute('aria-pressed', String(puesto));
        });
      }
    }
    for (const f of this.repasar) f();
    this.lista.scrollTop = 0;
  }

  /** Si uno falla se dice aquí: no tiene por qué parar el juego. */
  private usar(t: TrucoDibujado, opcion?: string): void {
    try { this.dice.textContent = t.usar(opcion) || 'Hecho'; } catch (error) {
      console.error(`Truco ${t.id}:`, error);
      this.dice.textContent = `No ha funcionado: ${error instanceof Error ? error.message : String(error)}`;
    }
    for (const f of this.repasar) f();
  }

  destruir(): void { this.panel.remove(); this.estilo.remove(); }
}
