// Mapa pequeño, siempre a la vista, y mapa grande de todo el mundo. El norte (-Z) va siempre arriba.
import { aspectoDe } from '../arte/puerta.ts';
import { CUBO, envolver, Estado, MUNDO, type Punto } from '../comun/puerta.ts';
import { BLOQUES } from '../mundo/puerta.ts';
import type { Ajustes } from './ajustes.ts';
import { FICHA_MAPA, leerFicha } from './fichas.ts';
import { CELDAS, Descubierto, pintarPieza, type Colores, type PedirRelieve } from './mapa.ts';
import { boton, nodo } from './tactil.ts';

const PIEZA = 64; // puntos de lado de cada trozo que se pide
const PASO_PEQUEÑO = 4; // cubos por punto: 1 m
const PASO_GRANDE = MUNDO.lado / CELDAS; // un punto por celda de lo descubierto
const MAX_PIEZAS = 24; // del mapa pequeño, en memoria
const CLAVE = 'juego.jugador.mapa.';

export class Minimapa {
  readonly panel: HTMLElement;
  private readonly boton: HTMLButtonElement;
  private readonly ficha = leerFicha('mapa', FICHA_MAPA);
  private readonly pequeño: CanvasRenderingContext2D;
  private readonly grande: CanvasRenderingContext2D;
  private readonly flecha: HTMLElement;
  private readonly aqui: HTMLElement;
  private readonly estado: HTMLElement;
  private readonly pedir: PedirRelieve;
  private readonly ajustes: Ajustes;
  private readonly colores: Colores;
  private readonly piezas = new Map<number, HTMLCanvasElement | null>(); // null: pedida
  private readonly mundo = new Map<number, HTMLCanvasElement | null>();
  private readonly descubierto = new Descubierto();
  private readonly clave: string;
  private sinGuardar = false;
  private cambio = true;
  private ultimo = -Infinity;
  private x = NaN; // último punto dibujado
  private z = NaN;
  private giro = NaN;

  constructor(arriba: HTMLElement, raiz: HTMLElement, pedir: PedirRelieve, nacimiento: Punto, ajustes: Ajustes,
    hace: { abrir(): void; cerrar(): void; cambio(): void }) {
    this.pedir = pedir; this.ajustes = ajustes;
    const color = (aspecto: string) => {
      const c = aspectoDe(aspecto).colorMapa;
      return typeof c === 'number' ? c : parseInt(c.slice(1), 16);
    };
    this.colores = {
      bloques: BLOQUES.map((b) => (b.estado === Estado.aire ? 0 : color(b.aspecto))),
      agua: color(BLOQUES.find((b) => b.id === 'agua')!.aspecto),
    };
    // Provisional: hasta que haya partidas guardadas, cada mundo se reconoce por dónde se nace.
    this.clave = `${CLAVE}${Math.floor(nacimiento.x / CUBO)}.${Math.floor(nacimiento.z / CUBO)}`;
    try { this.descubierto.deTexto(localStorage.getItem(this.clave) ?? ''); } catch { /* sin memoria del navegador */ }

    this.boton = boton(arriba, 'ju-mapa', '');
    this.boton.setAttribute('aria-label', 'Abrir el mapa');
    this.boton.addEventListener('click', () => { this.boton.blur(); hace.abrir(); });
    this.pequeño = lienzo(this.boton, this.ficha.lado);
    this.boton.style.width = this.boton.style.height = `${this.ficha.lado}px`;
    this.flecha = nodo(this.boton, 'span', 'ju-flecha');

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
    nodo(textos, 'h2', '', 'Mapa');
    nodo(textos, 'p', '', 'Si sales por un lado, apareces por el contrario.');
    this.estado = nodo(textos, 'p', '');
    this.estado.setAttribute('role', 'status');
    const solo = document.createElement('input');
    Object.assign(solo, { type: 'checkbox', checked: !ajustes.mapaEntero });
    nodo(textos, 'label', '', 'Solo lo descubierto').append(solo);
    solo.addEventListener('change', () => { ajustes.mapaEntero = !solo.checked; hace.cambio(); this.pintarGrande(); });
    boton(textos, 'ju-seguir', 'Seguir').addEventListener('click', hace.cerrar);
  }

  /** Una vez por imagen. Metros y radianes. Solo redibuja unas pocas veces por segundo y si algo ha cambiado. */
  actualizar(p: Readonly<Punto>, giro: number, ahora: number): void {
    if (Math.abs(giro - this.giro) > 0.02 || this.giro !== this.giro) {
      this.giro = giro;
      this.flecha.style.transform = `rotate(${-giro}rad)`;
    }
    if (ahora - this.ultimo < 1000 / this.ficha.porSegundo) return;
    this.ultimo = ahora;
    const x = Math.floor(p.x / CUBO / PASO_PEQUEÑO), z = Math.floor(p.z / CUBO / PASO_PEQUEÑO);
    if (x === this.x && z === this.z && !this.cambio) return;
    this.x = x; this.z = z; this.cambio = false;
    if (this.descubierto.marcar(p.x / CUBO, p.z / CUBO, this.ficha.descubre / CUBO)) this.sinGuardar = true;
    this.pintarPequeño();
  }

  abrir(): void {
    this.guardar();
    const n = CELDAS / PIEZA;
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) this.pieza(this.mundo, i, k, n, PASO_GRANDE, () => this.pintarGrande());
    const parte = (v: number) => `${(envolver(v * PASO_PEQUEÑO, MUNDO.lado) / MUNDO.lado) * 100}%`;
    Object.assign(this.aqui.style, { left: parte(this.x), top: parte(this.z), transform: `rotate(${-this.giro}rad)` });
    this.pintarGrande();
  }

  guardar(): void {
    if (!this.sinGuardar) return;
    this.sinGuardar = false;
    try { localStorage.setItem(this.clave, this.descubierto.aTexto()); } catch { /* no se puede guardar */ }
  }

  /** Devuelve la pieza si ya está; si no, la pide una sola vez. */
  private pieza(donde: Map<number, HTMLCanvasElement | null>, i: number, k: number, porLado: number, paso: number, alLlegar: () => void) {
    i = envolver(i, porLado); k = envolver(k, porLado);
    const clave = i + k * porLado, hecha = donde.get(clave);
    if (hecha !== undefined) {
      donde.delete(clave); donde.set(clave, hecha); // la más usada, al final
      return hecha;
    }
    donde.set(clave, null);
    this.pedir(i * PIEZA * paso, k * PIEZA * paso, paso, PIEZA).then((r) => {
      const c = document.createElement('canvas');
      c.width = c.height = PIEZA;
      c.getContext('2d')!.putImageData(new ImageData(pintarPieza(r, this.colores, paso), PIEZA), 0, 0);
      donde.set(clave, c);
      alLlegar();
    }).catch(() => { donde.delete(clave); }); // se volverá a pedir
    return null;
  }

  private pintarPequeño(): void {
    const g = this.pequeño, lado = this.ficha.lado, n = MUNDO.lado / PASO_PEQUEÑO / PIEZA;
    const x0 = this.x - (lado >> 1), z0 = this.z - (lado >> 1);
    g.clearRect(0, 0, lado, lado);
    for (let k = Math.floor(z0 / PIEZA); k * PIEZA < z0 + lado; k++) for (let i = Math.floor(x0 / PIEZA); i * PIEZA < x0 + lado; i++) {
      const c = this.pieza(this.piezas, i, k, n, PASO_PEQUEÑO, () => { this.cambio = true; });
      if (c) g.drawImage(c, i * PIEZA - x0, k * PIEZA - z0);
    }
    for (const [clave, c] of this.piezas) {
      if (this.piezas.size <= MAX_PIEZAS) break;
      if (c) this.piezas.delete(clave);
    }
  }

  private pintarGrande(): void {
    const g = this.grande, n = CELDAS / PIEZA;
    g.clearRect(0, 0, CELDAS, CELDAS);
    let faltan = 0;
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
      const c = this.mundo.get(i + k * n);
      if (c) g.drawImage(c, i * PIEZA, k * PIEZA); else faltan++;
    }
    if (!this.ajustes.mapaEntero) {
      for (let k = 0; k < CELDAS; k++) for (let i = 0; i < CELDAS; i++) if (!this.descubierto.tiene(i, k)) g.clearRect(i, k, 1, 1);
    }
    this.estado.textContent = faltan ? 'Dibujando el mapa…' : '';
  }

  destruir(): void { this.guardar(); this.boton.remove(); this.panel.remove(); }
}

function lienzo(padre: HTMLElement, lado: number): CanvasRenderingContext2D {
  const c = nodo(padre, 'canvas', '');
  c.width = c.height = lado;
  return c.getContext('2d')!;
}
