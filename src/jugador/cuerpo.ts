// Movimiento y choques del jugador. Sin pantalla ni Three.js: solo números, para poder probarlo solo.
import { CUBO, Estado, MUNDO, type EstadoEn } from '../comun/puerta.ts';
import { FICHA_JUGADOR, FICHA_NADAR, FICHA_VOLAR, leerFicha } from './fichas.ts';

export interface Intencion {
  adelante: number; // -1 a 1
  lado: number; // -1 a 1, positivo a la derecha
  correr: boolean;
  saltar: boolean;
  agachar: boolean;
}

export const PASO = 1 / 60; // la física va siempre a este ritmo, dé las imágenes que dé el aparato
const ROCE = 1e-4; // tocar una pared no cuenta como estar dentro
const MARGEN_SALTO = 0.02; // m de sobra: lo justo para apoyar el pie sin que se vea subir más
const GRACIA = 0.08; // s para saltar justo después de dejar un borde

type Eje = 'x' | 'y' | 'z';

export class Cuerpo {
  readonly ficha = leerFicha('jugador', FICHA_JUGADOR);
  readonly nado = leerFicha('nadar', FICHA_NADAR);
  /** Centro de los pies, en metros. */
  readonly pos = { x: 0, y: 0, z: 0 };
  readonly vel = { x: 0, y: 0, z: 0 };
  /** Ajustes de desarrollador: volar sin chocar con nada, y cuántas veces más se corre. */
  vuela = false;
  veloz = 1;
  private readonly vuelo = leerFicha('volar', FICHA_VOLAR);
  enSuelo = false;
  agachado = false;
  corriendo = false;
  /** Si no, anda por el fondo, como antes de la versión 0.1. */
  sabeNadar = true;
  /** El agua le llega a la cintura y no hace pie, o bucea. */
  nadando = false;
  /** Velocidad con la que ha tocado el suelo en el último paso; 0 si no acaba de caer. */
  golpe = 0;
  /** Acaba de aparecer o de dejar de volar: la primera caída no cuenta. */
  private perdonada = true;
  /** Metros que ha subido o bajado de golpe por un escalón en el último paso; la cámara los suaviza. */
  escalonado = 0;
  /** Metros andados en total, para el balanceo de piernas. */
  recorrido = 0;
  private sinSuelo = 0;
  private readonly estadoEn: EstadoEn;
  private readonly medio: number;

  constructor(estadoEn: EstadoEn, pies: { x: number; y: number; z: number }) {
    this.estadoEn = estadoEn;
    this.medio = this.ficha.ancho / 2;
    this.colocar(pies);
  }

  get alto(): number {
    return (this.agachado ? this.ficha.altoAgachado : this.ficha.alto) * CUBO;
  }

  colocar(pies: { x: number; y: number; z: number }): void {
    this.pos.x = pies.x; this.pos.y = pies.y; this.pos.z = pies.z;
    this.vel.x = this.vel.y = this.vel.z = 0;
    this.enSuelo = false;
    this.sinSuelo = GRACIA;
    this.perdonada = true;
  }

  /** Avanza PASO segundos. giro: 0 mira hacia -Z y crece hacia la izquierda. */
  avanzar(quiere: Intencion, giro: number): void {
    const f = this.ficha, { pos, vel } = this;
    this.escalonado = this.golpe = 0;
    if (this.vuela) { this.volar(quiere, giro); return; }
    this.nadando = this.sabeNadar && (this.liquido(this.nado.asoma) || (!this.enSuelo && this.liquido(this.nado.asoma / 2)));

    if (quiere.agachar) this.agachado = true;
    else if (this.agachado && this.cabe(pos.x, pos.y, pos.z, f.alto * CUBO)) this.agachado = false;

    // Velocidad pedida. En diagonal no se va más rápido.
    let a = quiere.adelante, l = quiere.lado;
    const largo = Math.hypot(a, l);
    if (largo > 1) { a /= largo; l /= largo; }
    this.corriendo = quiere.correr && !this.agachado && a > 0;
    const rapidez = (this.corriendo ? this.veloz : 1) * (this.nadando ? (this.corriendo ? this.nado.aprisa : this.nado.rapidez) : this.agachado ? f.agachado : this.corriendo ? f.correr : f.andar);
    const sen = Math.sin(giro), cos = Math.cos(giro);
    const pideX = (-sen * a + cos * l) * rapidez, pideZ = (-cos * a - sen * l) * rapidez;
    const agarre = 1 - Math.exp(-(this.nadando ? this.nado.agarre : this.enSuelo ? f.agarreSuelo : f.agarreAire) * PASO);
    vel.x += (pideX - vel.x) * agarre;
    vel.z += (pideZ - vel.z) * agarre;

    if (this.nadando) { this.perdonada = false; this.nadar(quiere); return; }
    if (this.enSuelo) this.sinSuelo = 0; else this.sinSuelo += PASO;
    const salta = quiere.saltar && this.sinSuelo < GRACIA;
    const pisaba = this.enSuelo;
    if (salta) {
      vel.y = Math.sqrt(2 * f.gravedad * (f.salto * CUBO + MARGEN_SALTO));
      this.sinSuelo = GRACIA;
      this.enSuelo = false;
    }

    const antesX = pos.x, antesZ = pos.z, sube = pisaba && !salta;
    this.andar('x', vel.x * PASO, sube);
    this.andar('z', vel.z * PASO, sube);
    this.recorrido += Math.hypot(pos.x - antesX, pos.z - antesZ);

    // Media gravedad antes y media después: la altura del salto no depende del ritmo.
    const bajada = vel.y * PASO - 0.5 * f.gravedad * PASO * PASO;
    vel.y = Math.max(vel.y - f.gravedad * PASO, -f.caidaMaxima);
    const movido = this.mover('y', bajada);
    const choca = Math.abs(movido - bajada) > 1e-9;
    this.enSuelo = choca && bajada < 0;
    if (this.enSuelo && !pisaba) {
      this.golpe = this.perdonada ? 0 : -vel.y;
      this.perdonada = false;
    }
    if (choca) vel.y = 0;

    // Al bajar una escalera se pega al suelo, en vez de ir dando saltitos.
    if (sube && !this.enSuelo && vel.y <= 0) {
      const y = pos.y, baja = f.escalon * CUBO + ROCE;
      const hecho = this.mover('y', -baja);
      if (hecho > -baja + 1e-9) {
        this.escalonado += hecho;
        this.enSuelo = true;
        vel.y = 0;
      } else pos.y = y;
    }
  }

  private volar(quiere: Intencion, giro: number): void {
    const { pos, vel, vuelo } = this, largo = Math.max(1, Math.hypot(quiere.adelante, quiere.lado));
    const a = quiere.adelante / largo, l = quiere.lado / largo, sen = Math.sin(giro), cos = Math.cos(giro);
    this.agachado = this.nadando = this.enSuelo = false;
    this.perdonada = true;
    this.corriendo = quiere.correr;
    const v = (quiere.correr ? vuelo.aprisa : vuelo.rapidez) * this.veloz;
    vel.x = (-sen * a + cos * l) * v; vel.z = (-cos * a - sen * l) * v; vel.y = 0;
    pos.x += vel.x * PASO; pos.z += vel.z * PASO;
    pos.y += (Number(quiere.saltar) - Number(quiere.agachar)) * vuelo.vertical * PASO;
    pos.y = Math.min(MUNDO.alto * CUBO, Math.max(CUBO, pos.y));
    this.sinSuelo = GRACIA;
  }

  /**
   * Tras aparecer en un sitio: si no cabe, busca al lado, sobre el suelo, y si no, sube hasta que quepa.
   * Devuelve false si la zona aún no ha llegado.
   */
  desatascar(sueloEn?: (x: number, z: number) => number, ocupado?: (p: { x: number; y: number; z: number }) => boolean): boolean {
    const { pos } = this, m = this.medio;
    for (const dx of [-m, m]) for (const dz of [-m, m]) for (const dy of [0, this.alto]) {
      if (this.estadoEn(Math.floor((pos.x + dx) / CUBO), Math.floor((pos.y + dy) / CUBO), Math.floor((pos.z + dz) / CUBO)) === Estado.sinCargar) return false;
    }
    const vale = (p: { x: number; y: number; z: number }) => this.cabe(p.x, p.y, p.z) && !ocupado?.(p);
    if (vale(pos)) return true;
    if (sueloEn) for (let r = 2; r <= 24; r += 2) for (let i = 0; i < 16; i++) {
      const x = Math.floor(pos.x / CUBO + Math.cos(i * Math.PI / 8) * r), z = Math.floor(pos.z / CUBO + Math.sin(i * Math.PI / 8) * r);
      const p = { x: (x + 0.5) * CUBO, y: sueloEn(x, z) * CUBO, z: (z + 0.5) * CUBO };
      if (Math.abs(p.y - pos.y) < 3 && vale(p)) { Object.assign(pos, p); return true; }
    }
    while (pos.y < MUNDO.alto * CUBO && !this.cabe(pos.x, pos.y, pos.z)) pos.y = (Math.floor(pos.y / CUBO + 1e-3) + 1) * CUBO;
    return true;
  }

  /** ¿Hay líquido a esa altura sobre los pies? */
  liquido(altura: number): boolean {
    const { pos } = this;
    return this.estadoEn(Math.floor(pos.x / CUBO), Math.floor((pos.y + altura) / CUBO), Math.floor(pos.z / CUBO)) === Estado.liquido;
  }

  /** Saltar sube, agacharse bucea y, sin tocar nada, se flota con la cabeza fuera. */
  private nadar(quiere: Intencion): void {
    const { pos, vel, nado } = this, f = this.ficha;
    const hondo = this.liquido(nado.asoma), antesX = pos.x, antesZ = pos.z;
    const pideX = vel.x, pideZ = vel.z;
    this.andar('x', vel.x * PASO, this.enSuelo);
    this.andar('z', vel.z * PASO, this.enSuelo);
    this.recorrido += Math.hypot(pos.x - antesX, pos.z - antesZ);
    const orilla = (vel.x === 0 && pideX !== 0) || (vel.z === 0 && pideZ !== 0);
    // Con Saltar contra la orilla se sale del agua; en medio del agua solo se sube hasta la superficie.
    if (quiere.saltar && orilla && !this.liquido(f.alto * CUBO)) {
      let agua = 0; // lo que hay del pie a la superficie: se salta contando desde ella
      while (this.liquido(agua)) agua += CUBO;
      const alto = (Math.floor((pos.y + agua) / CUBO + 1e-3) + f.salto) * CUBO - pos.y + MARGEN_SALTO;
      vel.y = Math.sqrt(2 * f.gravedad * alto);
      vel.x = pideX; vel.z = pideZ;
    } else if (vel.y > nado.vertical + 0.5) vel.y -= f.gravedad * PASO; // ya está saliendo
    else {
      const pide = quiere.saltar && hondo ? nado.vertical : quiere.agachar ? -nado.vertical : hondo ? nado.flota : 0;
      vel.y += (pide - vel.y) * (1 - Math.exp(-nado.agarre * PASO));
    }
    const d = vel.y * PASO, choca = Math.abs(this.mover('y', d) - d) > 1e-9;
    this.enSuelo = choca && d < 0;
    if (choca) vel.y = 0;
    this.sinSuelo = GRACIA;
  }

  /** ¿Cabe el cuerpo, con ese alto, con los pies en ese punto? */
  cabe(x: number, y: number, z: number, alto = this.alto): boolean {
    const m = this.medio;
    return !this.hay(x - m, x + m, y, y + alto, z - m, z + m);
  }

  private hay(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): boolean {
    const ax = Math.floor((x0 + ROCE) / CUBO), bx = Math.floor((x1 - ROCE) / CUBO);
    const ay = Math.floor((y0 + ROCE) / CUBO), by = Math.floor((y1 - ROCE) / CUBO);
    const az = Math.floor((z0 + ROCE) / CUBO), bz = Math.floor((z1 - ROCE) / CUBO);
    for (let y = ay; y <= by; y++) {
      for (let z = az; z <= bz; z++) {
        for (let x = ax; x <= bx; x++) if (frena(this.estadoEn(x, y, z))) return true;
      }
    }
    return false;
  }

  /** Mueve en un eje hasta donde se pueda, cubo a cubo: a ninguna velocidad se atraviesa una pared. */
  private mover(eje: Eje, d: number): number {
    if (d === 0) return 0;
    const { pos } = this, m = this.medio, alto = this.alto;
    const delante = eje === 'y' ? (d > 0 ? alto : 0) : d > 0 ? m : -m;
    const borde = pos[eje] + delante, sentido = d > 0 ? 1 : -1;
    // Primera capa de cubos que aún no toca y última a la que llega.
    let capa = d > 0 ? Math.floor((borde - ROCE) / CUBO) + 1 : Math.floor((borde + ROCE) / CUBO) - 1;
    const ultima = d > 0 ? Math.floor((borde + d - ROCE) / CUBO) : Math.floor((borde + d + ROCE) / CUBO);
    for (; d > 0 ? capa <= ultima : capa >= ultima; capa += sentido) {
      const c0 = capa * CUBO, c1 = c0 + CUBO;
      const lleno = eje === 'x' ? this.hay(c0, c1, pos.y, pos.y + alto, pos.z - m, pos.z + m)
        : eje === 'z' ? this.hay(pos.x - m, pos.x + m, pos.y, pos.y + alto, c0, c1)
        : this.hay(pos.x - m, pos.x + m, c0, c1, pos.z - m, pos.z + m);
      if (lleno) {
        const antes = pos[eje];
        pos[eje] = (d > 0 ? c0 : c1) - delante;
        return pos[eje] - antes;
      }
    }
    pos[eje] += d;
    return d;
  }

  /** Paso horizontal que sube solo los escalones permitidos. */
  private andar(eje: 'x' | 'z', d: number, sube: boolean): void {
    const { pos } = this;
    const hecho = this.mover(eje, d);
    const falta = d - hecho;
    if (Math.abs(falta) < 1e-9) return;
    if (sube) {
      const enEje = pos[eje], y = pos.y;
      for (let n = 1; n <= this.ficha.escalon; n++) {
        if (!this.cabe(pos.x, y + n * CUBO, pos.z)) break;
        pos.y = y + n * CUBO;
        if (this.mover(eje, falta) !== 0) {
          this.escalonado += pos.y - y;
          return;
        }
        pos[eje] = enEje;
        pos.y = y;
      }
    }
    this.vel[eje] = 0;
  }
}

/** Solo frenan los sólidos y lo que aún no ha cargado; líquidos y gases se atraviesan. */
export function frena(estado: number): boolean {
  return estado === Estado.solido || estado === Estado.sinCargar;
}
