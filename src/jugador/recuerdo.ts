// Lo que este navegador recuerda de cada mundo. Provisional: hasta que haya partidas guardadas, cada mundo
// se reconoce por dónde se nace.
import { CUBO, type Punto } from '../comun/puerta.ts';

export class Recuerdo {
  private readonly clave: string;
  private ultimo: string | null = null;

  constructor(cosa: string, nacimiento: Punto) {
    this.clave = `juego.jugador.${cosa}.${Math.floor(nacimiento.x / CUBO)}.${Math.floor(nacimiento.z / CUBO)}`;
  }

  leer(): string {
    try { return localStorage.getItem(this.clave) ?? ''; } catch { return ''; } // sin memoria del navegador
  }

  guardar(texto: string): void {
    if (texto === this.ultimo) return;
    try { localStorage.setItem(this.clave, texto); this.ultimo = texto; } catch { /* no se puede guardar */ }
  }
}
