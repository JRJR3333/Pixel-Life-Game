// Las obras de un poblado: dónde van, en qué cubo están y qué hay que arreglar. El constructor solo se pone al lado.
import { CUBO, type Celda, type Entorno, MUNDO, envolver } from '../comun/puerta.ts';
import { crearDado, revolver } from './azar.ts';
import { type FichaObra, OBRAS, OFICIOS } from './fichas.ts';
import { type Mapa, despejado } from './mapa.ts';
import { PLANOS, type Plano, type Pieza, girar } from './planos.ts';

export interface Obra {
  ficha: FichaObra;
  plano: Plano;
  /** Cubo del centro; y es el primero libre sobre el suelo. */
  x: number; y: number; z: number;
  cuartos: number;
  /** Cubos ya puestos del plano. */
  van: number;
}
export type ObraGuardada = [puesto: number, x: number, y: number, z: number, cuartos: number, van: number];
export interface ObrasGuardadas { hechas: ObraGuardada[]; rotos: [number, number][]; resto: number }

const clave = (x: number, y: number, z: number) => x + MUNDO.lado * (z + MUNDO.lado * y);

export class Obras {
  readonly lista: (Obra | null)[] = OBRAS.map(() => null);
  private readonly rotos: [obra: number, pieza: number][] = [];
  /** Qué pieza hay en cada cubo puesto. */
  private readonly puestos = new Map<number, [number, number]>();
  private resto = 0;
  private espera = 0;
  private readonly e: Entorno;
  private readonly mapa: Mapa;
  private readonly centro: Celda;
  private readonly semilla: number;

  constructor(e: Entorno, mapa: Mapa, centro: Celda, semilla: number, guardado?: Partial<ObrasGuardadas>) {
    this.e = e;
    this.mapa = mapa;
    this.centro = centro;
    this.semilla = semilla;
    for (const g of guardado?.hechas ?? []) {
      if (!Array.isArray(g) || !g.every(Number.isFinite) || !OBRAS[g[0]]) continue;
      const o: Obra = { ficha: OBRAS[g[0]], plano: this.plano(g[0]), x: g[1], y: g[2], z: g[3], cuartos: g[4], van: 0 };
      this.lista[g[0]] = o;
      while (o.van < Math.min(g[5], o.plano.piezas.length)) this.apuntar(g[0], o, o.van++);
    }
    for (const r of guardado?.rotos ?? []) if (Array.isArray(r) && this.lista[r[0]]?.plano.piezas[r[1]]) this.rotos.push([r[0], r[1]]);
    this.resto = guardado?.resto || 0;
  }

  private plano(i: number): Plano { return PLANOS[OBRAS[i].plano](crearDado(revolver(this.semilla, i))); }

  /** Pone de golpe lo que ya estaba al empezar la partida. */
  fundar(): void {
    OBRAS.forEach((f, i) => {
      if (!f.hecha) return;
      const o = this.empezar(i);
      if (!o) return;
      this.e.cubos.ponerVarios(o.plano.piezas.map((p) => ({ ...this.sitio(o, p), bloque: p.bloque })));
      while (o.van < o.plano.piezas.length) this.apuntar(i, o, o.van++);
    });
  }

  private apuntar(i: number, o: Obra, n: number): void {
    const s = this.sitio(o, o.plano.piezas[n]);
    this.puestos.set(clave(s.x, s.y, s.z), [i, n]);
  }

  sitio(o: Obra, p: Celda): Celda {
    const g = girar(p, o.cuartos);
    return { x: envolver(o.x + g.x, MUNDO.lado), y: o.y + p.y, z: envolver(o.z + g.z, MUNDO.lado) };
  }

  /** Le busca un sitio llano y despejado, lejos de las demás. Null si no cabe. */
  private empezar(i: number): Obra | null {
    const ficha = OBRAS[i], plano = this.plano(i), giro = crearDado(revolver(this.semilla, 77))() * Math.PI * 2;
    for (let n = 0; n < 24; n++) {
      // Reparte las obras alrededor del centro; si no cabe, prueba más allá.
      const angulo = giro + (i * 0.382 + n * 0.125) * Math.PI * 2, r = (ficha.lejos + (ficha.lejos ? Math.floor(n / 8) * 6 : 0)) / CUBO;
      const x = Math.round(this.centro.x + Math.cos(angulo) * r), z = Math.round(this.centro.z + Math.sin(angulo) * r);
      const estorba = this.lista.some((o) => o && Math.max(Math.abs(o.x - x), Math.abs(o.z - z)) < o.plano.medio + plano.medio + 4);
      if (!estorba && despejado(this.mapa, x, z, plano.medio, 3)) {
        const alturas = [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => this.e.sueloEn(envolver(x + a * plano.medio, MUNDO.lado), envolver(z + b * plano.medio, MUNDO.lado)));
        // Cuenta lo que haya construido el jugador: ahí no se pone nada.
        if (Math.max(...alturas) - Math.min(...alturas) <= 3) {
          const dx = this.centro.x - x, dz = this.centro.z - z;
          const cuartos = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz >= 0 ? 0 : 2;
          return (this.lista[i] = { ficha, plano, x, y: Math.min(...alturas), z, cuartos, van: 0 });
        }
      }
      if (!ficha.lejos) break;
    }
    return null;
  }

  /** La obra en marcha, y el cubo que toca. */
  get tarea(): { obra: Obra; pieza: Pieza } | null {
    const roto = this.rotos[0];
    if (roto) { const obra = this.lista[roto[0]]!; return { obra, pieza: obra.plano.piezas[roto[1]] }; }
    const obra = this.enMarcha();
    return obra ? { obra, pieza: obra.plano.piezas[obra.van] } : null;
  }
  private enMarcha(): Obra | null { return this.lista.find((o) => o && o.van < o.plano.piezas.length) ?? null; }

  /** `segundos` de juego con `manos` constructores; `libre` dice si un cubo se puede poner sin pillar a nadie. */
  avanzar(segundos: number, manos: number, ritmo: number, conoce: (id: string) => boolean, libre: (c: Celda) => boolean): void {
    this.espera -= segundos;
    if (!this.tarea && this.espera <= 0) {
      this.espera = 30;
      const i = OBRAS.findIndex((f, n) => !this.lista[n] && (!f.necesita || conoce(f.necesita)));
      if (i >= 0) this.empezar(i);
    }
    const t = this.tarea;
    if (!t || manos <= 0) return;
    const { ficha, plano } = t.obra, [desde, hasta] = OFICIOS.constructor.horario;
    // Los minutos de la ficha cuentan también las noches: de día va más deprisa para que salga la cuenta.
    const porSegundo = plano.piezas.length / (ficha.minutos * 60 * (hasta - desde)) * Math.min(1, manos / ficha.constructores) * ritmo;
    this.resto = Math.min(this.resto + segundos * porSegundo, plano.piezas.length);
    const cambios: (Celda & { bloque: number })[] = [];
    while (this.resto >= 1) {
      const siguiente = this.tarea;
      if (!siguiente || siguiente.obra !== t.obra) break;
      const s = this.sitio(siguiente.obra, siguiente.pieza), hay = this.e.cubos.bloqueEn(s.x, s.y, s.z);
      if (hay <= 0 && !libre(s)) { this.resto = Math.min(this.resto, 1); break; } // espera a que se quite
      this.resto--;
      // Si ahí ya hay algo, del terreno o del jugador, se respeta.
      const roto = this.rotos.shift();
      const [i, n] = roto ?? [this.lista.indexOf(siguiente.obra), siguiente.obra.van++];
      if (hay <= 0) {
        cambios.push({ ...s, bloque: siguiente.pieza.bloque });
        if (!roto) this.apuntar(i, siguiente.obra, n);
      }
    }
    if (cambios.length) this.e.cubos.ponerVarios(cambios);
  }

  /** Para probar: acaba lo empezado y lo roto; con `todas`, también lo que aún no se sabe hacer. Devuelve los nombres. */
  terminar(todas: boolean, libre: (c: Celda) => boolean): string[] {
    const hechas = new Set<string>();
    for (let n = 0; n < OBRAS.length * 2 + 2; n++) {
      if (!this.tarea && todas) { this.espera = 0; this.avanzar(0, 0, 1, () => true, libre); }
      const t = this.tarea;
      if (!t) break;
      hechas.add(t.obra.ficha.nombre);
      const quedaba = `${t.obra.van} ${this.rotos.length}`;
      this.avanzar(1e6, t.obra.ficha.constructores, 1, () => todas, libre);
      if (`${t.obra.van} ${this.rotos.length}` === quedaba) break; // alguien estorba
    }
    this.resto = 0;
    return [...hechas];
  }

  /** Alguien ha quitado un cubo: si era de una obra, habrá que arreglarlo. */
  quitado(x: number, y: number, z: number): void {
    const p = this.puestos.get(clave(x, y, z));
    if (p && !this.rotos.some((r) => r[0] === p[0] && r[1] === p[1])) this.rotos.push(p);
  }

  /** Sitios para dormir a cubierto: el hueco y la puerta por la que se entra. En metros. */
  camas(): { x: number; z: number; puerta: { x: number; z: number } }[] {
    return this.lista.flatMap((o) => (!o || o.van < o.plano.piezas.length ? [] : Array.from({ length: o.plano.camas }, (_, i) => {
      const punto = (x: number, z: number) => { const g = girar({ x, y: 0, z }, o.cuartos); return { x: (o.x + g.x + 0.5) * CUBO, z: (o.z + g.z + 0.5) * CUBO }; };
      const choza = o.ficha.plano === 'choza';
      return { ...(choza ? punto(i % 2 ? 2.5 : -2.5, i < 2 ? -2.5 : 1.5) : punto((i - 1) * 3, 1)), puerta: punto(0, choza ? o.plano.medio + 3 : 5) };
    })));
  }

  /** Dónde está una obra hecha, para trabajar en ella. */
  centroDe(plano: string): { x: number; z: number; medio: number; cuartos: number } | null {
    const o = this.lista.find((v) => v?.ficha.plano === plano && v.van >= v.plano.piezas.length);
    return o ? { x: o.x * CUBO, z: o.z * CUBO, medio: o.plano.medio * CUBO, cuartos: o.cuartos } : null;
  }

  guardar(): ObrasGuardadas {
    return {
      hechas: this.lista.flatMap((o, i) => (o ? [[i, o.x, o.y, o.z, o.cuartos, o.van] as ObraGuardada] : [])), rotos: this.rotos, resto: Math.round(this.resto * 100) / 100,
    };
  }
}
