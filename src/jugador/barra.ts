// Los huecos de la mochila, abajo en el centro. Se toca uno para llevarlo en la mano.
import { icono as dibujar } from './iconos.ts';
import { boton, nodo } from './tactil.ts';
import type { Mochila } from './mochila.ts';

export class Barra {
  readonly raiz: HTMLElement;
  private readonly mochila: Mochila;
  private readonly aviso: HTMLElement;
  private readonly huecos: { boton: HTMLButtonElement; color: HTMLElement; cantidad: HTMLElement; id: string }[];
  private readonly color: (id: string) => number;
  private readonly icono?: (id: string) => HTMLElement;
  private version = -1;
  private quitarAviso = 0;

  /** abrir: enseña la mochila entera y lo que se puede fabricar; sin esto no hay botón. */
  constructor(padre: HTMLElement, mochila: Mochila, color: (id: string) => number, icono?: (id: string) => HTMLElement, abrir?: () => void) {
    this.mochila = mochila; this.color = color; this.icono = icono;
    this.raiz = nodo(padre, 'div', 'ju-barra');
    this.aviso = nodo(this.raiz, 'p', 'ju-barra-aviso');
    this.aviso.setAttribute('role', 'status');
    this.aviso.hidden = true;
    this.huecos = mochila.huecos.slice(0, mochila.ficha.rapidos).map((_, i) => {
      const b = boton(this.raiz, 'ju-hueco', '');
      b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); mochila.elegir(i); });
      return { boton: b, color: nodo(b, 'span', 'ju-bloque'), cantidad: nodo(b, 'span', 'ju-cantidad'), id: '' };
    });
    if (abrir) {
      const b = boton(this.raiz, 'ju-hueco', '');
      b.append(dibujar('puntos'));
      b.setAttribute('aria-label', 'Mochila y fabricar');
      b.addEventListener('click', abrir);
    }
  }

  /** Una vez por imagen; solo toca la página si la mochila ha cambiado. */
  pintar(): void {
    if (this.version === this.mochila.version) return;
    this.version = this.mochila.version;
    this.huecos.forEach((h, i) => {
      const lleva = this.mochila.huecos[i];
      h.boton.classList.toggle('ju-elegido', i === this.mochila.elegido);
      h.boton.setAttribute('aria-label', lleva ? `${lleva.id.replaceAll('_', ' ')}, ${lleva.cantidad}` : `Hueco ${i + 1}, vacío`);
      h.color.hidden = !lleva;
      if (lleva && lleva.id !== h.id) {
        h.id = lleva.id;
        h.color.classList.toggle('ju-con-icono', !!this.icono);
        if (this.icono) h.color.replaceChildren(this.icono(lleva.id));
        else h.color.style.backgroundColor = `#${this.color(lleva.id).toString(16).padStart(6, '0')}`;
      }
      h.cantidad.textContent = lleva && lleva.cantidad > 1 ? String(lleva.cantidad) : '';
    });
  }

  avisar(texto: string): void {
    this.aviso.textContent = texto;
    this.aviso.hidden = false;
    clearTimeout(this.quitarAviso);
    this.quitarAviso = window.setTimeout(() => { this.aviso.hidden = true; }, 2000);
  }

  destruir(): void { clearTimeout(this.quitarAviso); this.raiz.remove(); }
}
