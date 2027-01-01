// Romper y poner cubos: ritmo, alcance y reglas. Sin pantalla, para poder probarlo solo.
import { CUBO, Estado, type Bloque, type Cubos, type EstadoEn } from '../comun/puerta.ts';
import { apuntar, igual, Linea, type Apuntado, type Celda } from './apuntar.ts';
import { FICHA_MANOS, leerFicha } from './fichas.ts';
import type { Mochila } from './mochila.ts';

export interface Accion {
  /** Botón apretado ahora. */
  sigue: boolean;
  /** Se ha apretado desde la última vez, aunque ya se haya soltado. */
  toque: boolean;
}

/** Lo que cambia al jugar con las demás partes: útiles, seres y avisos. Sin esto, se rompe a mano y nadie se entera. */
export interface Reglas {
  /** Cuántos golpes vale uno, con lo que se lleva en la mano. */
  fuerza(bloque: Bloque): number;
  golpeado(bloque: Bloque, c: Celda): void;
  roto(bloque: Bloque, c: Celda): void;
  puesto(bloque: Bloque, c: Celda): void;
  /** Lo que no cabe en la mochila. */
  sobra(id: string, c: Celda): void;
}

export class Manos {
  readonly ficha = leerFicha('manos', FICHA_MANOS);
  apuntado: Apuntado | null = null;
  /** Cuánto le falta al cubo apuntado para romperse, de 0 (entero) a 1. */
  roto = 0;
  /** Se ha roto un cubo que no cabía en la mochila. */
  llena = false;
  private golpeando: Celda | null = null;
  private golpes = 0;
  private esperaRomper = 0;
  private esperaPoner = 0;
  private linea: Linea | null = null;
  /** Mientras se apunta a un ser, el botón de romper le pega a él. */
  ocupadas = false;
  private readonly reglas?: Reglas;
  private readonly cubos: Cubos;
  private readonly estadoEn: EstadoEn;
  private readonly bloques: readonly Bloque[];
  private readonly mochila: Mochila;
  private readonly estorba: (c: Celda) => boolean;

  /** estorba: ¿ocupa el jugador ese cubo? */
  constructor(cubos: Cubos, estadoEn: EstadoEn, bloques: readonly Bloque[], mochila: Mochila, estorba: (c: Celda) => boolean, reglas?: Reglas) {
    this.reglas = reglas;
    this.cubos = cubos; this.estadoEn = estadoEn; this.bloques = bloques; this.mochila = mochila; this.estorba = estorba;
  }

  /** origen: en metros, sobre la línea de la mira. */
  avanzar(dt: number, origen: Celda, direccion: Celda, romper: Accion, poner: Accion): void {
    this.esperaRomper = Math.max(0, this.esperaRomper - dt);
    this.esperaPoner = Math.max(0, this.esperaPoner - dt);
    const mirar = (ignora?: (c: Celda) => boolean) => apuntar(this.estadoEn, origen, direccion, this.ficha.alcance, ignora);
    this.apuntado = mirar();
    if (!igual(this.apuntado?.cubo ?? null, this.golpeando)) this.soltarGolpe();

    if ((romper.sigue || romper.toque) && !this.esperaRomper && !this.ocupadas) {
      romper.toque = false;
      if (this.apuntado) {
        this.golpear(this.apuntado.cubo);
        this.esperaRomper = 1 / this.ficha.golpes;
        this.apuntado = mirar();
      }
    }

    if (!poner.sigue && !poner.toque) this.linea = null;
    else if (!this.esperaPoner) {
      if (poner.toque) { this.linea = new Linea(); poner.toque = false; }
      const linea = this.linea;
      // Los que se van poniendo no cuentan al apuntar: si no, la fila vendría hacia el jugador.
      const mira = linea && mirar((c) => linea.tiene(c));
      const c = mira && linea.siguiente(mira.hueco);
      if (c && this.colocar(c)) {
        linea!.anotar(c);
        this.esperaPoner = 1 / this.ficha.poner;
        this.apuntado = mirar();
      }
    }
  }

  /** ¿Se puede poner algo en ese hueco? */
  libre(c: Celda): boolean {
    const s = this.estadoEn(c.x, c.y, c.z);
    return s !== Estado.solido && s !== Estado.sinCargar && !this.estorba(c);
  }

  /** Deja a medias lo que se estuviera haciendo. */
  cortar(): void { this.linea = null; this.soltarGolpe(); }

  private soltarGolpe(): void { this.golpeando = null; this.golpes = this.roto = 0; }

  private golpear(c: Celda): void {
    const bloque = this.bloques[this.cubos.bloqueEn(c.x, c.y, c.z)];
    if (!bloque || bloque.golpes === null) return;
    const hacenFalta = bloque.golpes ?? 1;
    this.golpeando = c;
    this.golpes += this.reglas?.fuerza(bloque) ?? 1;
    this.roto = Math.min(1, this.golpes / hacenFalta);
    this.reglas?.golpeado(bloque, c);
    if (this.golpes < hacenFalta) return;
    this.soltarGolpe();
    if (!this.cubos.poner(c.x, c.y, c.z, 0)) return;
    const da = bloque.suelta === undefined ? bloque.id : bloque.suelta;
    if (da !== null && !this.mochila.sinFin && !this.mochila.guardar(da)) { this.llena = true; this.reglas?.sobra(da, c); }
    this.reglas?.roto(bloque, c);
  }

  private colocar(c: Celda): boolean {
    const lleva = this.mochila.enMano;
    if (!lleva || !this.libre(c)) return false;
    const n = this.bloques.findIndex((b) => b.id === lleva.id);
    if (n < 1 || !this.cubos.poner(c.x, c.y, c.z, n)) return false;
    this.mochila.gastar();
    this.reglas?.puesto(this.bloques[n], c);
    return true;
  }
}

/** ¿Se tocan un cubo y una caja con los pies en `pies` (metros)? */
export function toca(c: Celda, pies: Celda, ancho: number, alto: number): boolean {
  const m = ancho / 2, x = c.x * CUBO, y = c.y * CUBO, z = c.z * CUBO, r = 1e-4;
  return x + CUBO > pies.x - m + r && x < pies.x + m - r && y + CUBO > pies.y + r && y < pies.y + alto - r
    && z + CUBO > pies.z - m + r && z < pies.z + m - r;
}
