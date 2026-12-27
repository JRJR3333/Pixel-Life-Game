// Barras de vida, letreros, lo que dice la mira y el destello al hacerse daño. Solo toca la página cuando algo cambia.
import type { Constantes } from './constantes.ts';
import { nodo } from './tactil.ts';

const ESTILO = `
.ju-estado{position:absolute;left:calc(12px + env(safe-area-inset-left));top:calc(62px + env(safe-area-inset-top));display:grid;gap:4px;font-size:12px;text-shadow:0 0 3px #000,0 0 3px #000}
.ju-medida{display:flex;align-items:center;gap:6px}.ju-medida>span:first-child{width:46px}
.ju-tubo{width:72px;height:8px;border-radius:4px;background:rgba(20,24,28,.6);overflow:hidden}
.ju-tubo i{display:block;height:100%;border-radius:4px}
.ju-poco .ju-tubo{outline:1.5px solid #fff}
.ju-letreros{position:absolute;left:50%;top:calc(66px + env(safe-area-inset-top));transform:translateX(-50%);width:max-content;max-width:min(52%,420px);display:grid;gap:6px;justify-items:center}
@media(max-aspect-ratio:1){.ju-letreros{top:calc(150px + env(safe-area-inset-top));max-width:86%}}
.ju-letrero{margin:0;padding:7px 14px;border-radius:10px;background:rgba(20,24,28,.8);text-align:center}
.ju-letrero-grande{font-size:16px;background:#3f7d53}
.ju-senala{position:absolute;left:50%;top:calc(50% + 18px);transform:translateX(-50%);margin:0;white-space:nowrap;text-shadow:0 0 3px #000,0 0 3px #000}
.ju-dano{position:absolute;inset:0;box-shadow:inset 0 0 90px 20px #b3261e;opacity:0;transition:opacity .5s}
.ju-dano.ju-ahora{opacity:.8;transition:none}
`;
const BARRAS = [['vida', 'Vida', '#e0564b'], ['hambre', 'Hambre', '#e3a13b'], ['sed', 'Sed', '#4ba3e0']] as const;
const POCO = 20;
const MAXIMO = 3; // letreros a la vez

export class Letreros {
  readonly raiz: HTMLElement;
  private readonly estilo = document.createElement('style');
  private readonly barras: { caja: HTMLElement; dentro: HTMLElement; visto: number }[];
  private readonly grados: HTMLElement;
  private readonly lista: HTMLElement;
  private readonly senala: HTMLElement;
  private readonly dano: HTMLElement;
  private readonly relojes = new Set<number>();
  private textoGrados = '';

  constructor(padre: HTMLElement) {
    this.estilo.textContent = ESTILO;
    document.head.append(this.estilo);
    this.raiz = nodo(padre, 'div', '');
    this.dano = nodo(this.raiz, 'div', 'ju-dano');
    const estado = nodo(this.raiz, 'div', 'ju-estado');
    this.barras = BARRAS.map(([, nombre, color]) => {
      const caja = nodo(estado, 'div', 'ju-medida');
      nodo(caja, 'span', '', nombre);
      const dentro = nodo(nodo(caja, 'span', 'ju-tubo'), 'i', '');
      dentro.style.background = color;
      caja.setAttribute('role', 'img');
      return { caja, dentro, visto: -1 };
    });
    this.grados = nodo(estado, 'div', '');
    this.lista = nodo(this.raiz, 'div', 'ju-letreros');
    this.lista.setAttribute('role', 'status');
    this.senala = nodo(this.raiz, 'p', 'ju-senala');
  }

  /** ambiente: grados del sitio; null si no se sabe. */
  pintar(c: Constantes, ambiente: number | null, senala: string): void {
    BARRAS.forEach(([clave, nombre], i) => {
      const b = this.barras[i], v = Math.ceil(c[clave]);
      if (v === b.visto) return;
      b.visto = v;
      b.dentro.style.width = `${v}%`;
      b.caja.classList.toggle('ju-poco', v <= POCO);
      b.caja.setAttribute('aria-label', `${nombre}: ${v} de 100`);
    });
    const riesgo = c.malestar < 0 ? 'Tienes frío' : c.malestar > 0 ? 'Tienes calor' : '';
    const texto = [ambiente === null ? '' : `${Math.round(ambiente)} °C`, riesgo].filter(Boolean).join(' · ');
    if (texto !== this.textoGrados) this.grados.textContent = this.textoGrados = texto;
    if (senala !== this.senala.textContent) this.senala.textContent = senala;
  }

  decir(texto: string, segundos: number, grande = false): void {
    const ultimo = this.lista.lastElementChild;
    if (ultimo?.textContent === texto) return; // ya se está leyendo
    const p = nodo(this.lista, 'p', `ju-letrero${grande ? ' ju-letrero-grande' : ''}`, texto);
    while (this.lista.childElementCount > MAXIMO) this.lista.firstElementChild!.remove();
    const reloj = window.setTimeout(() => { p.remove(); this.relojes.delete(reloj); }, segundos * 1000);
    this.relojes.add(reloj);
  }

  herido(): void {
    this.dano.classList.add('ju-ahora');
    const reloj = window.setTimeout(() => { this.dano.classList.remove('ju-ahora'); this.relojes.delete(reloj); }, 80);
    this.relojes.add(reloj);
  }

  destruir(): void { for (const r of this.relojes) clearTimeout(r); this.raiz.remove(); this.estilo.remove(); }
}
