// Teclado y ratón.
import { FICHA_CONTROLES, TECLAS, leerFicha, type Tecla } from './fichas.ts';
import { DobleToque, type Avisos, type Mandos } from './mandos.ts';

export class Teclado {
  private readonly ficha = leerFicha('controles', FICHA_CONTROLES);
  private readonly pulsadas = new Set<Tecla>();
  private readonly accionDe = new Map<string, Tecla>();
  private readonly fin = new AbortController();
  private readonly doble = new DobleToque(this.ficha.dobleToque);
  private readonly dobleSalto = new DobleToque(this.ficha.dobleToque);
  private corre = false;
  private arrastra = false;
  private sinCaptura = false; // el navegador no da el ratón: se mira arrastrando y los clics también valen
  private readonly lienzo: HTMLElement;
  private readonly mandos: Mandos;
  private readonly avisos: Avisos;
  activo = false;

  constructor(lienzo: HTMLElement, mandos: Mandos, avisos: Avisos) {
    this.lienzo = lienzo; this.mandos = mandos; this.avisos = avisos;
    for (const accion in TECLAS) for (const t of TECLAS[accion as Tecla]) this.accionDe.set(t, accion as Tecla);
    const signal = this.fin.signal;
    addEventListener('keydown', (ev) => this.tecla(ev, true), { signal });
    addEventListener('keyup', (ev) => this.tecla(ev, false), { signal });
    addEventListener('mousemove', (ev) => this.raton(ev), { signal });
    // Con mousedown y no pointerdown: solo así avisa del segundo botón mientras el primero sigue apretado.
    addEventListener('mousedown', (ev) => this.clic(ev), { signal });
    addEventListener('mouseup', (ev) => {
      if (ev.button === 0) this.arrastra = mandos.romper.sigue = false;
      if (ev.button === 2) mandos.poner.sigue = false;
    }, { signal });
    lienzo.addEventListener('contextmenu', (ev) => ev.preventDefault(), { signal });
    addEventListener('wheel', (ev) => {
      if (this.activo && this.capturado && ev.deltaY) avisos.hueco(Math.sign(ev.deltaY), true);
    }, { signal, passive: true });
    lienzo.addEventListener('pointerdown', (ev) => {
      if (!this.activo || ev.pointerType !== 'mouse') return;
      this.arrastra = !this.capturado;
      this.capturar();
    }, { signal });
    document.addEventListener('pointerlockchange', () => {
      if (!this.capturado && this.activo) this.avisos.pausa();
    }, { signal });
  }

  private get capturado(): boolean { return document.pointerLockElement === this.lienzo; }

  /** Pide el ratón. Si el navegador no lo da, se mira arrastrando y el siguiente clic lo vuelve a pedir. */
  capturar(): void {
    if (this.capturado || !this.lienzo.requestPointerLock) return;
    try {
      const espera = this.lienzo.requestPointerLock() as Promise<void> | undefined;
      espera?.catch(() => { this.sinCaptura = true; });
    } catch { this.sinCaptura = true; }
  }

  liberar(): void {
    this.pulsadas.clear();
    this.corre = this.arrastra = false;
    if (this.capturado) document.exitPointerLock();
  }

  private tecla(ev: KeyboardEvent, baja: boolean): void {
    if (!this.activo) return;
    if (baja && ev.code === 'Escape') { this.avisos.pausa(); return; }
    const numero = /^Digit([1-8])$/.exec(ev.code);
    if (baja && numero && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { this.avisos.hueco(Number(numero[1]) - 1, false); return; }
    const accion = this.accionDe.get(ev.code);
    if (!accion || (baja && (ev.ctrlKey || ev.metaKey || ev.altKey))) return;
    ev.preventDefault();
    if (ev.repeat) return;
    if (baja) {
      this.avisos.usado(false);
      this.pulsadas.add(accion);
      if (accion === 'vista') this.avisos.vista();
      if (accion === 'mapa') { this.avisos.mapa(); return; }
      if (accion === 'bolsa') { this.avisos.bolsa(); return; }
      if (accion === 'usar') this.mandos.usar.toque = true;
      if (accion === 'saltar' && this.dobleSalto.toque(ev.timeStamp)) this.avisos.volar();
      if (accion === 'adelante' && this.doble.toque(ev.timeStamp)) this.corre = true;
    } else {
      this.pulsadas.delete(accion);
      if (accion === 'adelante') this.corre = false;
    }
    const p = this.pulsadas, q = this.mandos.quiere;
    q.adelante = Number(p.has('adelante')) - Number(p.has('atras'));
    q.lado = Number(p.has('derecha')) - Number(p.has('izquierda'));
    q.correr = this.corre;
    q.saltar = p.has('saltar');
    q.agachar = p.has('agachar');
    this.mandos.usar.sigue = p.has('usar');
  }

  /** El primer clic solo coge el ratón; después, izquierdo rompe y derecho pone. */
  private clic(ev: MouseEvent): void {
    if (!this.activo || !(this.capturado || (this.sinCaptura && ev.target === this.lienzo))) return;
    const accion = ev.button === 0 ? this.mandos.romper : ev.button === 2 ? this.mandos.poner : null;
    if (accion) accion.sigue = accion.toque = true;
  }

  private raton(ev: MouseEvent): void {
    if (this.activo && (this.capturado || this.arrastra)) this.mandos.mirar(ev.movementX, ev.movementY, this.ficha.raton);
  }

  destruir(): void { this.activo = false; this.liberar(); this.fin.abort(); }
}
