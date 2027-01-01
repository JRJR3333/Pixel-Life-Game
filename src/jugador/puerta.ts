// Puerta del área 3: es lo único que las demás áreas usan de esta carpeta.
import { Group, type Object3D, type PerspectiveCamera } from 'three';
import { CUBO, type Cubos, type Datos, type DeMundo, type Entorno, type EstadoEn, type Punto, type Truco, type Util, type Vista } from '../comun/puerta.ts';
import { cargarAjustes, guardarAjustes } from './ajustes.ts';
import { Barra } from './barra.ts';
import { Camara } from './camara.ts';
import { coloresDeBloques } from './colores.ts';
import { Cuerpo, PASO } from './cuerpo.ts';
import { TECLAS } from './fichas.ts';
import { Figura } from './figura.ts';
import { Interfaz } from './interfaz.ts';
import { BLOQUES } from '../mundo/puerta.ts';
import { Manos, toca } from './manos.ts';
import { Marca } from './marca.ts';
import { Mochila } from './mochila.ts';
import { Mandos } from './mandos.ts';
import type { PedirRelieve } from './mapa.ts';
import { Minimapa } from './minimapa.ts';
import { Recuerdo } from './recuerdo.ts';
import { Tactil } from './tactil.ts';
import { Teclado } from './teclado.ts';
import { PanelPruebas } from './pruebas.ts';
import { enSuelo, trucosDeJugador } from './trucos.ts';
import { Vivir } from './vivir.ts';

export { crearInicio } from './inicio.ts';

/** mundo, modo y salir: cuando se viene de la pantalla de inicio. */
export interface OpcionesJugador extends Partial<DeMundo> {
  estadoEn: EstadoEn;
  /** Donde se pinta el juego; recibe el ratón. */
  lienzo: HTMLElement;
  /** Capa encima del lienzo, del mismo tamaño, para botones y menús. */
  interfaz: HTMLElement;
  /** Pies del jugador al empezar, en metros. */
  nacimiento: Punto;
  /** Lado del mundo en metros si da la vuelta; null si no. */
  lado: number | null;
  /** El terreno visto desde arriba, con árboles, calculado en un hilo aparte. Sin esto no hay mapa. */
  relieve?: PedirRelieve;
  /** Para romper y poner. Sin esto el mundo solo se mira. */
  cubos?: Cubos;
  /** Con esto hay vida, hambre, útiles, seres y avisos; hace falta también `cubos`. Sin esto solo se pasea y se construye. */
  entorno?: Entorno;
  /** Lo que devolvió `guardar` la última vez; null en una partida nueva. Solo con `entorno`. */
  guardado?: unknown;
  /** Lo que se lleva y no es un bloque: `UTILES`, de Historia. */
  utiles?: readonly Util[];
  /** Dibujo de un bloque o de un útil, de Arte. Sin esto, la mochila enseña colores. */
  icono?: (id: string) => HTMLElement;
}

export interface Jugador {
  readonly camara: PerspectiveCamera;
  /** Todo lo que el jugador añade a la escena. */
  readonly figura: Object3D;
  /** Pies, en metros. Se actualiza en cada avanzar; no modificar. */
  readonly posicion: Readonly<Punto>;
  readonly jugando: boolean;
  /** Llamar una vez por imagen, con los segundos desde la anterior. */
  avanzar(segundos: number): void;
  /** El jugador, en tercera persona, y lo que hay en el suelo. Vacío sin `entorno`. */
  readonly vistas: readonly Vista[];
  /** Dónde está, cómo está, qué lleva y qué ha dejado por ahí. Vale para `guardado`. */
  guardar(): unknown;
  datos(): Datos;
  destruir(): void;
}

const MAX_PASOS = 6; // tras un tirón se pierde tiempo, no se acumula trabajo
const MUNDO_PRIMERO = 'pixel-life/1'; // el único que puede tener cosas de antes de haber varios
const FONDO = -20; // m: por debajo se ha caído del mundo

export function crearJugador(op: OpcionesJugador): Jugador {
  const cuerpo = new Cuerpo(op.estadoEn, op.nacimiento);
  cuerpo.sabeNadar = !!op.entorno;
  const camara = new Camara(op.estadoEn);
  const figura = new Figura();
  const mandos = new Mandos();
  const enEscena = new Group();
  enEscena.add(figura.grupo);
  let tactil = matchMedia('(pointer: coarse)').matches;
  let jugando = false, vertical = false, aceptaVertical = false;
  let panel: 'mapa' | 'cuaderno' | 'pruebas' | 'ajustes' | null = null; // el que tapa el juego, además de la pausa
  let recolocar = false; // ha aparecido en un sitio que puede no haber cargado
  const ajustes = cargarAjustes();

  const antes = { ...cuerpo.pos }; // posición del paso anterior, para dibujar entre dos pasos
  const posicion = { ...cuerpo.pos };
  let sobra = 0; // tiempo que aún no llega a un paso
  let desfase = 0; // m que la vista va por detrás al subir un escalón
  let alto = cuerpo.alto;
  let vistas: readonly Vista[] = [];

  const pintar = () => {
    // Al fabricar, los controles se siguen viendo alrededor del panel, que es quien recibe los toques.
    const controles = jugando || (panel === 'cuaderno' && !vertical);
    interfaz.mostrar(jugando, controles, tactil, vertical, panel);
    if (mapa) mapa.panel.hidden = panel !== 'mapa' || vertical;
    interfaz.raiz.classList.toggle('ju-con-dedos', tactil);
    pantalla.raiz.hidden = !controles || !tactil;
    if (trabajo) trabajo.barra.raiz.hidden = !controles;
    if (pruebas) pruebas.panel.hidden = panel !== 'pruebas' || vertical;
    vivir?.mostrar(controles, panel === 'cuaderno' && !vertical);
  };
  const ponerJugando = (si: boolean) => {
    jugando = si && !vertical;
    if (jugando) panel = null; else guardar();
    teclado.activo = pantalla.activo = jugando;
    mandos.soltarTodo();
    teclado.liberar();
    pantalla.liberar();
    pintar();
  };
  const pausa = () => { if (jugando) ponerJugando(false); };
  const seguir = () => {
    ponerJugando(true);
    if (jugando && !tactil) teclado.capturar();
  };
  const abrirMapa = () => {
    if (!mapa || !jugando) return;
    panel = 'mapa';
    ponerJugando(false);
    mapa.abrir();
  };
  const abrirAjustes = () => {
    panel = 'ajustes';
    if (jugando) ponerJugando(false); else pintar();
  };
  /** En creativo, dos toques en Saltar. */
  const volar = () => {
    if (!creativo || !jugando) return;
    cuerpo.vuela = !cuerpo.vuela;
    if (!cuerpo.vuela) recolocar = true;
  };
  const abrirBolsa = () => { if (vivir && jugando) vivir.abrirBolsa(); };
  const ir = (p: Punto, giro?: number) => {
    colocar(p);
    if (giro !== undefined) { mandos.giro = giro; mandos.mirada = 0; }
    trabajo?.manos.cortar();
    seguir();
  };
  const abrirPruebas = () => {
    if (!pruebas || !vivir || !op.entorno) return;
    panel = 'pruebas';
    const entorno = op.entorno;
    const mios = trucosDeJugador({
      entorno, cuerpo, constantes: vivir.constantes, mochila, bloques: BLOQUES, utiles: op.utiles ?? [], nacimiento: op.nacimiento,
      nombre: vivir.cosas.nombre, icono: vivir.cosas.dibujo, romperDeUnGolpe: vivir.deUnGolpe, ir,
      recolocar: () => { recolocar = true; },
      elegirEnMapa: () => {
        if (!mapa) return;
        panel = 'mapa';
        mapa.abrir((x, z) => ir({ x, y: enSuelo(entorno, x, z), z }));
        pintar();
      },
    });
    // Dar objetos es una lista larga: va al final.
    const dar = (t: Truco) => t.grupo === 'Dar objetos';
    pruebas.abrir([...mios.filter((t) => !dar(t)), ...entorno.trucos?.() ?? [], ...mios.filter(dar)]);
    pintar();
  };
  const vista = () => {
    camara.tercera = ajustes.tercera = !camara.tercera;
    guardarAjustes(ajustes);
    interfaz.alDia();
  };
  const usado = (esTactil: boolean) => {
    if (esTactil === tactil) return;
    tactil = esTactil;
    medir();
  };
  const avisos = { vista, mapa: abrirMapa, bolsa: abrirBolsa, pausa, usado, volar, hueco: (n: number, sumar: boolean) => mochila.elegir(sumar ? mochila.elegido + n : n) };

  // Con varios mundos, todo va en lo que devuelve `guardar`; lo que recuerda el navegador solo se lee en el primero.
  const suelto = op.mundo === undefined, antiguo = suelto || op.mundo === MUNDO_PRIMERO, creativo = op.modo === 'creativo';
  const mochila = new Mochila(), recuerdo = new Recuerdo('mochila', op.nacimiento);
  mochila.sinFin = creativo;
  const existe = (id: string) => BLOQUES.some((b) => b.id === id) || !!op.utiles?.some((u) => u.id === id);
  const guardado = (op.entorno && op.guardado ? op.guardado : {}) as { pos?: Punto; giro?: number; mirada?: number; mochila?: string; mapa?: string } & Record<string, unknown>;
  mochila.deTexto(typeof guardado.mochila === 'string' ? guardado.mochila : antiguo ? recuerdo.leer() : '', existe);
  const teclado = new Teclado(op.lienzo, mandos, avisos);
  const marco = document.createElement('div');
  marco.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  op.interfaz.append(marco);
  const interfaz = new Interfaz(marco, ajustes, {
    bolsa: op.entorno && op.cubos ? abrirBolsa : undefined,
    mapa: op.relieve ? abrirMapa : undefined,
    pruebas: op.entorno?.trucos && op.cubos ? abrirPruebas : undefined,
    seguir,
    pausa,
    salir: op.salir && (() => { ponerJugando(false); void op.salir!(); }),
    ajustes: abrirAjustes,
    vista,
    enVertical: () => { aceptaVertical = true; medir(); },
    cambio: () => { mandos.sensibilidad = ajustes.sensibilidad; guardarAjustes(ajustes); },
  });
  const pantalla = new Tactil(interfaz.raiz, mandos, avisos, !!op.cubos);
  interfaz.raiz.prepend(pantalla.raiz); // debajo de los botones de arriba y de los menús

  const mapa = op.relieve ? new Minimapa(interfaz.raiz, op.relieve, new Recuerdo('mapa', op.nacimiento), typeof guardado.mapa === 'string' ? guardado.mapa : antiguo ? null : '', suelto, ajustes, {
    cerrar: seguir, cambio: () => guardarAjustes(ajustes),
  }) : null;

  const cuadro = (id: string): HTMLElement => {
    if (op.icono) { const i = op.icono(id); i.classList.add('ju-dibujo'); return i; }
    const n = BLOQUES.findIndex((b) => b.id === id), s = document.createElement('span');
    s.className = 'ju-dibujo';
    s.style.background = `#${(n < 0 ? 0x8a949c : coloresDeBloques().bloques[n]).toString(16).padStart(6, '0')}`;
    return s;
  };
  const vivir = op.entorno && op.cubos ? new Vivir({
    entorno: op.entorno, utiles: op.utiles ?? [], bloques: BLOQUES, icono: cuadro, creativo, cuerpo, mandos, mochila, raiz: interfaz.raiz, seguir,
    parar: () => { panel = 'cuaderno'; ponerJugando(false); },
    renacer: () => { colocar(op.nacimiento); trabajo?.manos.cortar(); },
  }) : null;
  vivir?.deGuardado(guardado, existe);
  const pruebas = vivir && op.entorno?.trucos ? new PanelPruebas(interfaz.raiz, seguir) : null;
  const dejarDeLlevar = pruebas && op.entorno?.sucesos.escuchar('llevar', ({ en }) => ir({ ...en }));

  const trabajo = op.cubos ? crearTrabajo(op.cubos) : null;
  function crearTrabajo(cubos: Cubos) {
    const estorba = (c: Punto) => toca(c, cuerpo.pos, cuerpo.ficha.ancho, cuerpo.alto) || !!op.entorno?.vida?.ocupa(c);
    const manos = new Manos(cubos, op.estadoEn, BLOQUES, mochila, estorba, vivir?.reglas);
    const marca = new Marca(), colores = coloresDeBloques().bloques;
    const color = (id: string) => colores[BLOQUES.findIndex((b) => b.id === id)] ?? 0x8a949c;
    const esBloque = (id: string) => BLOQUES.some((b) => b.id === id);
    const barra = new Barra(interfaz.raiz, mochila, color, op.icono, vivir ? abrirBolsa : undefined);
    pantalla.raiz.after(barra.raiz); // encima del joystick y debajo de los menús
    enEscena.add(marca.grupo);
    let mano = -1; // versión de la mochila que enseñan los botones
    return {
      manos, barra,
      avanzar(dt: number) {
        const { origen, direccion } = camara.linea();
        vivir?.avanzar(dt, origen, direccion, manos, !tactil);
        pantalla.ponerUso(vivir?.uso?.texto ?? '');
        if (!jugando) return; // ha muerto o ha abierto un panel
        manos.avanzar(dt, origen, direccion, mandos.romper, mandos.poner);
        const a = manos.apuntado, lleva = mochila.enMano;
        const hueco = a && lleva && esBloque(lleva.id) && manos.libre(a.hueco) ? a.hueco : null;
        marca.colocar(a && !manos.ocupadas ? a.cubo : null, manos.roto, hueco, lleva ? color(lleva.id) : 0);
        if (manos.llena) { manos.llena = false; barra.avisar('Mochila llena'); }
        barra.pintar();
        if (mano !== mochila.version) {
          mano = mochila.version;
          pantalla.ponerMano(lleva && op.icono && op.utiles?.some((u) => u.id === lleva.id) ? op.icono(lleva.id) : null, !!lleva && esBloque(lleva.id));
        }
      },
      destruir() { marca.destruir(); barra.destruir(); },
    };
  }

  function medir(): void {
    const w = op.lienzo.clientWidth || innerWidth, h = op.lienzo.clientHeight || innerHeight;
    camara.redimensionar(w, h);
    vertical = tactil && h > w && !aceptaVertical;
    if (vertical && jugando) ponerJugando(false); else pintar();
  }
  const observador = new ResizeObserver(medir);
  observador.observe(op.lienzo);
  const fin = new AbortController();
  addEventListener('blur', pausa, { signal: fin.signal });
  // Con el mapa abierto el teclado del juego está parado. La pulsación que lo abre ya viene atendida.
  addEventListener('keydown', (ev) => {
    if (!panel || ev.defaultPrevented || ev.repeat) return;
    if (ev.code === 'Escape' || TECLAS[panel === 'mapa' ? 'mapa' : 'bolsa'].includes(ev.code)) { ev.preventDefault(); seguir(); }
  }, { signal: fin.signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pausa(); }, { signal: fin.signal });
  // Un ordenador con pantalla táctil empieza con ratón; el primer toque cambia los controles.
  interfaz.raiz.addEventListener('pointerdown', (ev) => usado(ev.pointerType !== 'mouse'), { signal: fin.signal, capture: true });
  op.lienzo.addEventListener('pointerdown', (ev) => usado(ev.pointerType !== 'mouse'), { signal: fin.signal, capture: true });

  mandos.sensibilidad = ajustes.sensibilidad;
  camara.tercera = ajustes.tercera;
  if (guardado.pos && [guardado.pos.x, guardado.pos.y, guardado.pos.z].every(Number.isFinite)) colocar(guardado.pos);
  if (Number.isFinite(guardado.giro)) mandos.giro = guardado.giro!;
  if (Number.isFinite(guardado.mirada)) mandos.mirada = guardado.mirada!;
  medir();
  if (op.salir) seguir(); // se acaba de elegir este mundo: no hay nada más que preguntar

  function colocar(p: Punto): void {
    cuerpo.colocar(p);
    Object.assign(antes, cuerpo.pos);
    Object.assign(posicion, cuerpo.pos);
    sobra = desfase = 0;
    recolocar = true;
  }

  // iOS puede cerrar la página sin avisar: además de al parar, se guarda cada poco.
  const guardar = () => { if (!suelto) return; mapa?.guardar(); if (trabajo) recuerdo.guardar(mochila.aTexto()); };
  const cadaPoco = setInterval(() => { if (jugando) guardar(); }, 2000);
  addEventListener('pagehide', guardar, { signal: fin.signal });

  const tocaAlguien = (p: Punto) => [0.1, 1].some((y) =>
    !!op.entorno?.vida?.ocupa({ x: Math.floor(p.x / CUBO), y: Math.floor((p.y + y) / CUBO), z: Math.floor(p.z / CUBO) }));
  const paso = () => {
    if (recolocar) {
      if (cuerpo.vuela) recolocar = false;
      else if (!cuerpo.desatascar(op.entorno?.sueloEn, (p) => tocaAlguien(p))) { vivir?.decir('Cargando el sitio…', 1.5); return; }
      Object.assign(antes, cuerpo.pos);
      recolocar = false;
    }
    antes.x = cuerpo.pos.x; antes.y = cuerpo.pos.y; antes.z = cuerpo.pos.z;
    cuerpo.avanzar(mandos.quiere, mandos.giro);
    vivir?.caer();
    desfase = Math.max(-0.5, Math.min(0.5, desfase - cuerpo.escalonado));
    antes.y += cuerpo.escalonado;
    if (op.lado !== null) {
      for (const eje of ['x', 'z'] as const) {
        const v = cuerpo.pos[eje], salto = v < 0 ? op.lado : v >= op.lado ? -op.lado : 0;
        cuerpo.pos[eje] += salto;
        antes[eje] += salto;
        if (salto) trabajo?.manos.cortar();
      }
    }
    if (cuerpo.pos.y < FONDO) { colocar(op.nacimiento); }
  };

  return {
    camara: camara.vista,
    figura: enEscena,
    posicion,
    get jugando() { return jugando; },
    get vistas() { return vistas; },
    guardar: () => ({ pos: { ...cuerpo.pos }, giro: mandos.giro, mirada: mandos.mirada, mochila: mochila.aTexto(), mapa: mapa?.aTexto(), ...vivir?.guardar() }),
    avanzar(segundos) {
      const dt = Math.min(Math.max(segundos, 0), 0.25);
      if (jugando) {
        sobra = Math.min(sobra + dt, MAX_PASOS * PASO);
        while (sobra >= PASO) { paso(); sobra -= PASO; }
        desfase *= Math.exp(-camara.ficha.suavidad * dt);
      }
      const k = sobra / PASO;
      posicion.x = antes.x + (cuerpo.pos.x - antes.x) * k;
      posicion.y = antes.y + (cuerpo.pos.y - antes.y) * k;
      posicion.z = antes.z + (cuerpo.pos.z - antes.z) * k;
      alto += (cuerpo.alto - alto) * (1 - Math.exp(-16 * dt));
      const ojos = alto - camara.ficha.ojos;
      // Al bajar, la vista va por encima del cuerpo: en una cueva baja se metería en el techo.
      if (desfase > 0) desfase = camara.huecoArriba(posicion.x, posicion.y + ojos, posicion.z, desfase);
      const y = posicion.y + desfase;
      camara.colocar(posicion.x, y + ojos, posicion.z, mandos.giro, mandos.mirada, dt);
      if (jugando) trabajo?.avanzar(dt);
      if (vivir) {
        vistas = vivir.vistas(posicion, camara.figuraVisible ? { y, giro: mandos.giro, mirada: mandos.mirada, alto } : null);
        mapa?.senalar(vivir.marcas());
      }
      mapa?.actualizar(posicion, mandos.giro, performance.now());
      // Con `entorno`, al jugador lo dibuja Motor con las figuras de Arte.
      figura.grupo.visible = camara.figuraVisible && !vivir;
      if (figura.grupo.visible) {
        figura.colocar(posicion.x, y, posicion.z, mandos.giro, mandos.mirada, alto,
          cuerpo.recorrido, Math.hypot(cuerpo.vel.x, cuerpo.vel.z), cuerpo.enSuelo, dt);
      }
    },
    datos: () => ({
      Cubo: [posicion.x, posicion.y, posicion.z].map((v) => Math.floor(v / CUBO + 1e-3)).join(', '),
      Velocidad: `${Math.hypot(cuerpo.vel.x, cuerpo.vel.z).toFixed(1)} m/s`,
      Cuerpo: `${cuerpo.enSuelo ? 'en el suelo' : 'en el aire'}${cuerpo.agachado ? ', agachado' : cuerpo.corriendo ? ', corriendo' : ''}`,
    }),
    destruir() {
      jugando = false;
      guardar(); clearInterval(cadaPoco);
      fin.abort(); observador.disconnect();
      teclado.destruir(); pantalla.destruir(); mapa?.destruir(); trabajo?.destruir(); vivir?.destruir(); pruebas?.destruir(); dejarDeLlevar?.(); interfaz.destruir(); figura.destruir(); marco.remove();
    },
  };
}
