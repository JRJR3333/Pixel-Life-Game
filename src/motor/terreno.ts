// Decide qué trozos hacen falta, los encarga y los enseña. Todo lo que se ve son los cubos de verdad: no hay
// versiones simplificadas, así que nada cambia de forma ni desaparece al acercarse o alejarse.
import {
  BufferAttribute, BufferGeometry, Group, Mesh, Sphere, Vector3, type DataArrayTexture, type MeshLambertMaterial,
} from 'three';
import { CAPAS, pintarCapas } from '../arte/puerta.ts';
import { copiaCercana, CUBO, Estado, MUNDO, type Celda, type Datos, type EstadoEn, type Punto, type TodosLosCubos } from '../comun/puerta.ts';
import { BLOQUES, crearGenerador } from '../mundo/puerta.ts';
import { Almacen } from './almacen.ts';
import { alturaVale, type Cambios } from './cambios.ts';
import type { Ajustes } from './ajustes.ts';
import { CARAS_TAPA, ZONA, type Caras, type Relieve } from './mallar.ts';
import type { Foco } from './luces.ts';
import { crearMaterial, crearTextura } from './material.ts';
import type { AlObrero, DelObrero, EncargoMapa, Entrega } from './obrero.ts';
import { crearSuelo } from './suelo.ts';

/** El programa del hilo aparte, metido como texto al construir. */
declare const CODIGO_OBRERO: string;

/** Una columna de zonas del mundo. */
interface Trozo {
  clave: number; tx: number; tz: number;
  mallas: Group | null;
  /** Lo dibujado: la parte TODO, de `desde` hacia arriba, y cada zona honda suelta, por su altura. */
  partes: Map<number, Parte>;
  desde: number;
  pedido: boolean;
  visto: number;
}
interface Parte { mallas: Mesh[]; version: number; luces: Float32Array }
const TODO = -1;
/** Lo que hay que rehacer por un cambio. Se enseña todo a la vez, para que no se vea una rendija entre trozos. */
interface Lote { faltan: number; hechas: { e: Entrega; p: Pedido }[]; desde: number }
interface Pedido { t: Trozo; zy?: number; version: number; lote?: Lote }
export interface Terreno {
  cubos: TodosLosCubos;
  /** Se llama con cada cubo cargado que cambia. */
  alCambiar: (c: Celda, antes: number, ahora: number) => void;
  /** Primer cubo libre sobre el suelo, en todo el mundo. */
  sueloEn(x: number, z: number): number;
  /** Lo que más alumbra al jugador, hasta `n`. */
  focos(n: number): Foco[];
  objeto: Group;
  textura: DataArrayTexture;
  estadoEn: EstadoEn;
  nacimiento: Punto;
  /** Una vez por imagen. */
  actualizar(p: Punto): void;
  /** Metros hasta donde se enseña. */
  verHasta(metros: number): void;
  /** De 0 (al aire libre) a 1 (bien metido bajo tierra). */
  hondura(p: Punto): number;
  /** Metros alrededor del jugador en los que ya no falta nada. */
  readonly despejado: number;
  /** De 0 a 1: cuánto se ha cargado de lo que se ve al empezar. */
  readonly preparado: number;
  /** El relieve con árboles visto desde arriba, en cubos. Espera a que no falte terreno por cargar. */
  relieve(x0: number, z0: number, paso: number, lado: number): Promise<Relieve>;
  datos(): Datos;
}

const MAX_CARAS = 1 << 16;
const MS_POR_IMAGEN = 2; // tiempo para montar lo que entregan los obreros, como poco
const PARTE_DE_IMAGEN = 0.15; // y como mucho, de lo que tarda una imagen: si va lento, que no se quede atrás
const POR_OBRERO = 4; // encargos a la vez, para que ninguno espere parado
const RADIO_HONDO = 3; // columnas alrededor del jugador que se cargan también bajo tierra
const ANTES = 16; // metros más allá de lo que se ve en los que ya se va cargando
const SOBRE_LUZ = 0.6; // metros por encima del bloque: a su altura, la luz pasaría rozando el suelo
const LEJOS_LUZ = 48; // metros a los que un bloque que alumbra deja de contar
const VECINOS = [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const DESPUES = 32; // metros más allá de lo que se ve en los que aún se conserva, por si se vuelve atrás

export function crearTerreno(semilla: string, ajustes: Ajustes, cambios: Cambios): Terreno {
  const objeto = new Group();
  const textura = crearTextura(pintarCapas(), CAPAS);
  const material = crearMaterial(textura, false), materialAgua = crearMaterial(textura, true);
  const almacen = new Almacen(BLOQUES);
  const generador = crearGenerador(semilla), pies = generador.nacimiento();
  const nacimiento = { x: (pies.x + 0.5) * CUBO, y: pies.y * CUBO, z: (pies.z + 0.5) * CUBO };

  // Todas las caras son cuadrados: comparten una única lista de esquinas.
  const esquinas = new Uint32Array(MAX_CARAS * 6);
  for (let c = 0; c < MAX_CARAS; c++) esquinas.set([0, 1, 2, 0, 2, 3].map((e) => e + c * 4), c * 6);
  const indice = new BufferAttribute(esquinas, 1);

  const trozos = new Map<number, Trozo>();
  let vuelta = 0, pendientes: Trozo[] = [], hondas: { t: Trozo; zy: number }[] = [];
  let x = 0, y = 0, z = 0, ultimaX = NaN, ultimaY = NaN, ultimaZ = NaN, cambio = true;
  let vista = ajustes.vista, vistaDecidida = vista;
  let msTrozo = 0, msCambio = 0, version = 0, preparado = 0, despejado = 0, anterior = 0;

  // --- Obreros ---
  const direccion = URL.createObjectURL(new Blob([CODIGO_OBRERO], { type: 'text/javascript' }));
  const entregas: Entrega[] = [];
  const encargados = new Map<number, Pedido>();
  const pidiendoZona = new Set<string>();
  const mapas: { pide: EncargoMapa['mapa']; listo: (r: Relieve) => void }[] = [];
  const esperanMapa = new Map<number, (r: Relieve) => void>();
  let siguiente = 0;
  let fallo: Error | null = null;
  const obreros = Array.from({ length: ajustes.obreros }, () => {
    const hilo = new Worker(direccion), o = { hilo, ocupado: 0 };
    hilo.onmessage = (ev: MessageEvent<DelObrero>) => {
      o.ocupado--;
      if ('mapa' in ev.data) {
        esperanMapa.get(ev.data.id)!(ev.data.mapa);
        esperanMapa.delete(ev.data.id);
      } else if (encargados.get(ev.data.id)?.lote) entregas.unshift(ev.data);
      else entregas.push(ev.data);
      repartir();
    };
    hilo.onerror = (ev) => { fallo = new Error(`Al generar el terreno: ${ev.message}`); };
    hilo.postMessage({ semilla } satisfies AlObrero);
    return o;
  });
  function repartir(): void {
    for (;;) {
      const o = obreros.reduce((a, b) => (b.ocupado < a.ocupado ? b : a));
      if (o.ocupado >= POR_OBRERO) return;
      const honda = hondas.shift(), t = honda?.t ?? pendientes.shift();
      if (!t) {
        const m = mapas.shift();
        if (!m) return;
        esperanMapa.set(siguiente, m.listo);
        o.ocupado++;
        o.hilo.postMessage({ id: siguiente++, mapa: m.pide } satisfies AlObrero);
        continue;
      }
      if (honda) pidiendoZona.add(claveZona(t, honda.zy)); else t.pedido = true;
      encargar(t, honda?.zy);
    }
  }
  function encargar(t: Trozo, zy?: number, lote?: Lote): void {
    const o = obreros.reduce((a, b) => (b.ocupado < a.ocupado ? b : a)), id = siguiente++;
    encargados.set(id, { t, zy, lote, version: ++version });
    o.ocupado++;
    o.hilo.postMessage({ id, tx: t.tx, tz: t.tz, zy, cambios: cambios.alrededor(t.tx, t.tz) } satisfies AlObrero);
  }
  const claveZona = (t: Trozo, zy: number) => `${t.tx},${zy},${t.tz}`;

  // --- Mallas ---
  function montar(grupo: Group, caras: Caras, mat: MeshLambertMaterial, conTapa = false): Mesh {
    const g = new BufferGeometry(), p = caras.posiciones, cuantas = p.length / 16;
    if (cuantas > MAX_CARAS) throw new Error(`Un trozo tiene ${cuantas} caras`);
    g.setAttribute('position', new BufferAttribute(p, 4));
    g.setAttribute('dato', new BufferAttribute(caras.datos, 4));
    g.setIndex(indice);
    g.setDrawRange(0, cuantas * 6);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    const medir = p.length - (conTapa ? CARAS_TAPA * 16 : 0); // la tapa solo se ve por dentro de lo demás
    for (let i = 0; i < medir; i += 4) for (let e = 0; e < 3; e++) {
      if (p[i + e] < min[e]) min[e] = p[i + e];
      if (p[i + e] > max[e]) max[e] = p[i + e];
    }
    const a = new Vector3(...min), b = new Vector3(...max);
    g.boundingSphere = new Sphere(a.clone().add(b).multiplyScalar(0.5), a.distanceTo(b) / 2);
    const m = new Mesh(g, mat);
    m.scale.setScalar(CUBO);
    m.castShadow = mat === material;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    grupo.add(m);
    return m;
  }
  function borrar(mallas: Mesh[]): void {
    for (const m of mallas) {
      m.removeFromParent();
      m.geometry.index = null; // es de todas: no se borra con una
      m.geometry.dispose();
    }
  }
  function recibir(e: Entrega): void {
    const p = encargados.get(e.id)!, { lote } = p;
    encargados.delete(e.id);
    msTrozo += (e.ms - msTrozo) * 0.1;
    if (!lote) return colocar(e, p);
    lote.hechas.push({ e, p });
    if (--lote.faltan) return;
    for (const h of lote.hechas) colocar(h.e, h.p);
    msCambio = performance.now() - lote.desde;
  }
  function colocar(e: Entrega, { t, zy, version }: Pedido): void {
    if (zy !== undefined) pidiendoZona.delete(claveZona(t, zy));
    if (trozos.get(t.clave) !== t) return; // ya no hace falta
    const cual = zy ?? TODO, antes = t.partes.get(cual);
    if (antes && antes.version > version) return; // ya hay algo más nuevo
    if (!t.mallas) {
      t.mallas = new Group();
      t.mallas.matrixAutoUpdate = false;
      t.mallas.visible = false;
      objeto.add(t.mallas);
    }
    almacen.guardar(t.clave, e.zonas, e.suelo);
    // Por si se cambió algo más mientras se hacía.
    for (const z of e.zonas) for (const [i, bloque] of cambios.deZona(t.clave, z.zy) ?? []) {
      almacen.poner(t.tx * ZONA + (i & 31), z.zy * ZONA + (i >> 10), t.tz * ZONA + ((i >> 5) & 31), bloque);
    }
    if (antes) borrar(antes.mallas);
    const mallas: Mesh[] = [];
    if (e.opaca) mallas.push(montar(t.mallas, e.opaca, material, cual === TODO));
    if (e.agua) mallas.push(montar(t.mallas, e.agua, materialAgua));
    t.partes.set(cual, { mallas, version, luces: e.luces });
    if (cual === TODO) t.desde = e.zonas[0].zy;
    // Con algo hondo ya cargado, sobra la tapa.
    if (cual === TODO ? t.partes.size > 1 : t.partes.size === 2 && !antes) {
      const g = t.partes.get(TODO)?.mallas[0]?.geometry;
      if (g) g.drawRange.count -= CARAS_TAPA * 6;
    }
    cambio = true;
  }
  function soltar(t: Trozo): void {
    trozos.delete(t.clave);
    if (!t.mallas) return;
    objeto.remove(t.mallas);
    for (const p of t.partes.values()) borrar(p.mallas);
    almacen.soltar(t.clave);
  }

  // --- Cambiar cubos ---
  const vale = (bloque: number) => { if (!BLOQUES[bloque]) throw new Error(`No existe el bloque número ${bloque}`); };
  function poner(x: number, y: number, z: number, bloque: number): boolean {
    const habia = almacen.bloqueEn(x, y, z);
    if (!alturaVale(y) || habia < 0 || habia === bloque) return false;
    vale(bloque);
    aplicar([{ x, y, z, bloque }]);
    return true;
  }
  function aplicar(lista: readonly (Celda & { bloque: number })[]): void {
    const rehacer = new Map<string, { t: Trozo; zy?: number }>(), avisos: [Celda, number, number][] = [];
    for (const { x, y, z, bloque } of lista) {
      const habia = almacen.bloqueEn(x, y, z);
      if (!alturaVale(y) || habia === bloque) continue;
      vale(bloque);
      cambios.poner(x, y, z, bloque);
      if (habia >= 0) {
        almacen.poner(x, y, z, bloque);
        avisos.push([{ x: x & (MUNDO.lado - 1), y, z: z & (MUNDO.lado - 1) }, habia, bloque]);
      }
      // El trozo del cubo y los que lo tocan: en ellos pueden asomar caras nuevas.
      for (const [dx, dy, dz] of VECINOS) {
        const t = trozos.get(Almacen.clave((x + dx) >> 5, (z + dz) >> 5)), alto = (y + dy) >> 5;
        if (!t?.pedido) continue;
        if (!t.mallas || alto >= t.desde) rehacer.set(`${t.clave}`, { t });
        else if (t.partes.has(alto) || pidiendoZona.has(claveZona(t, alto))) rehacer.set(claveZona(t, alto), { t, zy: alto });
      }
    }
    const lote: Lote = { faltan: rehacer.size, hechas: [], desde: performance.now() };
    for (const { t, zy } of rehacer.values()) encargar(t, zy, lote);
    // Al final, con todo puesto: quien escucha puede cambiar más cubos.
    for (const a of avisos) terreno.alCambiar(...a);
  }

  // --- Luces ---
  function focos(n: number): Foco[] {
    const r: { f: Foco; orden: number }[] = [], lado = MUNDO.lado * CUBO;
    for (const t of trozos.values()) for (const [zy, { luces }] of t.partes) for (let i = 0; i < luces.length; i += 4) {
      const f = {
        clave: `${t.clave},${zy},${luces[i] >> 2},${luces[i + 1] >> 2},${luces[i + 2] >> 2}`, radio: luces[i + 3],
        x: copiaCercana((t.tx * ZONA + luces[i]) * CUBO, x * CUBO, lado), y: luces[i + 1] * CUBO + SOBRE_LUZ,
        z: copiaCercana((t.tz * ZONA + luces[i + 2]) * CUBO, z * CUBO, lado),
      };
      const lejos = Math.hypot(f.x - x * CUBO, f.y - y * CUBO, f.z - z * CUBO);
      if (lejos < LEJOS_LUZ) r.push({ f, orden: lejos - f.radio });
    }
    // Las que se tocan alumbran casi lo mismo: se reparten, para que un lago de lava no se las quede todas.
    const elegidos: Foco[] = [];
    for (const { f } of r.sort((a, b) => a.orden - b.orden)) {
      if (elegidos.length === n) break;
      if (elegidos.every((e) => Math.hypot(e.x - f.x, e.y - f.y, e.z - f.z) > 2)) elegidos.push(f);
    }
    return elegidos;
  }

  // --- Qué se ve ---
  const buscar = (tx: number, tz: number): Trozo => {
    const clave = Almacen.clave(tx, tz), m = MUNDO.lado / ZONA - 1;
    let t = trozos.get(clave);
    if (!t) trozos.set(clave, t = { clave, tx: tx & m, tz: tz & m, mallas: null, partes: new Map(), desde: 0, pedido: false, visto: 0 });
    return t;
  };
  function enseñar(t: Trozo, tx: number, tz: number): void {
    const lado = ZONA * CUBO, g = t.mallas!;
    g.visible = true;
    if (g.position.x === tx * lado && g.position.z === tz * lado) return;
    g.position.set(tx * lado, 0, tz * lado);
    g.updateMatrix();
    g.updateMatrixWorld(true);
  }

  function decidir(): void {
    vuelta++;
    const px = Math.floor(x / ZONA), py = Math.floor(y / ZONA), pz = Math.floor(z / ZONA);
    const alcance = Math.ceil((vista + DESPUES) / CUBO / ZONA);
    const faltan: { t: Trozo; d: number }[] = [];
    let hechas = 0, total = 0, hueco = vista;
    for (let k = pz - alcance; k <= pz + alcance; k++) for (let i = px - alcance; i <= px + alcance; i++) {
      // Metros en horizontal hasta el borde más cercano de la columna; 0 si está dentro.
      const dx = Math.max(i * ZONA - x, 0, x - (i + 1) * ZONA), dz = Math.max(k * ZONA - z, 0, z - (k + 1) * ZONA);
      const d = Math.hypot(dx, dz) * CUBO;
      if (d > vista + DESPUES) continue;
      if (d > vista + ANTES) { // ni se pide ni se tira
        const t = trozos.get(Almacen.clave(i, k));
        if (t) { t.visto = vuelta; if (t.mallas) t.mallas.visible = false; }
        continue;
      }
      const t = buscar(i, k);
      t.visto = vuelta;
      if (d < vista) { total++; if (t.mallas) hechas++; else hueco = Math.min(hueco, d); }
      if (!t.mallas) { if (!t.pedido) faltan.push({ t, d }); continue; }
      if (d < vista) enseñar(t, i, k); else t.mallas.visible = false;
    }
    for (const t of trozos.values()) if (t.visto < vuelta) soltar(t);
    pendientes = faltan.sort((a, b) => a.d - b.d).map((f) => f.t);
    preparado = Math.max(preparado, hechas / total);
    despejado = hueco;

    // Bajo tierra solo se carga lo que rodea al jugador.
    hondas = [];
    for (let k = pz - RADIO_HONDO; k <= pz + RADIO_HONDO; k++) for (let i = px - RADIO_HONDO; i <= px + RADIO_HONDO; i++) {
      const t = buscar(i, k);
      if (!t.mallas) continue;
      for (let zy = py - 2; zy <= py + 1; zy++) {
        if (almacen.falta(t.clave, zy) && !pidiendoZona.has(claveZona(t, zy))) hondas.push({ t, zy });
      }
    }
    repartir();
  }

  const bloqueEn = (x: number, y: number, z: number) => almacen.bloqueEn(x, y, z);
  const terreno: Terreno = {
    cubos: { bloqueEn, poner, ponerVarios: aplicar },
    alCambiar() {},
    sueloEn: crearSuelo(generador, bloqueEn, (x, y, z) => cambios.en(x, y, z), BLOQUES.map((b) => b.estado === Estado.solido)),
    focos,
    objeto, textura, estadoEn: almacen.estadoEn, nacimiento,
    get preparado() { return preparado; },
    get despejado() { return despejado; },
    actualizar(p) {
      if (fallo) throw fallo;
      const ahora = performance.now(), limite = ahora + Math.max(MS_POR_IMAGEN, Math.min(100, ahora - anterior) * PARTE_DE_IMAGEN);
      anterior = ahora;
      while (entregas.length && performance.now() < limite) recibir(entregas.shift()!);
      x = p.x / CUBO; y = p.y / CUBO; z = p.z / CUBO;
      const movido = !(Math.hypot(x - ultimaX, z - ultimaZ) < 8 && Math.abs(y - ultimaY) < 8);
      if (!movido && !cambio && vistaDecidida - vista < 1) return;
      vistaDecidida = vista;
      ultimaX = x; ultimaY = y; ultimaZ = z; cambio = false;
      decidir();
    },
    verHasta(metros) { vista = metros; },
    hondura(p) {
      const cx = Math.floor(p.x / CUBO), cz = Math.floor(p.z / CUBO);
      return Math.min(1, Math.max(0, (almacen.sueloMinimo(cx, cz) - p.y / CUBO - 8) / 12));
    },
    relieve: (x0, z0, paso, lado) => new Promise((listo) => {
      mapas.push({ pide: { x0, z0, paso, lado }, listo });
      repartir();
    }),
    datos: () => ({
      'Zonas en memoria': almacen.zonas,
      'Trozos a la vista': objeto.children.filter((g) => g.visible).length,
      'Metros despejados': Math.floor(despejado),
      'Por cargar': pendientes.length + encargados.size,
      'Generar un trozo': `${msTrozo.toFixed(0)} ms`,
      'Cambiar un cubo': `${msCambio.toFixed(0)} ms`,
    }),
  };  return terreno;
}
