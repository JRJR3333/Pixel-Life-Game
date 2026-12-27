// Los animales: dónde salen, qué hacen, cómo crían y qué pasa si les pegas.
import { CUBO, DIA, Estado, MUNDO, type Entorno, type Punto, type Ser, type Vista, copiaCercana, envolver } from '../comun/puerta.ts';
import { type Dado, crearDado, numeroDe, revolver, uno } from './azar.ts';
import { type Andares, type Cuerpo, caminar, corte, crearCuerpo, cubo, flotar, pisar, seVen } from './cuerpo.ts';
import { ANIMALES, type Ambiente, type Especie, IDS_ESPECIES, type IdEspecie, especie } from './fichas.ts';
import { type Genes, alAzar, factor, heredar, repasar } from './genes.ts';
import { type Mapa, type Muestra, mirar } from './mapa.ts';

const LADO = MUNDO.lado * CUBO;
/** Lado de una zona, en cubos: 128 m. */
const ZONA = 512;
const PASO = 32;
const POR_LADO = MUNDO.lado / ZONA;

type Hace = 'quieto' | 'comer' | 'andar' | 'huir' | 'atacar' | 'dormir';

export interface Animal extends Cuerpo {
  id: number;
  tipo: IdEspecie;
  f: Especie;
  zona: Zona;
  /** Segundo de la partida en que nace; si aún no ha llegado, es un huevo. */
  nace: number;
  genes: Genes;
  vida: number;
  hace: Hace;
  /** Hacia dónde va, y hasta cuándo sigue con lo que hace. */
  dx: number; dz: number;
  hasta: number;
  piensa: number;
  aliento: number;
  cansado: boolean;
  /** Tras un golpe, hasta cuándo sigue enfadado o asustado. */
  alterado: number;
  /** Altura a la que vuela o nada. */
  altura: number;
  muerde: number;
  golpe: number;
  /** Tiempo que lleva sin moverse por no estar entre los más cercanos. */
  debe: number;
  /** La zona de cubos ya ha llegado y está bien colocado. */
  puesto: boolean;
  andares: Andares;
  vistas: Vista[];
}

/** Lo que los animales saben de un poblado. */
export interface Vecindad { readonly centro: Punto; readonly hoguera: boolean }

interface Zona {
  clave: number;
  x: number; z: number; // esquina, en cubos
  sitios: Muestra[];
  animales: Animal[];
  especies: IdEspecie[];
  /** Segundo en que nace la siguiente cría de cada especie, y en que vuelve una especie perdida. */
  crias: Partial<Record<IdEspecie, number>>;
  vuelve: Partial<Record<IdEspecie, number>>;
  huevos: { dia: number; van: number };
  /** Ha cambiado respecto a lo que sale de la semilla: hay que guardarla. */
  tocada: boolean;
}

/** [especie, x, z, nace, vida, genes] */
type Fila = [string, number, number, number, number, number[]];
interface ZonaGuardada { a: Fila[]; c: Zona['crias']; v: Zona['vuelve'] }
export type FaunaGuardada = Record<string, ZonaGuardada>;

/** Parte del camino hasta ser adulto, por etapas: así cambia de tamaño tres veces y no a cada momento. */
export function edadDe(segundos: number, adulto: number): number {
  const parte = segundos / (adulto * DIA);
  return ANIMALES.etapas[parte >= 1 ? 3 : Math.max(0, Math.floor(parte * 3))];
}

export class Fauna {
  readonly vistas: Vista[] = [];
  peligro = 0;
  activos: Animal[] = [];
  private readonly zonas = new Map<number, Zona>();
  private readonly guardadas = new Map<number, ZonaGuardada>();
  private readonly semilla: number;
  private readonly dado: Dado;
  private siguiente = 1;
  private turno = 0;
  /** Segundos de juego de verdad, para moverse y decidir. El reloj, que puede pararse o ir a saltos, solo cuenta edades y crías. */
  private tiempo = 0;
  /** Los animales no hacen daño. Para probar; no se guarda. */
  pacificos = false;
  /** Cubos que dan miedo: hogueras y fuego. */
  private readonly fuegos = new Map<string, Punto>();
  private readonly e: Entorno;
  private readonly mapa: Mapa;
  private readonly poblados: readonly Vecindad[];

  constructor(e: Entorno, mapa: Mapa, poblados: readonly Vecindad[], guardado: unknown) {
    this.e = e;
    this.mapa = mapa;
    this.poblados = poblados;
    this.semilla = numeroDe(`fauna ${e.semilla}`);
    this.dado = crearDado(revolver(this.semilla, Math.floor(e.reloj.segundos)));
    if (guardado && typeof guardado === 'object') {
      for (const [k, z] of Object.entries(guardado as FaunaGuardada)) if (Array.isArray(z?.a)) this.guardadas.set(Number(k), z);
    }
  }

  // --- Zonas

  private crearZona(i: number, k: number): Zona {
    const clave = i + k * POR_LADO, x = i * ZONA, z = k * ZONA;
    const dado = crearDado(revolver(this.semilla, clave)), sitios = mirar(this.mapa, x + PASO / 2, z + PASO / 2, PASO, ZONA / PASO);
    const zona: Zona = { clave, x, z, sitios, animales: [], especies: [], crias: {}, vuelve: {}, huevos: { dia: -1, van: 0 }, tocada: false };
    const ahora = this.e.reloj.segundos, antes = this.guardadas.get(clave);
    for (const tipo of IDS_ESPECIES) {
      const f = especie(tipo), toca = dado() < f.zonas, sale = crearDado(revolver(this.semilla, clave, numeroDe(tipo)));
      if (!toca || !this.sitiosDe(zona, f).length) continue;
      zona.especies.push(tipo);
      if (!antes) this.soltarGrupo(zona, tipo, f.empiezan, sale, (d) => -f.adulto * DIA * (d() < 0.8 ? 1 : d()));
    }
    if (antes) {
      zona.tocada = true;
      zona.crias = { ...antes.c };
      zona.vuelve = { ...antes.v };
      for (const [tipo, ax, az, nace, vida, genes] of antes.a) {
        if (!Object.hasOwn(IDS_POR_NOMBRE, tipo) || ![ax, az, nace, vida].every(Number.isFinite)) continue;
        const a = this.meter(zona, tipo as IdEspecie, ax, this.alturaEn(zona, ax, az), az, nace, repasar(genes));
        a.vida = Math.min(vida, a.vida);
      }
    }
    // Las que se quedaron sin nadie y no tienen fecha de vuelta la reciben ahora.
    for (const tipo of zona.especies) if (!zona.animales.some((a) => a.tipo === tipo)) zona.vuelve[tipo] ??= ahora + ANIMALES.vuelven * DIA;
    return zona;
  }

  private sitiosDe(zona: Zona, f: Especie): Muestra[] {
    return zona.sitios.filter((s) => (f.ambiente as Ambiente[]).includes(s.ambiente) && (s.ambiente !== 'agua' || s.agua - s.y >= 4) && (f.caracter !== 'hostil' || !this.protegido(s)));
  }

  private protegido(s: { x: number; z: number }): boolean {
    const lejos = (p: { x: number; z: number }) => Math.hypot(copiaCercana(p.x, s.x, MUNDO.lado) - s.x, copiaCercana(p.z, s.z, MUNDO.lado) - s.z) * CUBO;
    return lejos(this.mapa.inicio) < ANIMALES.lejosDelInicio
      || this.poblados.some(({ centro: p }) => lejos({ x: p.x / CUBO, z: p.z / CUBO }) < ANIMALES.lejosDelPoblado);
  }

  private alturaEn(zona: Zona, x: number, z: number): number {
    let mejor = zona.sitios[0], menos = Infinity;
    for (const s of zona.sitios) {
      const d = (s.x * CUBO - x) ** 2 + (s.z * CUBO - z) ** 2;
      if (d < menos) { menos = d; mejor = s; }
    }
    return (mejor.agua ? (mejor.y + mejor.agua) / 2 : mejor.y) * CUBO;
  }

  private soltarGrupo(zona: Zona, tipo: IdEspecie, cuantos: number, dado: Dado, nace: (d: Dado) => number, lejosDe?: Punto): void {
    const f = especie(tipo);
    let sitios = this.sitiosDe(zona, f);
    if (lejosDe) sitios = sitios.filter((s) => Math.hypot(this.cerca(s.x * CUBO, lejosDe.x), this.cerca(s.z * CUBO, lejosDe.z)) > 60);
    if (!sitios.length) return;
    let s = uno(sitios, dado);
    for (let i = 0; i < cuantos; i++) {
      if (!f.grupo) s = uno(sitios, dado);
      const suelto = f.medio === 'agua' ? 1 : 3;
      const y = f.medio === 'agua' ? (s.y + s.agua) / 2 : s.y;
      this.meter(zona, tipo, s.x * CUBO + (dado() - 0.5) * 2 * suelto, y * CUBO, s.z * CUBO + (dado() - 0.5) * 2 * suelto, nace(dado), alAzar(dado));
    }
  }

  private meter(zona: Zona, tipo: IdEspecie, x: number, y: number, z: number, nace: number, genes: Genes): Animal {
    const f = especie(tipo), ahora = this.tiempo;
    const vistas: Vista[] = Array.from({ length: f.juntos ?? 1 }, () => ({ figura: tipo, x, y, z, giro: 0, gesto: 'quieto', fase: 0, edad: 1, genes }));
    const a: Animal = {
      ...crearCuerpo(x, y, z, this.dado() * Math.PI * 2), id: this.siguiente++, tipo, f, zona, nace, genes,
      vida: f.vida * factor(genes, 'vida'), hace: 'quieto', dx: 0, dz: 0, hasta: ahora + this.dado() * 4, piensa: ahora + this.dado(),
      aliento: 1, cansado: false, alterado: 0, altura: y, muerde: 0, golpe: 0, debe: 0, puesto: false, vistas,
      andares: { alto: Math.max(1, Math.ceil(f.alto / CUBO)), sube: f.alto > 0.4 ? 3 : 2, baja: 4, radio: Math.min(0.5, f.ancho / 2) },
    };
    zona.animales.push(a);
    return a;
  }

  /** Metros, con signo, hasta `a` desde `b`, por el camino más corto. */
  private cerca(a: number, b: number): number { return copiaCercana(a, b, LADO) - b; }

  private elegirZonas(): Zona[] {
    const { x, z } = this.e.jugador, r = ANIMALES.alcance / CUBO, px = x / CUBO, pz = z / CUBO, salida: Zona[] = [];
    let nuevas = 0;
    for (let k = Math.floor((pz - r) / ZONA); k <= Math.floor((pz + r) / ZONA); k++) for (let i = Math.floor((px - r) / ZONA); i <= Math.floor((px + r) / ZONA); i++) {
      const fx = Math.max(i * ZONA - px, 0, px - (i + 1) * ZONA), fz = Math.max(k * ZONA - pz, 0, pz - (k + 1) * ZONA);
      if (fx * fx + fz * fz > r * r) continue;
      const ci = envolver(i, POR_LADO), ck = envolver(k, POR_LADO), clave = ci + ck * POR_LADO;
      let zona = this.zonas.get(clave);
      if (!zona && nuevas++ < 1) this.zonas.set(clave, zona = this.crearZona(ci, ck)); // de una en una, para repartir el gasto
      if (zona) salida.push(zona);
    }
    return salida;
  }

  // --- Cada imagen

  avanzar(dt: number): void {
    const { reloj, jugador } = this.e, ahora = reloj.segundos;
    this.turno++;
    this.tiempo += dt;
    const zonas = this.elegirZonas();
    // Las cuentas de crías, una zona por imagen.
    if (zonas.length) this.contar(zonas[this.turno % zonas.length]);
    const distancia = (a: Animal) => this.cerca(a.x, jugador.x) ** 2 + this.cerca(a.z, jugador.z) ** 2;
    const lista = zonas.flatMap((z) => z.animales).map((a) => ({ a, d: distancia(a) })).sort((p, q) => p.d - q.d);
    this.activos = [];
    this.vistas.length = 0;
    let peligro = 0, orden = 0;
    for (const { a, d } of lista) {
      if (d > ANIMALES.alcance ** 2) break;
      const huevo = a.nace > ahora;
      a.debe += dt;
      if (!huevo && (orden < ANIMALES.aTodaMarcha || (a.id + this.turno) % 4 === 0)) {
        this.mover(a, Math.min(a.debe, 0.2), Math.sqrt(d));
        a.debe = 0;
      } else if (huevo && !a.puesto) this.colocar(a);
      if (!a.puesto) continue;
      if (!huevo) orden++;
      this.activos.push(a);
      this.pintar(a, huevo);
      if (!huevo && a.f.caracter === 'hostil' && !a.f.callado) peligro = Math.max(peligro, this.amenaza(a, Math.sqrt(d)));
    }
    this.peligro = Math.round(peligro);
  }

  private amenaza(a: Animal, d: number): number {
    if (a.hace === 'atacar') return 51 + 49 * Math.max(0, 1 - d / 25);
    return a.hace !== 'huir' && d < 25 ? 1 + 49 * (1 - d / 25) : 0;
  }

  private edad(a: Animal): number { return edadDe(this.e.reloj.segundos - a.nace, a.f.adulto); }

  /** Lo asienta en su sitio cuando los cubos han llegado. Devuelve si ya está. */
  private colocar(a: Animal): boolean {
    const x = cubo(a.x), y = cubo(a.y), z = cubo(a.z), en = this.e.estadoEn;
    if (en(x, y, z) === Estado.sinCargar) return (a.puesto = false);
    if (a.puesto) return true;
    if (a.f.medio === 'agua') {
      if (en(x, y, z) !== Estado.liquido) return false;
    } else {
      const s = pisar(en, x, y, z, 16, 16, a.andares.alto);
      if (s === null) return false;
      a.y = s * CUBO;
      if (en(x, s, z) === Estado.liquido) return false;
    }
    a.altura = a.y;
    return (a.puesto = true);
  }

  private mover(a: Animal, dt: number, d: number): void {
    if (!this.colocar(a)) return;
    const ahora = this.tiempo, { f } = a, corre = a.hace === 'huir' || a.hace === 'atacar';
    a.golpe = Math.max(0, a.golpe - dt * 3);
    a.aliento = Math.min(1, Math.max(0, a.aliento + (corre ? -dt / f.aguante : dt / f.descanso)));
    if (a.aliento === 0) a.cansado = true;
    else if (a.aliento > 0.9) a.cansado = false;
    if (ahora >= a.piensa) this.pensar(a, ahora, d);

    const velocidad = (corre ? f.correr * (a.cansado ? f.cansado : 1) : a.hace === 'andar' ? f.andar : 0)
      * factor(a.genes, 'velocidad') * (0.6 + 0.4 * this.edad(a));
    const { x: jx, y: jy, z: jz } = this.e.jugador, ix = this.cerca(jx, a.x), iz = this.cerca(jz, a.z);
    let anda = velocidad;
    if (a.hace === 'atacar') {
      const l = Math.hypot(ix, iz) || 1, alcance = 0.7 + f.ancho / 2;
      a.dx = ix / l; a.dz = iz / l;
      if (l < alcance) {
        anda = 0;
        const cuerpos = a.y < jy + 1.8 && a.y + f.alto > jy - 0.3;
        if (cuerpos && ahora >= a.muerde) {
          a.muerde = ahora + ANIMALES.muerde;
          this.e.sucesos.emitir('dano', { cuanto: Math.round(f.dano * factor(a.genes, 'fuerza')), causa: f.nombre });
          this.voz(a, 'alerta');
        }
      }
    }
    const en = this.e.estadoEn;
    let pasa = true;
    if (f.medio === 'tierra') pasa = caminar(a, a.dx, a.dz, anda, dt, a.andares, en);
    else if (f.medio === 'agua') pasa = flotar(a, a.dx, a.dz, anda, a.altura, dt, Estado.liquido, en);
    else {
      const meta = a.hace === 'atacar' ? jy + 1.2 : a.altura;
      pasa = flotar(a, a.dx, a.dz, anda, meta, dt, Estado.aire, en);
      if (anda === 0 && f.juntos === undefined && a.y > a.altura + 0.1) a.dx = a.dz = 0;
    }
    if (!pasa) { // rodea lo que le corta el paso
      const g = (this.dado() < 0.5 ? 1 : -1) * (0.7 + this.dado()), c = Math.cos(g), s = Math.sin(g);
      [a.dx, a.dz] = [a.dx * c - a.dz * s, a.dx * s + a.dz * c];
      if (corre) a.piensa = Math.max(a.piensa, ahora + 0.4);
    }
    a.x = envolver(a.x, LADO);
    a.z = envolver(a.z, LADO);
  }

  /** Decide qué hace. Dos veces por segundo como mucho, y cada uno en su momento. */
  private pensar(a: Animal, ahora: number, d: number): void {
    const { f } = a, dado = this.dado, j = this.e.jugador, luz = this.e.reloj.luz;
    a.piensa = ahora + 0.5 + dado() * 0.3;
    const fuego = f.medio === 'agua' ? null : this.fuegoCerca(a, f.miedoFuego);
    if (fuego) {
      this.rumbo(a, -this.cerca(fuego.x, a.x), -this.cerca(fuego.z, a.z));
      a.hace = f.caracter === 'hostil' || a.alterado > ahora ? 'huir' : 'andar';
      a.hasta = ahora + 2;
      this.altitud(a, true);
      return;
    }
    const cria = this.edad(a) < 0.7, dormido = a.hace === 'dormir';
    const ve = f.ve * (dormido ? 0.4 : f.noche === 'activo' && luz < 0.3 ? 1.25 : 1), alterado = a.alterado > ahora;
    const alturas = Math.abs(j.y - a.y) < (f.medio === 'aire' ? 12 : 5);
    const loVe = alturas && (alterado ? d < 30 : d < ve) && (d < 3 || seVen(this.e.estadoEn, a.x, a.y + f.alto * 0.8, a.z, a.x + this.cerca(j.x, a.x), j.y + 1.5, a.z + this.cerca(j.z, a.z)));
    const persigue = a.hace === 'atacar' && alturas && d < ve * 1.8;
    if ((loVe || persigue) && !this.pacificos && f.dano > 0 && !cria && (f.caracter === 'hostil' || alterado) && !a.cansado) {
      if (a.hace !== 'atacar') this.voz(a, 'alerta');
      a.hace = 'atacar';
      a.hasta = ahora + 1;
      return;
    }
    if (loVe && (f.caracter === 'bueno' || cria || a.cansado) && (f.ve > 0 || alterado)) {
      if (a.hace !== 'huir') this.voz(a, 'alerta');
      this.rumbo(a, -this.cerca(j.x, a.x) + (dado() - 0.5) * d, -this.cerca(j.z, a.z) + (dado() - 0.5) * d);
      a.hace = 'huir';
      a.hasta = ahora + 1.5 + dado();
      this.altitud(a, true);
      return;
    }
    if (ahora < a.hasta && a.hace !== 'atacar') return;

    // Su rutina: comer, pasear, descansar o dormir.
    if (f.noche === 'duerme' && luz < 0.25 && !alterado) {
      a.hace = 'dormir';
      a.hasta = ahora + 10 + dado() * 10;
      a.dx = a.dz = 0;
      this.altitud(a, false);
      return;
    }
    const r = dado();
    if (r < 0.45 || f.juntos) {
      a.hace = 'andar';
      a.hasta = ahora + 2 + dado() * 5;
      const meta = this.meta(a);
      this.rumbo(a, this.cerca(meta.x, a.x), this.cerca(meta.z, a.z));
      this.altitud(a, true);
    } else {
      a.hace = r < 0.8 && f.medio === 'tierra' ? 'comer' : 'quieto';
      a.hasta = ahora + 3 + dado() * 6;
      a.dx = a.dz = 0;
      this.altitud(a, false);
      if (dado() < 0.12 && d < 40) this.voz(a, 'tranquilo');
    }
  }

  /** Un sitio de su ambiente, sin alejarse de los suyos si va en grupo. */
  private meta(a: Animal): Punto {
    const suyos = a.f.grupo ? a.zona.animales.find((b) => b.tipo === a.tipo && b !== a) : undefined;
    if (suyos && (this.cerca(suyos.x, a.x) ** 2 + this.cerca(suyos.z, a.z) ** 2 > 100)) return suyos;
    const sitios = this.sitiosDe(a.zona, a.f);
    let s = uno(a.zona.sitios, this.dado);
    if (sitios.length) for (let i = 0; i < 4; i++) { // de cuatro al azar, el más cercano
      const otro = uno(sitios, this.dado);
      const lejos = (m: Muestra) => this.cerca(m.x * CUBO, a.x) ** 2 + this.cerca(m.z * CUBO, a.z) ** 2;
      if (i === 0 || lejos(otro) < lejos(s)) s = otro;
    }
    return { x: s.x * CUBO, y: 0, z: s.z * CUBO };
  }

  private rumbo(a: Animal, dx: number, dz: number): void {
    const l = Math.hypot(dx, dz) || 1;
    a.dx = dx / l;
    a.dz = dz / l;
  }

  private altitud(a: Animal, viaja: boolean): void {
    if (a.f.medio === 'tierra') return;
    const x = cubo(a.x), z = cubo(a.z), en = this.e.estadoEn;
    if (a.f.medio === 'agua') {
      a.altura = a.y + (this.dado() - 0.5) * 1.5;
      return;
    }
    const s = pisar(en, x, cubo(a.y), z, 0, 80, 1), suelo = s === null ? a.y : s * CUBO;
    const agua = s !== null && en(x, s, z) === Estado.liquido;
    a.altura = a.f.juntos ? suelo + 1 + this.dado() : viaja || agua ? suelo + 3 + this.dado() * 5 : suelo;
  }

  private fuegoCerca(a: Animal, r: number): Punto | null {
    const llega = (p: Punto) => this.cerca(p.x, a.x) ** 2 + this.cerca(p.z, a.z) ** 2 < r * r && Math.abs(p.y - a.y) < r;
    for (const p of this.poblados) if (p.hoguera && llega(p.centro)) return p.centro;
    for (const p of this.fuegos.values()) if (llega(p)) return p;
    return null;
  }

  /** Un cubo que calienta aparece o se va. */
  fuego(x: number, y: number, z: number, hay: boolean): void {
    const clave = `${x},${y},${z}`;
    if (!hay) this.fuegos.delete(clave);
    else if (this.fuegos.size < 300) this.fuegos.set(clave, { x: x * CUBO, y: y * CUBO, z: z * CUBO });
  }

  dondeHayFuego(): [number, number, number][] {
    return [...this.fuegos.keys()].map((k) => k.split(',').map(Number) as [number, number, number]);
  }

  private voz(a: Animal, animo: 'tranquilo' | 'alerta' | 'herido'): void {
    this.e.sucesos.emitir('voz', { figura: a.tipo, animo, en: { x: a.x, y: a.y + a.f.alto, z: a.z }, edad: this.edad(a) });
  }

  private pintar(a: Animal, huevo: boolean): void {
    const { jugador } = this.e, ahora = this.tiempo, x = copiaCercana(a.x, jugador.x, LADO), z = copiaCercana(a.z, jugador.z, LADO);
    const corre = a.hace === 'huir' || a.hace === 'atacar', edad = this.edad(a), n = a.vistas.length;
    const enAire = a.f.medio === 'aire' && (n > 1 || a.y > a.altura + 0.15 || a.hace === 'andar' || corre);
    for (let i = 0; i < n; i++) {
      const v = a.vistas[i];
      v.x = x; v.y = a.y; v.z = z;
      v.giro = a.giro;
      v.golpe = a.golpe;
      if (huevo) { v.figura = 'huevo'; v.gesto = 'quieto'; v.edad = 1; v.genes = undefined; this.vistas.push(v); return; }
      v.figura = a.tipo;
      v.genes = a.genes;
      v.edad = edad;
      v.gesto = a.f.medio === 'agua' || a.mojado ? 'nadar' : enAire ? 'volar'
        : a.hace === 'atacar' && a.muerde > ahora + ANIMALES.muerde - 0.4 ? 'golpear' : corre ? 'correr' : a.hace as Vista['gesto'];
      v.fase = v.gesto === 'andar' || v.gesto === 'correr' ? a.recorrido : ahora + a.id + i * 0.37;
      if (n > 1) { // el banco o el enjambre, cada uno en su sitio y dando vueltas
        const w = ahora * (0.8 + i * 0.13) + i * 2.4, r = a.f.ancho * 0.45;
        v.x += Math.cos(w) * r;
        v.z += Math.sin(w * 0.9) * r;
        v.y += Math.sin(w * 1.3) * a.f.alto * 0.25;
        v.giro += Math.sin(w) * 0.5;
      }
      this.vistas.push(v);
    }
  }

  // --- Crías

  private contar(zona: Zona): void {
    const { segundos: ahora, dia } = this.e.reloj;
    for (const tipo of zona.especies) {
      const f = especie(tipo), suyos = zona.animales.filter((a) => a.tipo === tipo);
      if (!suyos.length) {
        zona.vuelve[tipo] ??= ahora + ANIMALES.vuelven * DIA;
        if (ahora < zona.vuelve[tipo]!) continue;
        this.soltarGrupo(zona, tipo, Math.min(2, f.maximo), this.dado, () => ahora - f.adulto * DIA, this.e.jugador);
        if (zona.animales.some((a) => a.tipo === tipo)) { delete zona.vuelve[tipo]; zona.tocada = true; }
        continue;
      }
      const adultos = suyos.filter((a) => ahora - a.nace >= f.adulto * DIA && a.puesto), parejas = Math.floor(adultos.length / 2);
      const cada = f.cria * DIA / Math.max(1, parejas);
      zona.crias[tipo] ??= ahora + cada * (0.5 + this.dado());
      if (ahora >= zona.crias[tipo]!) {
        zona.crias[tipo] = ahora + cada * (0.8 + 0.4 * this.dado());
        if (parejas > 0 && suyos.length < f.maximo) {
          const madre = uno(adultos, this.dado), padre = uno(adultos.filter((a) => a !== madre), this.dado);
          const cria = this.meter(zona, tipo, madre.x, madre.y, madre.z, f.huevos ? ahora + ANIMALES.incubar * DIA : ahora, heredar(madre.genes, padre.genes, this.dado));
          cria.y = madre.y;
          cria.altura = madre.y;
          zona.tocada = true;
        }
      }
      if (f.pone && adultos.length) {
        if (zona.huevos.dia !== dia) zona.huevos = { dia, van: 0 };
        // Se mira muchas veces al día: cada vez, con la probabilidad justa para que salga la cuenta.
        const probabilidad = adultos.length * (ahora - (this.miradas.get(zona.clave) ?? ahora)) / (f.pone * DIA);
        if (zona.huevos.van < ANIMALES.huevosAlDia && this.dado() < probabilidad) {
          const g = uno(adultos, this.dado);
          zona.huevos.van++;
          this.e.sucesos.emitir('cae', { id: 'huevo', cantidad: 1, en: { x: g.x, y: g.y, z: g.z } });
        }
      }
    }
    this.miradas.set(zona.clave, ahora);
  }
  private readonly miradas = new Map<number, number>();

  // --- El jugador

  apuntar(o: Punto, d: Punto, alcance: number): Ser | null {
    let mejor: Ser | null = null;
    for (const a of this.activos) {
      const x = this.cerca(a.x, o.x), z = this.cerca(a.z, o.z);
      if (x * x + z * z > (alcance + 2) ** 2) continue;
      const huevo = a.nace > this.e.reloj.segundos, m = huevo ? 0.4 : 0.5 + 0.5 * this.edad(a);
      const distancia = corte(o.x, o.y, o.z, d.x, d.y, d.z, o.x + x, a.y, o.z + z, Math.max(0.35, (huevo ? 0.6 : a.f.ancho) * m), Math.max(0.35, a.f.alto * m));
      if (distancia <= Math.min(alcance, mejor?.distancia ?? Infinity)) mejor = { id: a.id, especie: a.tipo, nombre: huevo ? `Huevo de ${a.f.nombre.toLowerCase()}` : a.f.nombre, distancia };
    }
    return mejor;
  }

  /** Devuelve false si no es uno de los suyos. */
  golpear(id: number, dano: number): boolean {
    const a = this.activos.find((b) => b.id === id);
    if (!a) return false;
    const ahora = this.tiempo, en = { x: a.x, y: a.y, z: a.z }, { sucesos } = this.e;
    a.zona.tocada = true;
    if (a.nace > this.e.reloj.segundos) {
      this.quitar(a);
      sucesos.emitir('cae', { id: 'huevo', cantidad: 1, en });
      return true;
    }
    a.vida -= dano;
    a.golpe = 1;
    // Los suyos se enteran: huyen o se defienden juntos.
    for (const b of a.zona.animales) if (b === a || (a.f.grupo && b.tipo === a.tipo && this.cerca(b.x, a.x) ** 2 + this.cerca(b.z, a.z) ** 2 < 225)) {
      b.alterado = ahora + 12;
      b.piensa = ahora;
      if (b.hace === 'dormir') b.hace = 'quieto';
    }
    this.voz(a, 'herido');
    if (a.vida > 0) return true;
    this.quitar(a);
    sucesos.emitir('hecho', { tipo: 'cazar', de: a.tipo, en });
    sucesos.emitir('particulas', { tipo: 'humo', en: { ...en, y: en.y + a.f.alto / 2 }, cuantas: 8 });
    // De una cría sale la mitad, y siempre algo.
    const parte = this.edad(a) < 1 ? 0.5 : 1;
    for (const [que, cuantos] of Object.entries(a.f.da)) sucesos.emitir('cae', { id: que, cantidad: Math.ceil(cuantos * parte), en });
    return true;
  }

  // --- Para probar

  /** Pone un adulto en ese sitio, o al lado, donde quepa. Devuelve false si no cabe. */
  crear(tipo: IdEspecie, cerca: Punto): boolean {
    const f = especie(tipo), en = this.e.estadoEn, y = cubo(cerca.y), alto = Math.max(1, Math.ceil(f.alto / CUBO));
    const i = envolver(Math.floor(cerca.x / CUBO / ZONA), POR_LADO), k = envolver(Math.floor(cerca.z / CUBO / ZONA), POR_LADO), clave = i + k * POR_LADO;
    // Los de tierra, a un par de pasos como mucho; los peces, en el agua más cercana.
    for (let r = 0; r <= (f.medio === 'agua' ? 80 : 8); r += 2) for (let n = 0; n < (r ? 16 : 1); n++) {
      const x = cubo(cerca.x) + Math.round(Math.cos(n * Math.PI / 8) * r), z = cubo(cerca.z) + Math.round(Math.sin(n * Math.PI / 8) * r);
      let s: number | null = null;
      if (f.medio === 'agua') { for (let b = y + 2; b > y - 16 && s === null; b--) if (en(x, b, z) === Estado.liquido && en(x, b - 1, z) === Estado.liquido) s = b - 1; }
      else if ((s = pisar(en, x, y, z, 8, 12, alto)) !== null && en(x, s, z) === Estado.liquido) s = null;
      if (s === null) continue;
      let zona = this.zonas.get(clave);
      if (!zona) this.zonas.set(clave, zona = this.crearZona(i, k));
      this.meter(zona, tipo, envolver((x + 0.5) * CUBO, LADO), s * CUBO, envolver((z + 0.5) * CUBO, LADO), this.e.reloj.segundos - f.adulto * DIA, alAzar(this.dado));
      zona.tocada = true;
      return true;
    }
    return false;
  }

  /** Quita los hostiles a menos de esos metros y dice cuántos eran. */
  quitarHostiles(metros: number): number {
    const { jugador: j } = this.e;
    // Se mira en las zonas y no en los activos: en pausa, los recién creados aún no lo son.
    const van = [...this.zonas.values()].flatMap((z) => z.animales).filter((a) => a.f.caracter === 'hostil' && Math.hypot(this.cerca(a.x, j.x), this.cerca(a.z, j.z)) < metros);
    for (const a of van) { a.zona.tocada = true; this.quitar(a); }
    return van.length;
  }

  private quitar(a: Animal): void {
    a.zona.animales.splice(a.zona.animales.indexOf(a), 1);
    const i = this.activos.indexOf(a);
    if (i >= 0) this.activos.splice(i, 1);
  }

  guardar(): FaunaGuardada {
    const salida: FaunaGuardada = Object.fromEntries(this.guardadas);
    const corto = (n: number) => Math.round(n * 10) / 10;
    for (const z of this.zonas.values()) if (z.tocada) {
      salida[z.clave] = {
        a: z.animales.map((a) => [a.tipo, corto(a.x), corto(a.z), Math.round(a.nace), corto(a.vida), a.genes]), c: z.crias, v: z.vuelve,
      };
    }
    return salida;
  }
}

const IDS_POR_NOMBRE = Object.fromEntries(IDS_ESPECIES.map((id) => [id, true]));
