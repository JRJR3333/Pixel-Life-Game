// Arranque y bucle. Une las áreas: es el único sitio que las conoce a todas.
import { PCFShadowMap, Vector3, WebGLRenderer, type Material, type Object3D } from 'three';
import * as arte from '../arte/puerta.ts';
import { crearSucesos, CUBO, Estado, MUNDO, type DeMundo, type Inicio, type Mundos, type OpcionesInicio, type Punto } from '../comun/puerta.ts';
import { crearHistoria, UTILES } from '../historia/puerta.ts';
import * as puertaJugador from '../jugador/puerta.ts';
import { crearAlcance } from './alcance.ts';
import { elegirAjustes, LADO_MUNDO } from './ajustes.ts';
import { BLOQUES, crearMateria, VERSION_GENERADOR } from '../mundo/puerta.ts';
import { crearVida } from '../poblados/puerta.ts';
import { crearCalidad } from './calidad.ts';
import { Cambios } from './cambios.ts';
import { crearEscena } from './escena.ts';
import { abrirGuardado } from './guardado.ts';
import { crearLuces } from './luces.ts';
import { crearMedidas } from './medidas.ts';
import { crearRegistro, PRIMERO, type Ficha } from './mundos.ts';
import { abrirPartida, partidaSinGuardar, type Partida } from './partida.ts';
import { crearSentidos } from './sentidos.ts';
import { crearTerreno, type Terreno } from './terreno.ts';
import { crearVivo, type Fabricas } from './vivo.ts';

/** Lo pone construir.mjs: falso en lo publicado mientras Juan no apruebe la versión 0.1. */
declare const CON_VIDA: boolean;
/** Ajustes de desarrollador: en la versión privada, salvo con CON_TRUCOS=0. */
declare const CON_TRUCOS: boolean;
const FABRICAS: Fabricas = { materia: crearMateria, vida: crearVida, historia: crearHistoria };
const GUARDAR_CADA = 5; // s

const FOTO = 480; // puntos de ancho de la del mundo en la lista

const { crearJugador } = puertaJugador;
type Jugador = puertaJugador.Jugador;
/** Mientras Jugador no la tenga, se entra directamente en el primer mundo. */
const { crearInicio }: { crearJugador: unknown; crearInicio?: (op: OpcionesInicio) => Inicio } = puertaJugador;

const por = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function avisar(error: unknown) {
  console.error(error);
  const aviso = por('aviso');
  aviso.textContent = `El juego se ha parado. Recarga la página; si vuelve a pasar, envía este texto: ${
    error instanceof Error ? error.message : String(error)}`;
  aviso.hidden = false;
}

/** Donde se empieza, o encima de lo que se haya construido ahí. */
function despejar({ nacimiento, estadoEn }: Terreno): Punto {
  const cx = Math.floor(nacimiento.x / CUBO), cz = Math.floor(nacimiento.z / CUBO);
  let y = Math.round(nacimiento.y / CUBO);
  // El jugador ocupa menos de 3 × 3 cubos y 7 de alto.
  for (let libres = 0, alto = y; libres < 7; alto++) {
    let ocupado = false;
    for (let k = -1; k <= 1; k++) for (let i = -1; i <= 1; i++) if (estadoEn(cx + i, alto, cz + k) === Estado.solido) ocupado = true;
    if (ocupado) { libres = 0; y = alto + 1; } else libres++;
  }
  return { ...nacimiento, y: y * CUBO };
}

const esPunto = (p: unknown): p is Punto => !!p && [(p as Punto).x, (p as Punto).y, (p as Punto).z].every(Number.isFinite);

/** Suelta de la gráfica todo lo que cuelga de un objeto. */
function soltarGrafica(raiz: Object3D): void {
  raiz.traverse((o) => {
    const { geometry, material, dispose } = o as Object3D & { geometry?: { dispose(): void }; material?: Material | Material[]; dispose?(): void };
    geometry?.dispose();
    for (const m of [material ?? []].flat()) m.dispose();
    dispose?.call(o); // luces con sombra y figuras repetidas
  });
}

/** Uno para siempre: los móviles dejan tener muy pocos. */
let elDibujante: WebGLRenderer | null = null;
let elSonido: ReturnType<typeof arte.crearSonido> | null = null;

interface Opciones {
  semilla: string;
  cambios: Cambios;
  partida: Partida;
  /** De 0 a 1, mientras carga. Sin esto se enseña el texto de siempre. */
  avance?: (parte: number) => void;
  /** Cuando ya se ve todo. */
  alEmpezar?: () => void;
  alFallar?: (error: unknown) => void;
  deMundo?: DeMundo;
}
interface Abierto {
  /** Guarda y lo desmonta todo. Se resuelve cuando la partida está escrita. */
  cerrar(): Promise<void>;
  era(): string | undefined;
  /** La última vez que se paró. */
  foto(): Promise<Blob | undefined>;
}

function arrancar({ semilla, cambios, partida, avance, alEmpezar, alFallar, deMundo }: Opciones): Abierto {
  const lienzo = por<HTMLCanvasElement>('lienzo'), fin = new AbortController(), { signal } = fin;
  const ajustes = elegirAjustes(matchMedia('(pointer: coarse)').matches);
  const dibujante = elDibujante ??= new WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
  dibujante.shadowMap.enabled = ajustes.sombras > 0;
  dibujante.shadowMap.type = PCFShadowMap;

  const { escena, seguir } = crearEscena(ajustes);
  const terreno = crearTerreno(semilla, ajustes, cambios);
  escena.add(terreno.objeto);
  dibujante.initTexture(terreno.textura);
  // Three.js recupera lo suyo; el terreno no guarda copia y se vuelve a generar.
  lienzo.addEventListener('webglcontextrestored', () => terreno.rehacer(), { signal });
  let jugador: Jugador | null = null;
  const dondeEstaba = partida.guardadas.pies, pies: Punto = { ...(CON_VIDA && esPunto(dondeEstaba) ? dondeEstaba : terreno.nacimiento) };
  const sucesos = crearSucesos();
  const vivo = CON_VIDA ? crearVivo({
    semilla, sucesos, estadoEn: terreno.estadoEn, cubos: terreno.cubos, jugador: pies, sueloEn: terreno.sueloEn,
  }, FABRICAS, partida.guardadas, CON_TRUCOS) : null;
  const luces = vivo && crearLuces(ajustes.luces, terreno.focos);
  const sentidos = vivo && crearSentidos({ ...arte, crearSonido: () => elSonido ??= arte.crearSonido() }, vivo.entorno, BLOQUES, MUNDO.mar * CUBO);
  const mira = new Vector3();
  if (vivo) {
    terreno.alCambiar = (c, antes, ahora) => sucesos.emitir('cubo', { ...c, antes, ahora });
    escena.add(luces!.objeto, ...vivo.objetos, ...sentidos!.objetos);
  }
  const guardar = async () => { if (vivo && jugador) await partida.guardar({ ...vivo.guardar(), jugador: jugador.guardar(), pies: { ...pies } }); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) void guardar(); }, { signal });
  addEventListener('pagehide', guardar, { signal });
  const cargando = por('cargando');
  /** Cuando ya está cargado todo lo que se ve. */
  const empezar = (): Jugador => {
    const j = crearJugador({
      estadoEn: terreno.estadoEn, relieve: terreno.relieve, cubos: terreno.cubos, lienzo, interfaz: por('interfaz'), nacimiento: despejar(terreno), lado: LADO_MUNDO * CUBO,
      ...(vivo && { entorno: vivo.entorno, guardado: partida.guardadas.jugador ?? null, utiles: UTILES, icono: arte.icono, ...deMundo }),
    });
    escena.add(j.figura);
    // Todo preparado antes de jugar, para que no haya un tirón la primera vez que se ve cada cosa.
    seguir(j.posicion, 0, ajustes.vista);
    dibujante.compile(escena, j.camara);
    cargando.hidden = true;
    medidas.enseñar();
    alEmpezar?.();
    return j;
  };
  const calidad = crearCalidad(Math.min(devicePixelRatio, ajustes.nitidezMaxima), ajustes.nitidezMinima);

  const alcance = crearAlcance(ajustes.vista, ajustes.vistaMinima);

  let msJugador = 0, msTerreno = 0, msDibujo = 0;
  const medidas = crearMedidas(document.body, () => ({
    Jugador: `${msJugador.toFixed(1)} ms`,
    Terreno: `${msTerreno.toFixed(1)} ms`,
    'Dibujar (procesador)': `${msDibujo.toFixed(1)} ms`,
    Triángulos: dibujante.info.render.triangles,
    'Órdenes de dibujo': dibujante.info.render.calls,
    Nitidez: dibujante.getPixelRatio(),
    Pantalla: `${lienzo.width} × ${lienzo.height}`,
    ...terreno.datos(),
    ...vivo?.datos(),
    ...jugador?.datos(),
  }));

  if (deMundo) medidas.bajar();

  const ajustar = () => {
    dibujante.setPixelRatio(Math.min(devicePixelRatio, calidad.nitidez));
    dibujante.setSize(innerWidth, innerHeight, false);
  };
  addEventListener('resize', ajustar, { signal });
  ajustar();

  let sinGuardar = 0, anterior = 0, hondura = 0, despejado = ajustes.vista, jugaba = false;
  let foto: Promise<Blob | undefined> = Promise.resolve(undefined);
  /** Solo vale justo después de dibujar: luego el navegador borra el lienzo. */
  const retratar = () => {
    const c = document.createElement('canvas');
    c.width = FOTO;
    c.height = Math.round(FOTO * lienzo.height / lienzo.width);
    c.getContext('2d')!.drawImage(lienzo, 0, 0, c.width, c.height);
    foto = new Promise((listo) => { c.toBlob((b) => listo(b ?? undefined), 'image/jpeg', 0.8); });
  };
  // Con la página oculta no hay imágenes: al volver se sigue donde estaba, sin dar un salto.
  document.addEventListener('visibilitychange', () => { anterior = 0; medidas.reiniciar(); }, { signal });

  dibujante.setAnimationLoop((ahora) => {
    try {
      const ms = anterior ? ahora - anterior : 0;
      anterior = ahora;
      if (!jugador) {
        terreno.actualizar(pies);
        if (avance) avance(terreno.preparado); else cargando.textContent = `Preparando el mundo: ${Math.floor(terreno.preparado * 100)} %`;
        if (terreno.preparado < 1) return;
        jugador = empezar();
      }
      if (calidad.anotar(ms)) ajustar();
      alcance.anotar(ms);
      terreno.verHasta(alcance.metros);
      const a = performance.now();
      const segundos = Math.min(ms / 1000, ajustes.pasoMaximo);
      jugador.avanzar(segundos);
      Object.assign(pies, jugador.posicion);
      if (vivo && jugador.jugando) {
        vivo.avanzar(segundos);
        if ((sinGuardar += segundos) > GUARDAR_CADA) { sinGuardar = 0; void guardar(); }
      }
      luces?.actualizar(segundos, pies);
      const b = performance.now();
      terreno.actualizar(jugador.posicion);
      const t = performance.now();
      hondura += (terreno.hondura(jugador.posicion) - hondura) * (1 - Math.exp(-ms / 400));
      despejado = Math.min(terreno.despejado, alcance.metros, despejado + ms * 0.02);
      if (vivo && sentidos) {
        jugador.camara.getWorldDirection(mira);
        sentidos.avanzar(segundos, {
          camara: jugador.camara.position, giro: Math.atan2(-mira.x, -mira.z), hondura, jugando: jugador.jugando, lejos: despejado,
          fuego: Math.min(1, luces!.cercania), vistas: [...jugador.vistas, ...vivo.entorno.vida?.vistas ?? []],
        });
      }
      seguir(jugador.posicion, hondura, despejado, sentidos?.luz());
      dibujante.render(escena, jugador.camara);
      if (deMundo && jugaba && !jugador.jugando) retratar();
      jugaba = jugador.jugando;
      const c = performance.now();
      msJugador += (b - a - msJugador) * 0.05;
      msTerreno += (t - b - msTerreno) * 0.05;
      msDibujo += (c - t - msDibujo) * 0.05;
      if (ms) medidas.anotar(ms, ahora);
    } catch (error) {
      dibujante.setAnimationLoop(null);
      if (alFallar && !jugador) alFallar(error); else avisar(error);
    }
  });

  return {
    async cerrar() {
      dibujante.setAnimationLoop(null);
      fin.abort();
      const guardado = guardar();
      sentidos?.cerrar();
      soltarGrafica(escena);
      jugador?.destruir();
      terreno.destruir();
      medidas.quitar();
      dibujante.renderLists.dispose();
      await guardado;
    },
    era() {
      // La de quien más sabe.
      const avances = vivo?.entorno.vida?.poblados.map((p) => vivo.entorno.historia?.avance(p.id)) ?? [];
      return avances.reduce((a, b) => ((b?.sabe.length ?? -1) > (a?.sabe.length ?? -1) ? b : a), undefined)?.era;
    },
    foto: () => foto,
  };
}

/** Falla si tarda más de `ms`: lo que llegue después ya no se usa. */
async function conLimite<T>(ms: number, hacer: (hasta: AbortSignal) => Promise<T>): Promise<T> {
  const hasta = AbortSignal.timeout(ms);
  return Promise.race([hacer(hasta), new Promise<never>((_, no) => { hasta.addEventListener('abort', () => no(hasta.reason)); })]);
}

/** Un solo mundo, sin pantalla de inicio. Si el navegador no deja guardar (por ejemplo, en modo privado), se juega igual. */
async function directo(): Promise<void> {
  const cambios = new Cambios(), mundo = `${PRIMERO.semilla}/${VERSION_GENERADOR}`;
  const sinGuardado = (error: unknown) => { console.error('Sin guardado:', error); };
  const [, partida] = await Promise.all([
    conLimite(5000, (hasta) => abrirGuardado(mundo, cambios, BLOQUES, hasta)).catch(sinGuardado),
    CON_VIDA ? conLimite(5000, () => abrirPartida(mundo)).catch(sinGuardado) : null,
  ]);
  arrancar({ semilla: PRIMERO.semilla, cambios, partida: partida || partidaSinGuardar() });
}

function conInicio(crear: NonNullable<typeof crearInicio>): void {
  por('cargando').hidden = true;
  const registro = crearRegistro(VERSION_GENERADOR);
  let cerrar: (() => Promise<void>) | null = null, ocupado = false;

  async function abrir(id: string, avance?: (parte: number) => void): Promise<void> {
    if (ocupado || cerrar) throw new Error('Ya hay un mundo abierto.');
    ocupado = true;
    try {
      const ficha: Ficha = await registro.paraAbrir(id), cambios = new Cambios();
      // Aquí no se juega sin lo guardado: parecería que se ha perdido lo construido.
      const [dejar, partida] = await conLimite(20_000, (hasta) => Promise.all([abrirGuardado(id, cambios, BLOQUES, hasta), abrirPartida(id)]))
        .catch((error) => { console.error(error); throw new Error('No se ha podido leer el mundo. Vuelve a intentarlo.'); });
      const deMundo: DeMundo = { mundo: id, modo: ficha.modo, async salir() { await cerrar?.(); inicio.mostrar(); } };
      let abierto: Abierto | null = null;
      const cerrarEste = async () => {
        cerrar = null;
        ocupado = true; // hasta que esté todo escrito no se abre ni se copia nada
        try {
          const era = abierto?.era(), foto = await abierto?.foto();
          await Promise.all([abierto?.cerrar(), dejar()]);
          await registro.anotar(id, { visto: Date.now(), ...(era && { era }), ...(foto && { foto }) });
        } finally { ocupado = false; }
      };
      try {
        await new Promise<void>((alEmpezar, alFallar) => {
          abierto = arrancar({ semilla: ficha.semilla, cambios, partida, avance: avance ?? (() => {}), alEmpezar, alFallar, deMundo });
        });
      } catch (error) { await cerrarEste(); throw error; }
      cerrar = cerrarEste;
      await registro.anotar(id, { visto: Date.now() });
    } finally { ocupado = false; }
  }
  const mundos: Mundos = { ...registro, abrir }, inicio = crear({ raiz: document.body, mundos });
  inicio.mostrar();
}

if (CON_VIDA && crearInicio) conInicio(crearInicio); else directo().catch(avisar);
