// Teclado y ratón.
import { FICHA_CONTROLES, TECLAS, leerFicha, type Tecla } from './fichas.ts';
import type { Avisos, Mandos } from './mandos.ts';

export class Teclado {
  private readonly ficha = leerFicha('controles', FICHA_CONTROLES);
  private readonly pulsadas = new Set<Tecla>();
  private readonly accionDe = new Map<string, Tecla>();
  private readonly fin = new AbortController();
  private ultimoAdelante = -Infinity;
  private corre = false;
  private arrastra = false;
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
    addEventListener('mouseup', () => { this.arrastra = false; }, { signal });
    lienzo.addEventListener('pointerdown', (ev) => {
      if (!this.activo || ev.pointerType !== 'mouse') return;
      this.arrastra = true;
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
      espera?.catch(() => {});
    } catch { /* se sigue mirando arrastrando */ }
  }

  liberar(): void {
    this.pulsadas.clear();
    this.corre = this.arrastra = false;
    if (this.capturado) document.exitPointerLock();
  }

  private tecla(ev: KeyboardEvent, baja: boolean): void {
    if (!this.activo) return;
    if (baja && ev.code === 'Escape') { this.avisos.pausa(); return; }
    const accion = this.accionDe.get(ev.code);
    if (!accion || (baja && (ev.ctrlKey || ev.metaKey || ev.altKey))) return;
    ev.preventDefault();
    if (ev.repeat) return;
    if (baja) {
      this.avisos.usado(false);
      this.pulsadas.add(accion);
      if (accion === 'vista') this.avisos.vista();
      if (accion === 'adelante') {
        const ahora = ev.timeStamp / 1000;
        if (ahora - this.ultimoAdelante < this.ficha.dobleToque) this.corre = true;
        this.ultimoAdelante = ahora;
      }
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
  }

  private raton(ev: MouseEvent): void {
    if (this.activo && (this.capturado || this.arrastra)) this.mandos.mirar(ev.movementX, ev.movementY, this.ficha.raton);
  }

  destruir(): void { this.activo = false; this.liberar(); this.fin.abort(); }
}
