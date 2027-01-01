// Pantalla táctil: joystick a la izquierda, acciones a la derecha y mirar arrastrando en lo demás.
import { FICHA_CONTROLES, leerFicha } from './fichas.ts';
import { icono, type Icono } from './iconos.ts';
import type { Accion } from './manos.ts';
import { DobleToque, type Avisos, type Mandos } from './mandos.ts';

/** Dibujo de cada cosa que puede ofrecer el botón de acción. */
const DIBUJOS: Record<string, Icono> = { Comer: 'comer', Beber: 'agua' };

export class Tactil {
  readonly raiz: HTMLElement;
  activo = false;
  private readonly ficha = leerFicha('controles', FICHA_CONTROLES);
  private readonly base: HTMLElement;
  private readonly palanca: HTMLElement;
  private readonly agachar: HTMLElement;
  private readonly usar: HTMLButtonElement;
  private readonly correr: HTMLElement;
  private readonly lleva: HTMLElement | null = null;
  private readonly poner: HTMLElement | null = null;
  private uso = '';
  private readonly mandos: Mandos;
  private readonly fin = new AbortController();
  private readonly doble = new DobleToque(this.ficha.dobleToqueDedo);
  private readonly dobleSalto = new DobleToque(this.ficha.dobleToqueDedo);
  private dedoAndar = -1;
  private corre = false;
  /** Con su botón se corre hasta soltar el joystick o volver a tocarlo. */
  private corriendo = false;
  private centroX = 0;
  private centroY = 0;
  private dedoMirar = -1;
  private x = 0;
  private y = 0;

  constructor(padre: HTMLElement, mandos: Mandos, avisos: Avisos, conManos: boolean) {
    this.mandos = mandos;
    this.raiz = nodo(padre, 'div', 'ju-tactil');
    const mirar = nodo(this.raiz, 'div', 'ju-zona-mirar');
    const zona = nodo(this.raiz, 'div', 'ju-zona-andar');
    this.base = nodo(this.raiz, 'div', 'ju-base');
    this.palanca = nodo(this.base, 'div', 'ju-palanca');
    const r = this.ficha.radioJoystick;
    this.base.style.width = this.base.style.height = `${r * 2}px`;

    const saltar = this.mando('ju-saltar', 'Saltar', 'saltar');
    this.correr = this.mando('ju-correr', 'Correr', 'correr');
    this.agachar = this.mando('ju-agachar', 'Agachar', 'agachar');
    if (conManos) {
      const romper = this.botonDeMano('ju-mando ju-romper', mandos.romper);
      romper.setAttribute('aria-label', 'Golpear y romper');
      this.lleva = nodo(romper, 'span', 'ju-lleva');
      this.poner = this.botonDeMano('ju-accion ju-poner', mandos.poner);
      this.poner.append(icono('poner'), 'Poner');
      this.ponerMano(null, false);
    }
    this.usar = this.botonDeMano('ju-accion ju-usar', mandos.usar);
    this.usar.hidden = true;
    const signal = this.fin.signal;
    // Sin esto, Safari toma el doble toque por selección de texto y saca su lupa encima del juego.
    // Aquí dentro todo va con eventos pointer, que siguen llegando; un botón con «click» dejaría de funcionar.
    for (const t of ['touchstart', 'touchend'] as const) {
      this.raiz.addEventListener(t, (ev) => { if (ev.cancelable) ev.preventDefault(); }, { signal, passive: false });
    }
    const alSoltar = (el: HTMLElement, f: (ev: PointerEvent) => void) => {
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(t, f, { signal });
    };

    zona.addEventListener('pointerdown', (ev) => {
      if (this.dedoAndar !== -1) return;
      avisos.usado(true);
      this.dedoAndar = ev.pointerId;
      zona.setPointerCapture(ev.pointerId);
      // Doble toque y adelante: corre hasta que se suelta el joystick.
      this.corre = this.doble.toque(ev.timeStamp);
      // El joystick aparece donde cae el pulgar.
      this.centroX = ev.clientX; this.centroY = ev.clientY;
      const c = this.raiz.getBoundingClientRect();
      Object.assign(this.base.style, { left: `${ev.clientX - c.left - r}px`, top: `${ev.clientY - c.top - r}px`, bottom: 'auto' });
    }, { signal });
    zona.addEventListener('pointermove', (ev) => { if (ev.pointerId === this.dedoAndar) this.andar(ev.clientX, ev.clientY); }, { signal });
    alSoltar(zona, (ev) => {
      if (ev.pointerId === this.dedoAndar) this.soltarAndar();
    });

    mirar.addEventListener('pointerdown', (ev) => {
      if (ev.pointerType === 'mouse' || this.dedoMirar !== -1) return;
      avisos.usado(true);
      this.dedoMirar = ev.pointerId;
      mirar.setPointerCapture(ev.pointerId);
      this.x = ev.clientX; this.y = ev.clientY;
    }, { signal });
    mirar.addEventListener('pointermove', (ev) => {
      if (ev.pointerId !== this.dedoMirar || !this.activo) return;
      mandos.mirar(ev.clientX - this.x, ev.clientY - this.y, this.ficha.dedo);
      this.x = ev.clientX; this.y = ev.clientY;
    }, { signal });
    alSoltar(mirar, (ev) => { if (ev.pointerId === this.dedoMirar) this.dedoMirar = -1; });

    saltar.addEventListener('pointerdown', (ev) => {
      saltar.setPointerCapture(ev.pointerId);
      saltar.classList.add('ju-pulsado');
      mandos.quiere.saltar = true;
      if (this.dobleSalto.toque(ev.timeStamp)) avisos.volar();
    }, { signal });
    alSoltar(saltar, () => { saltar.classList.remove('ju-pulsado'); mandos.quiere.saltar = false; });
    // Agacharse se queda puesto: mantenerlo ocuparía el pulgar que anda.
    this.agachar.addEventListener('pointerdown', () => this.ponerAgachar(!mandos.quiere.agachar), { signal });
    this.correr.addEventListener('pointerdown', () => {
      this.corriendo = !(this.corriendo || this.corre);
      this.corre = false;
      this.pedirCorrer();
    }, { signal });
  }

  private mando(clase: string, nombre: string, cual: Icono): HTMLButtonElement {
    const b = boton(this.raiz, `ju-mando ${clase}`, '');
    b.append(icono(cual));
    b.setAttribute('aria-label', nombre);
    return b;
  }

  /** dibujo: el útil que lleva, para el botón de golpear; null si va a mano. bloque: lleva algo que se puede poner. */
  ponerMano(dibujo: HTMLElement | null, bloque: boolean): void {
    this.lleva?.replaceChildren(dibujo ?? icono('golpe'));
    if (this.poner) this.poner.hidden = !bloque;
  }

  /** El botón de acción solo está cuando hay algo que hacer, y dice qué. */
  ponerUso(texto: string): void {
    if (texto === this.uso) return;
    this.uso = texto;
    this.usar.hidden = !texto;
    if (texto) this.usar.replaceChildren(icono(DIBUJOS[texto] ?? 'mano'), texto);
  }

  private pedirCorrer(): void {
    const q = this.mandos.quiere;
    q.correr = (this.corre || this.corriendo) && q.adelante >= this.ficha.correrDesde;
    this.correr.classList.toggle('ju-pulsado', this.corriendo || q.correr);
  }

  private ponerAgachar(si: boolean): void {
    this.mandos.quiere.agachar = si;
    this.agachar.classList.toggle('ju-pulsado', si);
  }

  /** Botón que se puede dejar apretado y arrastrar para mirar a la vez, con el mismo pulgar. */
  private botonDeMano(clase: string, accion: Accion): HTMLButtonElement {
    const b = boton(this.raiz, clase, ''), signal = this.fin.signal;
    let dedo = -1, x = 0, y = 0;
    b.addEventListener('pointerdown', (ev) => {
      if (dedo !== -1) return;
      dedo = ev.pointerId; x = ev.clientX; y = ev.clientY;
      b.setPointerCapture(dedo);
      b.classList.add('ju-pulsado');
      accion.sigue = accion.toque = true;
    }, { signal });
    b.addEventListener('pointermove', (ev) => {
      if (ev.pointerId !== dedo || !this.activo) return;
      this.mandos.mirar(ev.clientX - x, ev.clientY - y, this.ficha.dedo);
      x = ev.clientX; y = ev.clientY;
    }, { signal });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(t, (ev) => {
      if (ev.pointerId !== dedo) return;
      dedo = -1;
      b.classList.remove('ju-pulsado');
      accion.sigue = false;
    }, { signal });
    return b;
  }

  private andar(x: number, y: number): void {
    const f = this.ficha, q = this.mandos.quiere;
    let dx = (x - this.centroX) / f.radioJoystick, dy = (y - this.centroY) / f.radioJoystick;
    const largo = Math.hypot(dx, dy);
    if (largo > 1) { dx /= largo; dy /= largo; }
    this.palanca.style.transform = `translate(${dx * f.radioJoystick}px, ${dy * f.radioJoystick}px)`;
    const fuerza = Math.min(largo, 1);
    const k = fuerza <= f.zonaMuerta ? 0 : (fuerza - f.zonaMuerta) / (1 - f.zonaMuerta) / fuerza;
    q.lado = dx * k;
    q.adelante = -dy * k;
    this.pedirCorrer();
  }

  private soltarAndar(): void {
    this.dedoAndar = -1;
    this.corre = this.corriendo = false;
    const q = this.mandos.quiere;
    q.adelante = q.lado = 0;
    this.pedirCorrer();
    this.palanca.style.transform = '';
    this.base.style.left = this.base.style.top = this.base.style.bottom = '';
  }

  liberar(): void {
    this.soltarAndar();
    this.dedoMirar = -1;
    this.ponerAgachar(false);
  }

  destruir(): void { this.fin.abort(); this.raiz.remove(); }
}

export function nodo<K extends keyof HTMLElementTagNameMap>(padre: HTMLElement, tipo: K, clase: string, texto = ''): HTMLElementTagNameMap[K] {
  const n = document.createElement(tipo);
  n.className = clase;
  if (texto) n.textContent = texto;
  padre.append(n);
  return n;
}

export function boton(padre: HTMLElement, clase: string, texto: string): HTMLButtonElement {
  const b = nodo(padre, 'button', `ju-boton ${clase}`, texto);
  b.type = 'button';
  return b;
}
