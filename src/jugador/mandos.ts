// Cambio de prueba del bloqueo entre áreas; no se une.
// Lo común a teclado y pantalla táctil: los dos escriben aquí y el juego solo lee de aquí.
import type { Intencion } from './cuerpo.ts';

const TOPE = Math.PI / 2 - 0.01;

export class Mandos {
  readonly quiere: Intencion = { adelante: 0, lado: 0, correr: false, saltar: false, agachar: false };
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
  }
}

/** Avisos que un control manda al juego. */
export interface Avisos { vista(): void; pausa(): void; usado(tactil: boolean): void }
