// Primera y tercera persona. En tercera, la cámara se acerca si hay una pared en medio.
import { PerspectiveCamera, Vector3 } from 'three';
import { CUBO, type EstadoEn } from '../comun/puerta.ts';
import { frena } from './cuerpo.ts';
import { FICHA_CAMARA, leerFicha } from './fichas.ts';

const GROSOR = 0.15; // m libres alrededor de la cámara
const AVANCE = 0.1; // m entre comprobaciones

export class Camara {
  readonly ficha = leerFicha('camara', FICHA_CAMARA);
  readonly vista = new PerspectiveCamera(this.ficha.campo, 1, 0.05, 1000);
  tercera = false;
  /** Falso cuando se ve en primera persona, también si es por falta de sitio. */
  figuraVisible = false;
  private distancia = 0;
  private detras = 0; // m de la cámara a los ojos en este momento
  private elevacion = 0;
  private readonly estadoEn: EstadoEn;

  constructor(estadoEn: EstadoEn) {
    this.estadoEn = estadoEn;
    this.vista.rotation.order = 'YXZ';
  }

  redimensionar(ancho: number, alto: number): void {
    this.vista.aspect = ancho / Math.max(1, alto);
    this.vista.updateProjectionMatrix();
  }

  /** x, y, z: ojos del jugador. */
  colocar(x: number, y: number, z: number, giro: number, mirada: number, dt: number): void {
    const v = this.vista;
    v.rotation.set(mirada, giro, 0);
    const ojos = y;
    let d = 0;
    if (this.tercera) {
      const cos = Math.cos(mirada);
      const ax = Math.sin(giro) * cos, ay = -Math.sin(mirada), az = Math.cos(giro) * cos;
      // Desde algo más arriba que los ojos, si el techo deja: así la cabeza no tapa la mira.
      const sube = this.libre(x, y, z, 0, 1, 0, this.ficha.altura);
      this.elevacion += (sube - this.elevacion) * (1 - Math.exp(-12 * dt));
      y += Math.min(sube, this.elevacion);
      const libre = this.libre(x, y, z, ax, ay, az, this.ficha.distancia);
      // Se acerca de golpe, para no enseñar el interior de un muro, y se aleja con calma.
      this.distancia = Math.min(libre, this.distancia + (libre - this.distancia) * (1 - Math.exp(-8 * dt)));
      const umbral = this.ficha.distanciaMinima + (this.figuraVisible ? 0 : 0.2);
      if (libre >= umbral) d = Math.max(this.distancia, this.ficha.distanciaMinima);
      v.position.set(x + ax * d, y + ay * d, z + az * d);
    }
    if (d === 0) {
      v.position.set(x, ojos, z);
      this.distancia = this.elevacion = 0;
    }
    this.detras = d;
    this.figuraVisible = d > 0;
    v.updateMatrixWorld();
  }

  /** Punto de la línea de la mira a la altura del jugador, y hacia dónde va. En tercera persona, por delante de la cámara. */
  linea(): { origen: Vector3; direccion: Vector3 } {
    const direccion = this.vista.getWorldDirection(new Vector3());
    return { origen: this.vista.position.clone().addScaledVector(direccion, this.detras), direccion };
  }

  /** Cuánto pueden subir los ojos, hasta `max`, sin meterse en el techo. */
  huecoArriba(x: number, y: number, z: number, max: number): number { return this.libre(x, y, z, 0, 1, 0, max); }

  private libre(x: number, y: number, z: number, ax: number, ay: number, az: number, max: number): number {
    let d = 0;
    while (d < max) {
      const s = Math.min(d + AVANCE, max);
      if (this.tapada(x + ax * s, y + ay * s, z + az * s)) return d;
      d = s;
    }
    return max;
  }

  private tapada(x: number, y: number, z: number): boolean {
    const g = GROSOR;
    const bx = Math.floor((x + g) / CUBO), by = Math.floor((y + g) / CUBO), bz = Math.floor((z + g) / CUBO);
    for (let cy = Math.floor((y - g) / CUBO); cy <= by; cy++) {
      for (let cz = Math.floor((z - g) / CUBO); cz <= bz; cz++) {
        for (let cx = Math.floor((x - g) / CUBO); cx <= bx; cx++) if (frena(this.estadoEn(cx, cy, cz))) return true;
      }
    }
    return false;
  }
}
