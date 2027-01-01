// Barras de vida, letreros, lo que dice la mira y el destello al hacerse daño. Solo toca la página cuando algo cambia.
import type { Constantes } from './constantes.ts';
import { cara, emblema, icono } from './iconos.ts';
import { nodo } from './tactil.ts';

const ESTILO = `
.ju-estado{position:absolute;left:calc(18px + env(safe-area-inset-left));top:calc(14px + env(safe-area-inset-top));display:flex;gap:12px;font-size:12px;text-shadow:0 0 3px #000,0 0 3px #000}
.ju-cara{position:relative;width:76px;height:76px;border-radius:50%;border:8px solid var(--fondo);box-shadow:0 0 0 2px var(--filo)}
.ju-cara div{width:100%;height:100%;border-radius:50%;overflow:hidden;background:#8fb0b5;display:grid;place-items:end center}
.ju-cara div .ju-icono{width:54px;height:54px}
.ju-era{position:absolute;right:-14px;bottom:-12px;width:36px;height:36px}.ju-era .ju-icono{width:100%;height:100%}
.ju-medidas{display:grid;gap:2px;align-content:start}
.ju-medida{display:flex;align-items:center;gap:6px;height:17px;white-space:nowrap}.ju-medida .ju-icono{width:17px;height:17px;filter:drop-shadow(0 1px 1px #000)}
.ju-tubo{width:116px;height:11px;border:2px solid rgba(0,0,0,.6);background:rgba(0,0,0,.5)}
.ju-tubo i{display:block;height:100%;box-shadow:inset 0 2px rgba(255,255,255,.3)}
.ju-poco .ju-tubo{outline:2px solid #fff}
.ju-letreros{position:absolute;left:50%;top:calc(14px + env(safe-area-inset-top));transform:translateX(-50%);width:max-content;max-width:min(40%,420px);display:grid;gap:6px;justify-items:center}
@media(max-aspect-ratio:1){.ju-letreros{top:calc(150px + env(safe-area-inset-top));max-width:86%}}
.ju-letrero{margin:0;padding:7px 14px;border-radius:10px;background:var(--panel);text-align:center}
.ju-letrero-grande{font-size:16px;background:#ffb648;color:#231a0c}
.ju-senala{position:absolute;left:50%;top:calc(50% + 18px);transform:translateX(-50%);margin:0;white-space:nowrap;text-shadow:0 0 3px #000,0 0 3px #000}
.ju-dano{position:absolute;inset:0;box-shadow:inset 0 0 90px 20px #b3261e;opacity:0;transition:opacity .5s}
.ju-dano.ju-ahora{opacity:.8;transition:none}
`;
const BARRAS = [['vida', 'Vida', '#e2483d', 'vida'], ['hambre', 'Hambre', '#e9a23b', 'comer'], ['sed', 'Sed', '#55b3e6', 'agua']] as const;
const BIEN = '#9ccb5f', FRIO = '#7fd0ff', CALOR = '#ff7a4d';
const CUERPO = [32, 42]; // grados que caben en la barra de temperatura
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
  private readonly calor: HTMLElement;
  private readonly era: HTMLElement;
  private textoGrados = '';
  private grado = NaN;
  private puesto = -1;

  /** conMedidas: vida, hambre, sed y temperatura. */
  constructor(padre: HTMLElement, conMedidas: boolean) {
    this.estilo.textContent = ESTILO;
    document.head.append(this.estilo);
    this.raiz = nodo(padre, 'div', '');
    this.dano = nodo(this.raiz, 'div', 'ju-dano');
    const estado = nodo(this.raiz, 'div', 'ju-estado');
    const quien = nodo(estado, 'div', 'ju-cara');
    nodo(quien, 'div', '').append(cara());
    this.era = nodo(quien, 'span', 'ju-era');
    const medidas = nodo(estado, 'div', 'ju-medidas');
    medidas.hidden = !conMedidas;
    this.barras = BARRAS.map(([, , color, dibujo]) => {
      const caja = nodo(medidas, 'div', 'ju-medida');
      caja.append(icono(dibujo, color));
      const dentro = nodo(nodo(caja, 'span', 'ju-tubo'), 'i', '');
      dentro.style.background = color;
      caja.setAttribute('role', 'img');
      return { caja, dentro, visto: -1 };
    });
    const temperatura = nodo(medidas, 'div', 'ju-medida');
    temperatura.append(icono('calor', BIEN));
    this.calor = nodo(nodo(temperatura, 'span', 'ju-tubo'), 'i', '');
    this.grados = nodo(temperatura, 'span', '');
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
    const grado = Math.round(c.cuerpo * 5) / 5;
    if (grado !== this.grado) {
      this.grado = grado;
      this.calor.style.width = `${Math.min(100, Math.max(4, ((grado - CUERPO[0]) / (CUERPO[1] - CUERPO[0])) * 100))}%`;
      this.calor.style.background = grado < c.ficha.frio + 1 ? FRIO : grado > c.ficha.calor - 1 ? CALOR : BIEN;
    }
    const riesgo = c.malestar < 0 ? 'Tienes frío' : c.malestar > 0 ? 'Tienes calor' : '';
    const texto = [ambiente === null ? '' : `${Math.round(ambiente)} °C`, riesgo].filter(Boolean).join(' · ');
    if (texto !== this.textoGrados) this.grados.textContent = this.textoGrados = texto;
    if (senala !== this.senala.textContent) this.senala.textContent = senala;
  }

  /** Lo que identifica a la era; puesto en EMBLEMAS, o -1. */
  ponerEra(puesto: number): void {
    if (puesto === this.puesto) return;
    this.puesto = puesto;
    this.era.replaceChildren(...(puesto < 0 ? [] : [emblema(puesto)]));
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
