// Un poblado: su gente andando, trabajando, comiendo y durmiendo. Las cuentas están en poblacion.ts y las obras, en obras.ts.
import { CUBO, DIA, Estado, MUNDO, type Celda, type Entorno, type Poblado as Ficha, type Punto, type Ser, type Trato, type Vista, copiaCercana, envolver } from '../comun/puerta.ts';
import { crearDado, numeroDe, revolver } from './azar.ts';
import { type Andares, type Cuerpo, caminar, corte, crearCuerpo, cubo, orientar, pisar, seVen } from './cuerpo.ts';
import { edadDe } from './fauna.ts';
import { IDS_OFICIOS, OFICIOS, PERSONAS, POBLADO, type Trueque, oficio } from './fichas.ts';
import { repasar } from './genes.ts';
import type { Mapa } from './mapa.ts';
import { Obras, type ObrasGuardadas } from './obras.ts';
import { girar } from './planos.ts';
import { type Ayudas, type Censo, type Persona, SIN_AYUDAS, fundar, llegar, pasarDia } from './poblacion.ts';

const LADO = MUNDO.lado * CUBO;
const ANDARES: Andares = { alto: 7, sube: 3, baja: 5, radio: 0.3 };
const COLORES = [0xb5523b, 0x3f7f8c];
const ID_BASE = 1_000_000;

type Sitio = { x: number; z: number };
/** Adónde va ahora: por dónde pasa, hacia dónde mira al llegar y qué hace allí. */
interface Plan { clave: string; pasos: Sitio[]; mira: Sitio | null; gesto: Vista['gesto']; dormido: boolean; trabaja: boolean }
interface Vecino extends Cuerpo {
  p: Persona;
  plan: Plan;
  paso: number;
  piensa: number;
  puesto: boolean;
  /** Da un rodeo hasta ese segundo, hacia ese lado. */
  rodeo: number; lado: number;
  /** Lo más cerca que ha estado de su sitio, y desde cuándo no mejora. */
  mejor: number; desde: number;
  vida: number; herido: number; susto: number; golpe: number;
  tratos: { dia: number; van: number };
  llega: boolean;
  /** Ya está junto a su puesto, aunque se esté moviendo un par de pasos. */
  enObra: boolean;
  debe: number;
  vista: Vista;
}
export interface PobladoGuardado { censo: Censo; obras: ObrasGuardadas }

const NADA: Plan = { clave: '', pasos: [], mira: null, gesto: 'quieto', dormido: false, trabaja: false };

export class Poblado implements Ficha {
  readonly id: number;
  readonly nombre: string;
  /** Metros. */
  readonly centro: Punto;
  readonly radio = POBLADO.radio;
  readonly obras: Obras;
  censo: Censo;
  vecinos: Vecino[] = [];
  activo = false;
  private turno = 0;
  /** Segundos de juego de verdad, para moverse. El reloj, que puede pararse o ir a saltos, dice la hora, la edad y lo que avanza la obra. */
  private tiempo = 0;
  /** Segundo del reloj hasta el que está hecha la cuenta de la obra. */
  private obra: number;
  /** El reloj va tan deprisa que nadie llegaría andando a su sitio. */
  private deprisa = false;
  private visto: number;
  private readonly semilla: number;
  private readonly e: Entorno;

  constructor(e: Entorno, mapa: Mapa, id: number, centro: Celda, guardado: Partial<PobladoGuardado> | null) {
    this.e = e;
    this.id = id;
    this.nombre = POBLADO.nombres[id % POBLADO.nombres.length];
    this.centro = { x: centro.x * CUBO, y: centro.y * CUBO, z: centro.z * CUBO };
    this.semilla = revolver(numeroDe(`poblado ${e.semilla}`), id);
    this.censo = leerCenso(guardado?.censo) ?? { ...fundar(ID_BASE * (id + 1), crearDado(this.semilla)), dia: e.reloj.dia };
    this.obras = new Obras(e, mapa, centro, this.semilla, guardado?.obras);
    if (!guardado) this.obras.fundar();
    this.obra = this.visto = e.reloj.segundos;
  }

  get hoguera(): boolean { return this.obras.centroDe('hoguera') !== null; }
  get personas(): number { return this.censo.gente.length; }

  private ayudas(): Ayudas {
    const h = this.e.historia;
    return h ? { tope: h.topePersonas(this.id), conoce: (id) => h.conoce(this.id, id), mejoras: h.mejoras(this.id) } : SIN_AYUDAS;
  }

  avanzar(dt: number): void {
    const { reloj, jugador } = this.e, ayudas = this.ayudas();
    this.tiempo += dt;
    this.deprisa = reloj.segundos - this.visto > dt * 5 || this.censo.dia < reloj.dia - 1;
    this.visto = reloj.segundos;
    // Un día por imagen: si ha pasado mucho, se pone al día poco a poco.
    if (this.censo.dia < reloj.dia) pasarDia(this.censo, ayudas, crearDado(revolver(this.semilla, this.censo.dia + 1)));

    const d = Math.hypot(copiaCercana(this.centro.x, jugador.x, LADO) - jugador.x, copiaCercana(this.centro.z, jugador.z, LADO) - jugador.z);
    const estaba = this.activo;
    this.activo = d < POBLADO.alcance + (estaba ? 20 : 0);
    if (this.activo) {
      if (!estaba) this.vecinos = [];
      this.moverGente(dt, this.tiempo);
    } else this.vecinos = [];

    // La obra sigue aunque no haya nadie mirando; de lejos, a ratos. Como mucho un día por imagen, igual que las cuentas.
    const falta = Math.min(DIA, reloj.segundos - this.obra);
    if (falta < 0) this.obra = reloj.segundos;
    else if (this.activo && !this.deprisa && falta < 1) {
      this.obra = reloj.segundos;
      this.construir(falta, this.manos(), ayudas);
    }
    else if (falta >= 1) this.construir(this.trabajados(falta), this.censo.gente.filter((p) => p.oficio === 'constructor').length, ayudas);
  }

  private construir(segundos: number, manos: number, ayudas: Ayudas): void {
    this.obras.avanzar(segundos, manos, 1 + (ayudas.mejoras.produccion ?? 0) / 100, ayudas.conoce, (c) => !this.estorba(c));
  }

  /** Cuánto de los próximos `falta` segundos cae en el horario de los constructores. Los da por contados. */
  private trabajados(falta: number): number {
    const { reloj } = this.e, [a, b] = OFICIOS.constructor.horario;
    const desde = reloj.dia + reloj.hora - (reloj.segundos - this.obra) / DIA, hasta = desde + falta / DIA;
    this.obra += falta;
    let dias = 0;
    for (let d = Math.floor(desde); d <= hasta; d++) dias += Math.max(0, Math.min(hasta, d + b) - Math.max(desde, d + a));
    return dias * DIA;
  }

  /** Constructores que están ya en la obra. */
  private manos(): number {
    return this.vecinos.filter((v) => v.p.oficio === 'constructor' && v.plan.trabaja && v.enObra && v.herido <= this.tiempo).length;
  }
  private enHorario(p: Persona): boolean {
    const [a, b] = oficio(p.oficio!).horario;
    return this.e.reloj.hora >= a && this.e.reloj.hora < b;
  }

  private estorba(c: Celda): boolean {
    const x = (c.x + 0.5) * CUBO, y = c.y * CUBO, z = (c.z + 0.5) * CUBO, { jugador } = this.e;
    const toca = (p: Punto, alto: number) => Math.abs(copiaCercana(p.x, x, LADO) - x) < 0.45 && Math.abs(copiaCercana(p.z, z, LADO) - z) < 0.45 && p.y < y + CUBO && p.y + alto > y;
    return toca(jugador, 1.8) || this.vecinos.some((v) => v.puesto && toca(v, PERSONAS.alto));
  }

  // --- La gente

  private moverGente(dt: number, ahora: number): void {
    this.turno++;
    const { gente } = this.censo, { jugador } = this.e;
    if (this.vecinos.length !== gente.length || this.vecinos.some((v, i) => v.p !== gente[i])) {
      this.vecinos = gente.map((p) => this.vecinos.find((v) => v.p === p) ?? this.nuevo(p, ahora));
    }
    const orden = this.vecinos.map((v) => ({ v, d: Math.hypot(copiaCercana(v.x, jugador.x, LADO) - jugador.x, copiaCercana(v.z, jugador.z, LADO) - jugador.z) })).sort((a, b) => a.d - b.d);
    orden.forEach(({ v, d }, i) => {
      v.debe += dt;
      if (this.deprisa) v.piensa = 0; // tras un salto de horas, cada uno a su sitio ya
      else if (i >= PERSONAS.aTodaMarcha && (v.p.id + this.turno) % 4) return;
      this.mover(v, Math.min(v.debe, 0.2), ahora, d);
      v.debe = 0;
    });
  }

  private nuevo(p: Persona, ahora: number): Vecino {
    const v: Vecino = {
      ...crearCuerpo(this.centro.x, this.centro.y, this.centro.z), p, plan: NADA, paso: 0, piensa: 0, puesto: false, rodeo: 0, lado: p.id % 2 ? 1 : -1,
      mejor: Infinity, desde: ahora, vida: PERSONAS.vida100, herido: 0, susto: 0, golpe: 0, tratos: { dia: -1, van: 0 }, llega: false, enObra: false, debe: 0,
      vista: { figura: 'persona', x: 0, y: 0, z: 0, giro: 0, gesto: 'quieto', fase: 0, genes: p.genes, color: COLORES[this.id % COLORES.length] },
    };
    // Aparece ya donde le toca estar a esta hora.
    v.plan = this.planear(v, ahora);
    this.saltar(v, v.plan.pasos.at(-1) ?? this.centro);
    return v;
  }

  private saltar(v: Vecino, s: Sitio): void {
    v.x = envolver(s.x, LADO);
    v.z = envolver(s.z, LADO);
    v.paso = v.plan.pasos.length;
    v.puesto = false;
  }

  private colocar(v: Vecino): boolean {
    const x = cubo(v.x), z = cubo(v.z), en = this.e.estadoEn;
    if (en(x, cubo(v.y), z) === Estado.sinCargar) return (v.puesto = false);
    if (v.puesto) return true;
    const base = this.e.sueloEn(x, z);
    // Bajo techo se busca primero el suelo de dentro.
    const s = pisar(en, x, cubo(this.centro.y), z, 0, 6, ANDARES.alto) ?? pisar(en, x, base, z, 12, 12, ANDARES.alto);
    if (s === null) return false;
    v.y = s * CUBO;
    return (v.puesto = true);
  }

  private alrededor(angulo: number, r: number): Sitio {
    return { x: this.centro.x + Math.cos(angulo) * r, z: this.centro.z + Math.sin(angulo) * r };
  }

  /** Qué le toca hacer a esta hora. */
  private planear(v: Vecino, ahora: number): Plan {
    const { reloj } = this.e, { hora } = reloj, { p } = v, i = this.censo.gente.indexOf(p), n = this.censo.gente.length;
    const turno = (p.id % 7) * 0.004; // que no salgan todos a la vez
    const noche = hora > 0.87 + turno || hora < 0.245 + turno;
    if (noche) {
      const camas = this.obras.camas(), c = camas[i];
      if (c) return { clave: `cama ${i} ${camas.length}`, pasos: [c.puerta, c], mira: null, gesto: 'dormir', dormido: true, trabaja: false };
      const a = i / n * Math.PI * 2;
      return { clave: `raso ${i}`, pasos: [this.alrededor(a, 3.6 + (i % 2) * 0.9)], mira: this.centro, gesto: 'dormir', dormido: true, trabaja: false };
    }
    if (!p.oficio) { // los niños juegan cerca del centro
      const k = Math.floor(ahora / 9 + p.id * 0.37), dado = crearDado(revolver(p.id, k));
      return { clave: `juego ${k}`, pasos: [this.alrededor(dado() * 6.28, 3 + dado() * 7)], mira: this.centro, gesto: 'quieto', dormido: false, trabaja: false };
    }
    const plan = this.enHorario(p) ? this.trabajo(p, ahora) : null;
    if (plan) return plan;
    const a = i / n * Math.PI * 2;
    return { clave: `corro ${i}`, pasos: [this.alrededor(a, 2.4)], mira: this.centro, gesto: (Math.floor(ahora / 7) + i) % 3 ? 'sentado' : 'comer', dormido: false, trabaja: false };
  }

  private trabajo(p: Persona, ahora: number): Plan | null {
    const o = oficio(p.oficio!), compas = this.censo.gente.filter((q) => q.oficio === p.oficio).indexOf(p), lado = compas % 2 ? 1 : -1;
    const plan = (clave: string, pasos: Sitio[], mira: Sitio): Plan => ({ clave: `${p.oficio} ${clave}`, pasos, mira, gesto: o.gesto, dormido: false, trabaja: true });
    if (o.sitio === 'obra') {
      const t = this.obras.tarea;
      if (!t) return null;
      const s = this.obras.sitio(t.obra, t.pieza), r = t.obra.plano.medio + 4;
      const cx = t.obra.x, cz = t.obra.z, dx = copiaCercana(s.x, cx, MUNDO.lado) - cx, dz = copiaCercana(s.z, cz, MUNDO.lado) - cz;
      // Rodea la obra por fuera a saltos de un octavo de vuelta: se queda quieto mientras el cubo que toca le pille cerca.
      const octavo = (Math.round((dx || dz ? Math.atan2(dz, dx) : 0) / (Math.PI / 4)) + (compas % 2)) * (Math.PI / 4);
      return plan(`${cx},${cz} ${((octavo / (Math.PI / 4)) + 8) % 8}`, [{ x: (cx + Math.cos(octavo) * r) * CUBO, z: (cz + Math.sin(octavo) * r) * CUBO }], { x: cx * CUBO, z: cz * CUBO });
    }
    const local = p.oficio === 'vendedor' ? this.obras.centroDe('puesto') : p.oficio === 'artesano' ? this.obras.centroDe('taller') : null;
    if (local) {
      const en = (x: number, z: number): Sitio => { const g = girar({ x, y: 0, z }, local.cuartos); return { x: local.x + (g.x + 0.5) * CUBO, z: local.z + (g.z + 0.5) * CUBO }; };
      if (p.oficio === 'vendedor') return plan('puesto', [en(lado * 10, 0), en(lado * 2, 0)], en(lado * 2, 8));
      return lado < 0 ? plan('tajo', [en(-0.5, 6)], en(-0.5, 0)) : plan('mesa', [en(4, 4)], en(4, 0));
    }
    // Un sitio alrededor del poblado, que cambia con cada ronda.
    const k = o.ronda ? Math.floor(ahora / o.ronda + compas * 0.5) : 0, dado = crearDado(revolver(this.semilla, p.id, k));
    // Siempre por el mismo lado del poblado, para no pasarse el día andando.
    const a = (p.id * 0.618 + dado() * 0.15) * Math.PI * 2, r = o.sitio * (0.8 + dado() * 0.4);
    return plan(`ronda ${k}`, [this.alrededor(a, r)], this.alrededor(a, r + 5));
  }

  private mover(v: Vecino, dt: number, ahora: number, d: number): void {
    if (!this.colocar(v)) return;
    v.golpe = Math.max(0, v.golpe - dt * 3);
    if (v.herido > ahora) { caminar(v, 0, 0, 0, dt, ANDARES, this.e.estadoEn); return; }
    if (v.herido) { v.herido = 0; v.vida = PERSONAS.vida100; }
    if (ahora >= v.piensa) {
      v.piensa = ahora + 0.5 + (v.p.id % 10) * 0.03;
      const nuevo = this.planear(v, ahora);
      if (nuevo.clave !== v.plan.clave) {
        // Si estaba bajo techo, sale primero por donde entró.
        const salida = v.plan.pasos.length > 1 && v.paso >= v.plan.pasos.length ? [v.plan.pasos[0]] : [];
        v.plan = { ...nuevo, pasos: [...salida, ...nuevo.pasos] };
        v.paso = 0;
        v.mejor = Infinity;
        v.desde = ahora;
        if (this.deprisa) { this.saltar(v, nuevo.pasos.at(-1) ?? this.centro); return; }
      } else v.plan.gesto = nuevo.gesto;
    }
    const { jugador, estadoEn } = this.e, adulto = edadDe(this.dias(v.p) * DIA, PERSONAS.adulto), cerca = (a: number, b: number) => copiaCercana(a, b, LADO) - b;
    let dx = 0, dz = 0, ritmo = 0;
    if (v.susto > ahora) {
      dx = -cerca(jugador.x, v.x); dz = -cerca(jugador.z, v.z);
      ritmo = PERSONAS.correr;
    } else if (v.paso < v.plan.pasos.length) {
      const meta = v.plan.pasos[v.paso], falta = Math.hypot(dx = cerca(meta.x, v.x), dz = cerca(meta.z, v.z));
      ritmo = v.p.oficio ? PERSONAS.andar : PERSONAS.correr * 0.6;
      if (falta < 0.35) { v.paso++; v.mejor = Infinity; v.desde = ahora; ritmo = 0; }
      else if (falta < v.mejor - 0.5) { v.mejor = falta; v.desde = ahora; }
      else if (ahora - v.desde > 20) {
        // No encuentra el camino: si nadie lo mira, aparece allí; si no, lo intenta desde otro lado.
        v.desde = ahora;
        v.mejor = Infinity;
        if (d > 30) { this.saltar(v, v.plan.pasos.at(-1)!); return; }
        v.lado = -v.lado;
        v.rodeo = ahora + 4;
      }
    }
    v.llega = ritmo === 0 && v.paso >= v.plan.pasos.length;
    const fin = v.plan.pasos.at(-1);
    v.enObra = !!fin && v.susto <= ahora && Math.hypot(cerca(fin.x, v.x), cerca(fin.z, v.z)) < 4;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    if (v.rodeo > ahora) [dx, dz] = [dx * 0.2 - dz * v.lado, dz * 0.2 + dx * v.lado];
    const m = Math.hypot(dx, dz) || 1;
    const pasa = caminar(v, ritmo ? dx / m : 0, ritmo ? dz / m : 0, ritmo * (0.6 + 0.4 * adulto), dt, ANDARES, estadoEn);
    if (!pasa && ritmo) {
      if (v.rodeo > ahora) v.lado = -v.lado; // por aquí tampoco
      v.rodeo = ahora + 0.7 + (v.p.id % 5) * 0.2;
    }
    if (v.llega && v.plan.mira && v.susto <= ahora) orientar(v, cerca(v.plan.mira.x, v.x), cerca(v.plan.mira.z, v.z), dt);
    v.x = envolver(v.x, LADO);
    v.z = envolver(v.z, LADO);
  }

  private dias(p: Persona): number { return this.e.reloj.segundos / DIA - p.nace; }

  pintar(vistas: Vista[]): void {
    const { jugador } = this.e, ahora = this.tiempo, h = this.ayudas();
    for (const v of this.vecinos) {
      if (!v.puesto) continue;
      const { vista, p } = v, anda = v.susto > ahora ? 'correr' : p.oficio ? 'andar' : 'correr';
      vista.x = copiaCercana(v.x, jugador.x, LADO);
      vista.y = v.y;
      vista.z = copiaCercana(v.z, jugador.z, LADO);
      vista.giro = v.giro;
      vista.golpe = v.golpe;
      vista.edad = edadDe(this.dias(p) * DIA, PERSONAS.adulto);
      vista.genes = p.genes;
      vista.oficio = p.oficio ?? undefined;
      const quieto = v.llega && v.susto <= ahora;
      vista.gesto = v.herido > ahora ? 'dormir' : v.mojado ? 'nadar' : quieto ? v.plan.gesto : anda;
      vista.fase = vista.gesto === 'andar' || vista.gesto === 'correr' ? v.recorrido : ahora + p.id * 0.7;
      const o = p.oficio && v.plan.trabaja ? oficio(p.oficio) : null;
      vista.mano = o && v.herido <= ahora ? (o.manoCon && h.conoce(o.manoCon.si) ? o.manoCon.mano : o.mano) : undefined;
      vistas.push(vista);
    }
  }

  // --- El jugador y los testigos

  private despierto(v: Vecino): boolean {
    return v.puesto && v.herido <= this.tiempo && !(v.plan.dormido && v.llega);
  }

  /** Distancia al que ve ese punto, o Infinity. Mira solo a los tres más cercanos. */
  loVe(p: Punto): number {
    const cerca = this.vecinos.filter((v) => this.despierto(v))
      .map((v) => ({ v, d: Math.hypot(copiaCercana(v.x, p.x, LADO) - p.x, v.y + 1 - p.y, copiaCercana(v.z, p.z, LADO) - p.z) }))
      .filter((c) => c.d <= PERSONAS.testigo).sort((a, b) => a.d - b.d).slice(0, 3);
    return cerca.find(({ v }) => seVen(this.e.estadoEn, copiaCercana(v.x, p.x, LADO), v.y + 1.6, copiaCercana(v.z, p.z, LADO), p.x, p.y, p.z))?.d ?? Infinity;
  }

  apuntar(o: Punto, d: Punto, alcance: number): Ser | null {
    let mejor: Ser | null = null;
    for (const v of this.vecinos) {
      if (!v.puesto) continue;
      const alto = PERSONAS.alto * (0.4 + 0.6 * (v.vista.edad ?? 1)), tumbado = v.vista.gesto === 'dormir';
      const distancia = corte(o.x, o.y, o.z, d.x, d.y, d.z, copiaCercana(v.x, o.x, LADO), v.y, copiaCercana(v.z, o.z, LADO), tumbado ? 1.2 : PERSONAS.ancho, tumbado ? 0.5 : alto);
      if (distancia <= Math.min(alcance, mejor?.distancia ?? Infinity)) mejor = { id: v.p.id, especie: 'persona', nombre: this.presentar(v.p), distancia };
    }
    return mejor;
  }
  presentar(p: Persona): string {
    if (!p.oficio) return `${p.nombre}, ${p.ella ? 'niña' : 'niño'}`;
    return `${p.nombre}, ${p.ella ? oficio(p.oficio).nombreElla : oficio(p.oficio).nombre}`;
  }

  golpear(id: number, dano: number): boolean {
    const v = this.vecinos.find((w) => w.p.id === id);
    if (!v) return false;
    const ahora = this.tiempo;
    if (v.herido > ahora) return true;
    v.golpe = 1;
    v.vida -= dano;
    v.p.trato = Math.max(0, v.p.trato - 1);
    if (v.vida <= 0) v.herido = ahora + PERSONAS.herido;
    this.e.sucesos.emitir('voz', { figura: 'persona', animo: 'herido', en: { x: v.x, y: v.y + 1.5, z: v.z }, edad: v.vista.edad });
    for (const w of this.vecinos) if (w === v || (this.despierto(w) && Math.hypot(copiaCercana(w.x, v.x, LADO) - v.x, copiaCercana(w.z, v.z, LADO) - v.z) < 12)) w.susto = ahora + 6;
    return true;
  }

  private trueque(v: Vecino): Trueque | null {
    const { reloj } = this.e, h = this.ayudas();
    if (!v.p.oficio || !this.despierto(v) || v.susto > this.tiempo) return null;
    if (v.tratos.dia === reloj.dia && v.tratos.van >= PERSONAS.tratos) return null;
    const hay = oficio(v.p.oficio).trueques.filter((t) => !t.si || h.conoce(t.si));
    if (!hay.length) return null;
    // Cada día ofrece una cosa; el compañero, otra.
    const t = hay[(reloj.dia + v.p.id) % hay.length];
    return v.p.oficio === 'vendedor' && this.censo.comida < t.da[1] ? null : t;
  }
  trato(id: number): Trato | null | undefined {
    const v = this.vecinos.find((w) => w.p.id === id);
    if (!v) return undefined;
    const t = this.trueque(v);
    return t && { pide: { id: t.pide[0], cantidad: t.pide[1] }, da: { id: t.da[0], cantidad: t.da[1] } };
  }
  aceptar(id: number): boolean {
    const v = this.vecinos.find((w) => w.p.id === id), t = v && this.trueque(v);
    if (!v || !t) return false;
    const { dia } = this.e.reloj;
    v.tratos = { dia, van: (v.tratos.dia === dia ? v.tratos.van : 0) + 1 };
    if (v.p.oficio === 'vendedor') this.censo.comida -= t.da[1];
    v.p.trato++;
    this.e.sucesos.emitir('recibe', { id: t.da[0], cantidad: t.da[1] });
    if (v.p.trato === PERSONAS.amigo) this.e.sucesos.emitir('aviso', { texto: `${v.p.nombre} ya te considera de los suyos` });
    return true;
  }

  /** Para probar. */
  terminar(todas: boolean): string[] { return this.obras.terminar(todas, (c) => !this.estorba(c)); }
  /** Para probar: llega un forastero. */
  llega(): Persona { return llegar(this.censo, this.ayudas(), crearDado(revolver(this.semilla, this.censo.siguiente))); }

  guardar(): PobladoGuardado { return { censo: this.censo, obras: this.obras.guardar() }; }
}

/** Repasa lo guardado: si algo no cuadra, se empieza de nuevo; si a una persona le falta algo, se completa. */
function leerCenso(c: Censo | undefined): Censo | null {
  if (!c || !Array.isArray(c.gente) || ![c.dia, c.siguiente, c.comida].every(Number.isFinite)) return null;
  const gente = structuredClone(c.gente).filter((p) => p && Number.isFinite(p.id) && Number.isFinite(p.nace) && Number.isFinite(p.vive) && typeof p.nombre === 'string');
  for (const p of gente) {
    p.genes = repasar(p.genes);
    p.trato = p.trato || 0;
    p.cambio ??= -99;
    // Un oficio que ya no existe se vuelve a elegir.
    if (p.oficio && !IDS_OFICIOS.includes(p.oficio)) p.oficio = null;
  }
  return { gente, comida: c.comida, dia: c.dia, siguiente: c.siguiente, forastero: c.forastero || 0, hijos: { ...c.hijos } };
}
