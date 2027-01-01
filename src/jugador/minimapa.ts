// Mapa de todo el mundo, en un panel, y lo que se ha descubierto de él. El norte (-Z) va siempre arriba.
import { CUBO, envolver, MUNDO, type Punto } from '../comun/puerta.ts';
import type { Ajustes } from './ajustes.ts';
import { coloresDeBloques } from './colores.ts';
import { FICHA_MAPA, leerFicha } from './fichas.ts';
import { CELDAS, Descubierto, pintarPieza, type Colores, type PedirRelieve } from './mapa.ts';
import type { Recuerdo } from './recuerdo.ts';
import { boton, nodo } from './tactil.ts';

const PIEZA = 64; // puntos de lado de cada trozo que se pide
const PASO_GRANDE = MUNDO.lado / CELDAS; // un punto por celda de lo descubierto
const MARCAS = { bulto: '#ffd23f', poblado: '#ff7a4d' };
const MIRAR_CADA = 250; // ms entre dos veces que se apunta lo descubierto

export class Minimapa {
  readonly panel: HTMLElement;
  private readonly ficha = leerFicha('mapa', FICHA_MAPA);
  private readonly grande: CanvasRenderingContext2D;
  private readonly aqui: HTMLElement;
  private readonly estado: HTMLElement;
  private readonly pedir: PedirRelieve;
  private readonly ajustes: Ajustes;
  private readonly colores: Colores;
  private readonly mundo = new Map<number, HTMLCanvasElement | null>(); // null: pedida
  private readonly descubierto = new Descubierto();
  private readonly recuerdo: Recuerdo;
  private readonly recuerda: boolean;
  private marcas: readonly { en: Punto; tipo: keyof typeof MARCAS }[] = [];
  /** Mientras se elige un punto se ve el mundo entero, descubierto o no. */
  private alElegir: ((x: number, z: number) => void) | null = null;
  private readonly titulo: HTMLElement;
  private sinGuardar = false;
  private ultimo = -Infinity;
  private donde: Readonly<Punto> = { x: 0, y: 0, z: 0 };
  private giro = 0;

  /** texto: lo descubierto; null para leerlo de lo que recuerda el navegador. recuerda: guardarlo ahí. */
  constructor(raiz: HTMLElement, pedir: PedirRelieve, recuerdo: Recuerdo, texto: string | null, recuerda: boolean, ajustes: Ajustes,
    hace: { cerrar(): void; cambio(): void }) {
    this.pedir = pedir; this.ajustes = ajustes;
    this.colores = coloresDeBloques();
    this.recuerdo = recuerdo; this.recuerda = recuerda;
    this.descubierto.deTexto(texto ?? recuerdo.leer());

    this.panel = nodo(raiz, 'div', 'ju-panel');
    this.panel.hidden = true;
    const caja = nodo(this.panel, 'div', 'ju-caja ju-caja-mapa');
    const marco = nodo(caja, 'div', 'ju-mundo');
    this.grande = lienzo(marco, CELDAS);
    this.aqui = nodo(marco, 'span', 'ju-flecha');
    for (const [lado, signo] of [['n', '▲'], ['s', '▼'], ['o', '◀'], ['e', '▶']]) {
      nodo(marco, 'span', `ju-borde ju-borde-${lado}`, signo).setAttribute('aria-hidden', 'true');
    }
    const textos = nodo(caja, 'div', 'ju-mapa-textos');
    this.titulo = nodo(textos, 'h2', '', 'Mapa');
    marco.addEventListener('click', (ev) => {
      const r = marco.getBoundingClientRect(), metros = (v: number) => Math.min(0.9999, Math.max(0, v)) * MUNDO.lado * CUBO;
      this.alElegir?.(metros((ev.clientX - r.left) / r.width), metros((ev.clientY - r.top) / r.height));
    });
    nodo(textos, 'p', '', 'Si sales por un lado, apareces por el contrario.');
    this.estado = nodo(textos, 'p', '');
    this.estado.setAttribute('role', 'status');
    const solo = document.createElement('input');
    Object.assign(solo, { type: 'checkbox', checked: !ajustes.mapaEntero });
    nodo(textos, 'label', '', 'Solo lo descubierto').append(solo);
    solo.addEventListener('change', () => { ajustes.mapaEntero = !solo.checked; hace.cambio(); this.pintarGrande(); });
    boton(textos, 'ju-seguir', 'Seguir').addEventListener('click', hace.cerrar);
  }

  /** Sitios que se señalan en el mapa. */
  senalar(marcas: typeof this.marcas): void { this.marcas = marcas; }

  private punto(g: CanvasRenderingContext2D, x: number, y: number, tipo: keyof typeof MARCAS): void {
    g.fillStyle = '#14181c'; g.fillRect(x - 4, y - 4, 8, 8);
    g.fillStyle = MARCAS[tipo]; g.fillRect(x - 3, y - 3, 6, 6);
  }

  /** Una vez por imagen. Metros y radianes. */
  actualizar(p: Readonly<Punto>, giro: number, ahora: number): void {
    this.donde = p; this.giro = giro;
    if (ahora - this.ultimo < MIRAR_CADA) return;
    this.ultimo = ahora;
    if (this.descubierto.marcar(p.x / CUBO, p.z / CUBO, this.ficha.descubre / CUBO)) this.sinGuardar = true;
  }

  /** alElegir: recibe en metros el punto que se toque. */
  abrir(alElegir: ((x: number, z: number) => void) | null = null): void {
    this.alElegir = alElegir;
    this.titulo.textContent = alElegir ? 'Toca adónde quieres ir' : 'Mapa';
    this.guardar();
    const n = CELDAS / PIEZA;
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) this.pieza(i + k * n, i, k);
    const parte = (v: number) => `${(envolver(v / CUBO, MUNDO.lado) / MUNDO.lado) * 100}%`;
    Object.assign(this.aqui.style, { left: parte(this.donde.x), top: parte(this.donde.z), transform: `rotate(${-this.giro}rad)` });
    this.pintarGrande();
  }

  aTexto(): string { return this.descubierto.aTexto(); }

  guardar(): void {
    if (!this.sinGuardar || !this.recuerda) return;
    this.sinGuardar = false;
    this.recuerdo.guardar(this.descubierto.aTexto());
  }

  /** Pide un trozo del mapa una sola vez. */
  private pieza(clave: number, i: number, k: number): void {
    if (this.mundo.has(clave)) return;
    this.mundo.set(clave, null);
    this.pedir(i * PIEZA * PASO_GRANDE, k * PIEZA * PASO_GRANDE, PASO_GRANDE, PIEZA).then((r) => {
      const c = document.createElement('canvas');
      c.width = c.height = PIEZA;
      c.getContext('2d')!.putImageData(new ImageData(pintarPieza(r, this.colores, PASO_GRANDE), PIEZA), 0, 0);
      this.mundo.set(clave, c);
      this.pintarGrande();
    }).catch(() => { this.mundo.delete(clave); }); // se volverá a pedir
  }

  private pintarGrande(): void {
    const g = this.grande, n = CELDAS / PIEZA;
    g.clearRect(0, 0, CELDAS, CELDAS);
    let faltan = 0;
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
      const c = this.mundo.get(i + k * n);
      if (c) g.drawImage(c, i * PIEZA, k * PIEZA); else faltan++;
    }
    if (!this.ajustes.mapaEntero && !this.alElegir) {
      for (let k = 0; k < CELDAS; k++) for (let i = 0; i < CELDAS; i++) if (!this.descubierto.tiene(i, k)) g.clearRect(i, k, 1, 1);
    }
    for (const m of this.marcas) this.punto(g, Math.round(m.en.x / CUBO / PASO_GRANDE), Math.round(m.en.z / CUBO / PASO_GRANDE), m.tipo);
    this.estado.textContent = faltan ? 'Dibujando el mapa…' : '';
  }

  destruir(): void { this.guardar(); this.panel.remove(); }
}

function lienzo(padre: HTMLElement, lado: number): CanvasRenderingContext2D {
  const c = nodo(padre, 'canvas', '');
  c.width = c.height = lado;
  return c.getContext('2d')!;
}
