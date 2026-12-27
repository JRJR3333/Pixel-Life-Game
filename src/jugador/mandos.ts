// Lo común a teclado y pantalla táctil: los dos escriben aquí y el juego solo lee de aquí.
import type { Intencion } from './cuerpo.ts';
import type { Accion } from './manos.ts';

const TOPE = Math.PI / 2 - 0.01;

export class Mandos {
  readonly quiere: Intencion = { adelante: 0, lado: 0, correr: false, saltar: false, agachar: false };
  readonly romper: Accion = { sigue: false, toque: false };
  readonly poner: Accion = { sigue: false, toque: false };
  readonly usar: Accion = { sigue: false, toque: false };
  giro = 0;
  mirada = 0;
  sensibilidad = 1;

  mirar(dx: number, dy: number, porPunto: number): void {
    const k = porPunto * this.sensibilidad;
    this.giro = (this.giro - dx * k) % (Math.PI * 2);
    this.mirada = Math.max(-TOPE, Math.min(TOPE, this.mirada - dy * k));
  }

  soltarTodo(): void {
    const q = this.quiere;
    q.adelante = q.lado = 0;
    q.correr = q.saltar = q.agachar = false;
    for (const a of [this.romper, this.poner, this.usar]) a.sigue = a.toque = false;
  }
}

/** Reconoce dos toques seguidos. */
export class DobleToque {
  private ultimo = -Infinity;
  private readonly plazo: number;
  constructor(plazo: number) { this.plazo = plazo; }

  /** Apunta un toque y dice si es el segundo de dos seguidos. */
  toque(milisegundos: number): boolean {
    const doble = milisegundos - this.ultimo < this.plazo * 1000;
    this.ultimo = milisegundos;
    return doble;
  }
}

/** Avisos que un control manda al juego. */
export interface Avisos { vista(): void; mapa(): void; bolsa(): void; pausa(): void; usado(tactil: boolean): void; hueco(n: number, sumar: boolean): void; toque(x: number, y: number): void }
