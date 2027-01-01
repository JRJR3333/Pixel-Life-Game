// Lo que hace del paseo un juego: constantes, útiles, seres, lo que cae al suelo, fabricar y avisos.
// Solo existe si Motor da un `Entorno`.
import { CUBO, copiaCercana, MUNDO, type Bloque, type Entorno, type MapaSucesos, type Monton, type Punto, type Receta, type Ser, type Util, type Vista } from '../comun/puerta.ts';
import { apuntarLiquido, type Celda } from './apuntar.ts';
import type { Cuerpo } from './cuerpo.ts';
import { puestoDeEra } from './iconos.ts';
import { Constantes } from './constantes.ts';
import { Cuaderno, type Bolsa, type Cosas } from './cuaderno.ts';
import { Letreros } from './letreros.ts';
import type { Mandos } from './mandos.ts';
import type { Manos, Reglas } from './manos.ts';
import type { Mochila } from './mochila.ts';
import { Suelo } from './suelo.ts';
import { seDa } from './trucos.ts';

const LADO = MUNDO.lado * CUBO;
const ZANCADA = 1.5; // m entre dos pasos que suenan
const ALREDEDOR = [0.16, -0.16, 0.34, -0.34]; // rad a los lados de la mira en los que se busca con quién hablar
const DANO_VISIBLE = 0.6; // s entre dos destellos

export interface Medios {
  entorno: Entorno;
  utiles: readonly Util[];
  bloques: readonly Bloque[];
  icono(id: string): HTMLElement;
  /** Sin daño ni hambre, todo de un golpe y todos los bloques a mano. */
  creativo: boolean;
  cuerpo: Cuerpo;
  mandos: Mandos;
  mochila: Mochila;
  /** Capa de los controles; aquí se añaden los letreros y el panel. */
  raiz: HTMLElement;
  /** Para el juego y enseña el panel. */
  parar(): void;
  seguir(): void;
  /** Lleva al jugador a donde empezó. */
  renacer(): void;
}
/** Lo que haría ahora el botón Usar. */
interface Uso { texto: string; hacer(): void; seguido?: boolean }
export interface Marcado { en: Punto; tipo: 'bulto' | 'poblado' }

export class Vivir {
  readonly constantes = new Constantes();
  readonly cuaderno: Cuaderno;
  readonly reglas: Reglas;
  uso: Uso | null = null;
  /** Ajuste de desarrollador. No se guarda. */
  readonly deUnGolpe = { si: false };
  private readonly letreros: Letreros;
  private readonly suelo: Suelo;
  private readonly m: Medios;
  private readonly utiles: Map<string, Util>;
  readonly cosas: Cosas;
  private readonly dejar: (() => void)[] = [];
  private ser: Ser | null = null;
  /** Persona que está delante, aunque la mira no le dé. */
  private delante: Ser | null = null;
  private buscar = 0;
  private ambiente: number | null = null;
  private tiempo = 0;
  private medir = 0;
  private espera = 0;
  private esperaPegar = 0;
  private esperaDano = 0;
  private esperaLlena = 0;
  private pisado = 0;
  private nadaba = false;
  private gesto: { cual: Vista['gesto']; queda: number } = { cual: 'quieto', queda: 0 };

  constructor(m: Medios) {
    this.m = m;
    const { entorno, mochila } = m, { sucesos } = entorno;
    this.utiles = new Map(m.utiles.map((u) => [u.id, u]));
    this.constantes.intocable = this.deUnGolpe.si = m.creativo;
    this.suelo = new Suelo(entorno.estadoEn);
    this.todo = [...new Set([...m.bloques.filter(seDa), ...m.utiles].map((x) => x.id))];
    this.letreros = new Letreros(m.raiz, !m.creativo);
    this.cosas = {
      nombre: (id) => this.utiles.get(id)?.nombre ?? id[0].toUpperCase() + id.slice(1).replaceAll('_', ' '),
      dibujo: (id) => m.icono(id),
      tiene: (id) => mochila.cuantos(id),
    };
    this.cuaderno = new Cuaderno(m.raiz, this.cosas, m.seguir);
    const hecho = (tipo: MapaSucesos['hecho']['tipo'], bloque: Bloque, c: Celda) => sucesos.emitir('hecho', { tipo, de: bloque.id, en: centro(c) });
    this.reglas = {
      fuerza: (b) => {
        if (this.deUnGolpe.si) return Infinity;
        const golpes = this.enMano?.golpes;
        return Math.max(1, ...(b.etiquetas ?? []).map((e) => golpes?.[e] ?? 1));
      },
      golpeado: (b, c) => { this.hacer('golpear', 0.25); hecho('golpear', b, c); },
      roto: (b, c) => { hecho('quitar', b, c); if (!this.deUnGolpe.si && this.reglas.fuerza(b) > 1) this.desgastar(); },
      puesto: (b, c) => { this.hacer('colocar', 0.25); hecho('poner', b, c); },
      sobra: (id, c) => this.suelo.soltar({ id, cantidad: 1 }, centro(c)),
    };
    const oir = <T extends keyof MapaSucesos>(t: T, f: (s: MapaSucesos[T]) => void) => { this.dejar.push(sucesos.escuchar(t, f)); };
    oir('dano', (s) => this.herir(s.cuanto, s.causa));
    oir('recibe', (s) => this.recibir(s));
    oir('cae', (s) => this.suelo.soltar({ id: s.id, cantidad: s.cantidad }, s.en));
    oir('descubierto', (s) => this.letreros.decir(s.texto, 6, true));
    oir('ayuda', (s) => this.letreros.decir(s.texto, 4));
    oir('aviso', (s) => this.letreros.decir(s.texto, 3));
  }

  /** Lo que se puede coger en creativo. */
  private readonly todo: readonly string[];

  /** Útil que lleva en la mano, si lo que lleva es un útil. */
  private get enMano(): Util | undefined { return this.utiles.get(this.m.mochila.enMano?.id ?? ''); }

  mostrar(controles: boolean, enPanel: boolean): void {
    this.letreros.raiz.hidden = !controles;
    this.cuaderno.panel.hidden = !enPanel;
  }

  /** Antes de mover las manos: a quién se apunta y qué haría Usar. `cubo`: lo apuntado en la imagen anterior. */
  avanzar(dt: number, origen: Punto, direccion: Punto, manos: Manos, conTeclas: boolean): void {
    const { entorno, cuerpo, mandos, mochila } = this.m, { pos } = cuerpo;
    this.tiempo += dt;
    for (const k of ['espera', 'esperaPegar', 'esperaDano', 'esperaLlena'] as const) this[k] = Math.max(0, this[k] - dt);
    this.gesto.queda -= dt;

    this.medir -= dt;
    if (this.medir <= 0) {
      this.medir = 0.5;
      this.ambiente = entorno.materia?.clima.temperaturaEn(pos) ?? null;
      // Manda la era del poblado más avanzado.
      const { vida, historia } = entorno;
      if (vida && historia) this.letreros.ponerEra(Math.max(-1, ...vida.poblados.map((p) => puestoDeEra(historia.avance(p.id).era))));
    }
    const abrigo = Math.max(0, ...mochila.huecos.map((h) => (h && this.utiles.get(h.id)?.abriga) || 0));
    const vidaAntes = this.constantes.vida;
    this.constantes.avanzar(dt, this.ambiente ?? 20, abrigo);
    this.tocarLoQueQuema(dt);
    if (this.constantes.vida < vidaAntes) this.destello();

    this.andar();
    this.suelo.avanzar(dt, pos, (cosa) => {
      const n = mochila.meter(cosa.id, cosa.cantidad);
      if (n) entorno.sucesos.emitir('efecto', { cual: 'recoger', en: { ...pos } });
      if (n < cosa.cantidad) this.llena();
      return n;
    });

    const ser = entorno.vida?.apuntar(origen, direccion, manos.ficha.alcance) ?? null;
    this.ser = ser && (!manos.apuntado || ser.distancia < manos.apuntado.lejos) ? ser : null;
    manos.ocupadas = !!this.ser;
    this.pegar(manos);
    this.buscar -= dt;
    if (this.buscar <= 0) {
      this.buscar = 0.2;
      this.delante = this.quienHay(origen, direccion, manos.ficha.alcance);
    }
    this.uso = this.queHaria(origen, direccion, manos);
    if (this.uso && (mandos.usar.toque || (mandos.usar.sigue && this.uso.seguido)) && !this.espera) {
      this.espera = manos.ficha.usar;
      this.uso.hacer();
    }
    mandos.usar.toque = false;

    const senala = [this.ser?.nombre, conTeclas && this.uso ? `F: ${this.uso.texto}` : ''].filter(Boolean).join(' · ');
    this.letreros.pintar(this.constantes, this.ambiente, senala);
    if (this.constantes.muerto) this.morir();
  }

  private pegar(manos: Manos): void {
    const { entorno, mandos } = this.m, { romper } = mandos, ser = this.ser;
    if (!ser || !(romper.sigue || romper.toque) || this.esperaPegar) return;
    romper.toque = false;
    this.esperaPegar = 1 / manos.ficha.pegar;
    this.hacer('golpear', 0.4);
    entorno.vida?.golpear(ser.id, this.enMano?.dano ?? manos.ficha.dano);
    entorno.sucesos.emitir('hecho', { tipo: 'golpear', de: ser.especie, en: { ...this.m.cuerpo.pos } });
    if (this.enMano?.dano) this.desgastar();
  }

  private quienHay(origen: Punto, d: Punto, alcance: number): Ser | null {
    for (const a of ALREDEDOR) {
      const c = Math.cos(a), s = Math.sin(a);
      const ser = this.m.entorno.vida?.apuntar(origen, { x: d.x * c - d.z * s, y: d.y, z: d.x * s + d.z * c }, alcance);
      if (ser?.especie === 'persona') return ser;
    }
    return null;
  }

  private queHaria(origen: Punto, direccion: Punto, manos: Manos): Uso | null {
    const { entorno, bloques, mochila, cuerpo } = this.m, { sucesos } = entorno, c = this.constantes, ser = this.ser;
    if (ser?.especie === 'persona') return { texto: 'Interactuar', hacer: () => this.tratar(ser) };
    const come = this.enMano?.come, id = this.enMano?.id;
    if (come && id && (['hambre', 'sed', 'vida'] as const).some((k) => (come[k] ?? 0) > 0 && c[k] < 99)) {
      return { texto: 'Comer', seguido: true, hacer: () => {
        c.tomar(come);
        mochila.gastar();
        this.hacer('comer', 0.5);
        sucesos.emitir('hecho', { tipo: 'comer', de: id, en: { ...cuerpo.pos } });
        sucesos.emitir('efecto', { cual: 'comer' });
      } };
    }
    const cubo = manos.apuntado?.cubo;
    if (id === 'antorcha' && cubo && entorno.materia) {
      const de = bloques[entorno.cubos.bloqueEn(cubo.x, cubo.y, cubo.z)]?.id ?? '';
      return { texto: 'Encender', hacer: () => {
        if (!entorno.materia?.encender(cubo.x, cubo.y, cubo.z)) { this.letreros.decir('Ahí no prende', 2); return; }
        this.hacer('golpear', 0.3);
        sucesos.emitir('hecho', { tipo: 'encender', de, en: centro(cubo) });
        this.desgastar();
      } };
    }
    const agua = c.sed < 99 ? apuntarLiquido(entorno.estadoEn, origen, direccion, manos.ficha.alcance) : null;
    const da = agua && bloques[entorno.cubos.bloqueEn(agua.x, agua.y, agua.z)]?.sed;
    if (da) {
      return { texto: 'Beber', seguido: true, hacer: () => {
        c.tomar({ sed: da * (mochila.cuantos('cuenco') ? manos.ficha.cuenco : 1) });
        sucesos.emitir('efecto', { cual: 'beber' });
      } };
    }
    const persona = this.delante;
    return persona && { texto: 'Interactuar', hacer: () => this.tratar(persona) };
  }

  private tratar(ser: Ser): void {
    const { entorno, mochila, seguir } = this.m, t = entorno.vida?.trato(ser.id);
    if (!t) { this.letreros.decir(`${ser.nombre}: ahora no tiene nada que cambiar`, 3); return; }
    this.cuaderno.trato(ser.nombre, t, () => {
      // Puede haber cambiado de idea mientras se miraba el panel: se devuelve lo que se haya quitado.
      if (mochila.sacar(t.pide.id, t.pide.cantidad) && !entorno.vida?.aceptar(ser.id)) {
        this.recibir(t.pide);
        this.letreros.decir('Ya no quiere cambiar', 3);
      }
      seguir();
    });
    this.m.parar();
  }

  abrirBolsa(): void {
    const { entorno, cuerpo, mochila, bloques } = this.m, { pos } = cuerpo;
    const cerca = new Map<string, boolean>();
    const hay = (id: string) => {
      if (!cerca.has(id)) cerca.set(id, hayCerca(entorno, bloques.findIndex((b) => b.id === id), pos));
      return cerca.get(id)!;
    };
    let poblado: Bolsa['poblado'] = null;
    for (const p of entorno.vida?.poblados ?? []) {
      const metros = lejos(p.centro, pos);
      if (entorno.historia && metros < (poblado?.metros ?? Infinity)) poblado = { p, a: entorno.historia.avance(p.id), metros };
    }
    const pintar = () => this.cuaderno.bolsa({
      recetas: entorno.historia?.recetas ?? [], cerca: hay, poblado, hacer, huecos: mochila.huecos, todo: this.m.creativo ? this.todo : null,
      coger: (id) => { mochila.ponerEnMano(id); pintar(); }, elegido: mochila.elegido,
      llevar: (i) => { if (i < mochila.ficha.rapidos) mochila.elegir(i); else mochila.traer(i); pintar(); },
    });
    const hacer = (r: Receta) => {
      if (r.pide.some((x) => mochila.cuantos(x.id) < x.cantidad)) return;
      for (const x of r.pide) mochila.sacar(x.id, x.cantidad);
      this.recibir(r.da);
      entorno.sucesos.emitir('hecho', { tipo: 'fabricar', de: r.da.id, en: { ...pos } });
      pintar();
    };
    pintar();
    this.m.parar();
  }

  private recibir({ id, cantidad }: Monton): void {
    const { mochila, cuerpo } = this.m, n = mochila.meter(id, cantidad);
    if (n < cantidad) { this.suelo.soltar({ id, cantidad: cantidad - n }, cuerpo.pos); this.llena(); }
  }

  private llena(): void {
    if (this.esperaLlena) return;
    this.esperaLlena = 8;
    this.letreros.decir('Mochila llena', 2);
  }

  private desgastar(): void {
    const u = this.enMano;
    if (u?.usos && this.m.mochila.desgastar(u.usos)) this.letreros.decir(`Se ha gastado: ${u.nombre}`, 2.5);
  }

  private herir(cuanto: number, causa: string): void {
    if (!(cuanto > 0) || this.constantes.intocable) return;
    this.constantes.herir(cuanto, causa);
    this.destello();
  }

  private destello(): void {
    if (this.esperaDano) return;
    this.esperaDano = DANO_VISIBLE;
    this.letreros.herido();
    this.m.entorno.sucesos.emitir('efecto', { cual: 'dano' });
  }

  private tocarLoQueQuema(dt: number): void {
    const { entorno, bloques, cuerpo } = this.m, { pos } = cuerpo;
    let quema = 0;
    for (const y of [-0.05, 0.1, cuerpo.alto / 2]) {
      const n = entorno.cubos.bloqueEn(Math.floor(pos.x / CUBO), Math.floor((pos.y + y) / CUBO), Math.floor(pos.z / CUBO));
      quema = Math.max(quema, bloques[n]?.quema ?? 0);
    }
    this.constantes.herir(quema * dt, 'el fuego');
  }

  /** Pasos, chapuzones y caídas. */
  private andar(): void {
    const { entorno, cuerpo, bloques } = this.m, { pos } = cuerpo, { sucesos } = entorno;
    if (cuerpo.nadando !== this.nadaba) {
      this.nadaba = cuerpo.nadando;
      if (cuerpo.nadando && cuerpo.vel.y < -2) sucesos.emitir('efecto', { cual: 'chapuzon', en: { ...pos } });
    }
    if (cuerpo.recorrido - this.pisado < ZANCADA) return;
    this.pisado = cuerpo.recorrido;
    const debajo = bloques[entorno.cubos.bloqueEn(Math.floor(pos.x / CUBO), Math.floor(pos.y / CUBO - 0.5), Math.floor(pos.z / CUBO))];
    if (cuerpo.enSuelo && debajo?.aspecto) sucesos.emitir('paso', { bloque: debajo.id, en: { ...pos }, fuerza: cuerpo.agachado ? 0.3 : cuerpo.corriendo ? 1 : 0.6 });
  }

  decir(texto: string, segundos: number): void { this.letreros.decir(texto, segundos); }

  /** Tras cada paso de física: el golpe de una caída. */
  caer(): void {
    const { cuerpo, entorno } = this.m;
    const cuesta = this.constantes.caida(cuerpo.golpe, cuerpo.ficha.gravedad);
    if (!cuesta) return;
    entorno.sucesos.emitir('efecto', { cual: 'caida' });
    this.herir(cuesta, 'la caída');
  }

  private morir(): void {
    const { entorno, cuerpo, mochila } = this.m, { causa } = this.constantes;
    entorno.sucesos.emitir('efecto', { cual: 'morir' });
    const lleva = mochila.vaciar();
    this.suelo.dejarBulto(lleva.map(({ id, cantidad }) => ({ id, cantidad })), cuerpo.pos);
    this.constantes.revivir();
    this.m.renacer();
    this.cuaderno.muerte(causa, lleva.length > 0, this.suelo.ficha.dura);
    this.m.parar();
  }

  private hacer(cual: Vista['gesto'], queda: number): void { this.gesto = { cual, queda }; }

  /** persona: dónde dibujar al jugador; null en primera persona. */
  vistas(cerca: Punto, persona: { y: number; giro: number; mirada: number; alto: number } | null): Vista[] {
    const v = this.suelo.vistas(cerca);
    if (!persona) return v;
    const { cuerpo, mochila } = this.m, rapidez = Math.hypot(cuerpo.vel.x, cuerpo.vel.z);
    const gesto = this.gesto.queda > 0 ? this.gesto.cual : cuerpo.nadando ? 'nadar' : rapidez < 0.3 ? 'quieto' : cuerpo.corriendo ? 'correr' : 'andar';
    const metros = gesto === 'andar' || gesto === 'correr';
    v.push({
      figura: 'persona', x: cerca.x, z: cerca.z, ...persona, gesto, fase: metros ? cuerpo.recorrido : this.tiempo,
      mano: mochila.enMano?.id, golpe: this.esperaDano / DANO_VISIBLE,
    });
    return v;
  }

  marcas(): Marcado[] {
    return [
      ...(this.m.entorno.vida?.poblados ?? []).map((p) => ({ en: p.centro, tipo: 'poblado' as const })),
      ...this.suelo.bultos.map((b) => ({ en: b.en, tipo: 'bulto' as const })),
    ];
  }

  guardar(): Record<string, unknown> { return { constantes: this.constantes.datos(), suelo: this.suelo.datos() }; }

  deGuardado(g: Record<string, unknown>, existe: (id: string) => boolean): void {
    this.constantes.deDatos(g.constantes);
    this.suelo.deDatos(g.suelo, existe);
  }

  destruir(): void {
    for (const f of this.dejar) f();
    this.letreros.destruir(); this.cuaderno.destruir();
  }
}

const centro = (c: Celda): Punto => ({ x: (c.x + 0.5) * CUBO, y: c.y * CUBO, z: (c.z + 0.5) * CUBO });
const lejos = (a: Punto, b: Punto): number => Math.hypot(copiaCercana(a.x, b.x, LADO) - b.x, copiaCercana(a.z, b.z, LADO) - b.z);

/** ¿Hay un bloque de esos a 3 m o menos? Solo se mira al abrir el panel. */
function hayCerca(entorno: Entorno, numero: number, p: Punto, metros = 3): boolean {
  if (numero < 1) return false;
  const r = Math.round(metros / CUBO), x = Math.floor(p.x / CUBO), y = Math.floor(p.y / CUBO), z = Math.floor(p.z / CUBO);
  for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) for (let i = -r; i <= r; i++) {
    if (entorno.cubos.bloqueEn(x + i, y + j, z + k) === numero) return true;
  }
  return false;
}
