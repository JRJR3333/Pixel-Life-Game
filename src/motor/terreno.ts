// Decide qué trozos hacen falta, los encarga y los enseña. De cerca, cubos de verdad; de lejos, celdas cada vez mayores.
import {
  BufferAttribute, BufferGeometry, Group, Mesh, Sphere, Vector3, type DataArrayTexture, type MeshLambertMaterial,
} from 'three';
import { CAPAS, pintarCapas } from '../arte/puerta.ts';
import { copiaCercana, CUBO, MUNDO, type Datos, type EstadoEn, type Punto } from '../comun/puerta.ts';
import { BLOQUES, crearGenerador } from '../mundo/puerta.ts';
import { Almacen } from './almacen.ts';
import type { Ajustes } from './ajustes.ts';
import { ZONA, type Caras } from './mallar.ts';
import { crearMaterial, crearTextura } from './material.ts';
import type { AlObrero, Entrega } from './obrero.ts';

/** El programa del hilo aparte, metido como texto al construir. */
declare const CODIGO_OBRERO: string;

/** Un trozo cuadrado del mundo. nivel 0: columna de zonas. */
interface Trozo {
  nivel: number; tx: number; tz: number;
  mallas: Group | null;
  pedido: boolean;
  visto: number;
}
export interface Terreno {
  objeto: Group;
  textura: DataArrayTexture;
  estadoEn: EstadoEn;
  nacimiento: Punto;
  /** Una vez por imagen. */
  actualizar(p: Punto): void;
  /** De 0 (al aire libre) a 1 (bien metido bajo tierra). */
  hondura(p: Punto): number;
  /** De 0 a 1: cuánto falta para poder andar sin caerse. */
  readonly preparado: number;
  datos(): Datos;
}

const MAX_CARAS = 1 << 16;
const MS_POR_IMAGEN = 2; // tiempo para montar lo que entregan los obreros
const POR_OBRERO = 2; // encargos a la vez, para que ninguno espere parado
const RADIO_HONDO = 3; // columnas alrededor del jugador que se cargan también bajo tierra
const ANTES = 32; // metros más allá de lo que se ve en los que ya se va cargando
const GUARDADOS = 160; // trozos que se conservan sin verse, por si se vuelve atrás

export function crearTerreno(semilla: string, ajustes: Ajustes): Terreno {
  const objeto = new Group();
  const textura = crearTextura(pintarCapas(), CAPAS);
  const material = crearMaterial(textura, false), materialAgua = crearMaterial(textura, true);
  const almacen = new Almacen(BLOQUES);
  const pies = crearGenerador(semilla).nacimiento();
  const nacimiento = { x: (pies.x + 0.5) * CUBO, y: pies.y * CUBO, z: (pies.z + 0.5) * CUBO };

  // Todas las caras son cuadrados: comparten una única lista de esquinas.
  const esquinas = new Uint32Array(MAX_CARAS * 6);
  for (let c = 0; c < MAX_CARAS; c++) esquinas.set([0, 1, 2, 0, 2, 3].map((e) => e + c * 4), c * 6);
  const indice = new BufferAttribute(esquinas, 1);

  const trozos = new Map<string, Trozo>();
  let vuelta = 0, pendientes: Trozo[] = [], hondas: { t: Trozo; zy: number }[] = [];
  let x = 0, y = 0, z = 0, ultimaX = NaN, ultimaY = NaN, ultimaZ = NaN, cambio = true;
  let msTrozo = 0, preparado = 0;

  // --- Obreros ---
  const direccion = URL.createObjectURL(new Blob([CODIGO_OBRERO], { type: 'text/javascript' }));
  const entregas: Entrega[] = [];
  const encargados = new Map<number, { t: Trozo; zy?: number }>();
  const pidiendoZona = new Set<string>();
  let siguiente = 0;
  let fallo: Error | null = null;
  const obreros = Array.from({ length: ajustes.obreros }, () => {
    const hilo = new Worker(direccion), o = { hilo, ocupado: 0 };
    hilo.onmessage = (ev: MessageEvent<Entrega>) => { o.ocupado--; entregas.push(ev.data); repartir(); };
    hilo.onerror = (ev) => { fallo = new Error(`Al generar el terreno: ${ev.message}`); };
    hilo.postMessage({ semilla } satisfies AlObrero);
    return o;
  });
  function repartir(): void {
    for (;;) {
      const o = obreros.reduce((a, b) => (b.ocupado < a.ocupado ? b : a));
      if (o.ocupado >= POR_OBRERO) return;
      const honda = hondas.shift(), t = honda?.t ?? pendientes.shift();
      if (!t) return;
      const id = siguiente++;
      if (honda) pidiendoZona.add(claveZona(t, honda.zy)); else t.pedido = true;
      encargados.set(id, { t, zy: honda?.zy });
      o.ocupado++;
      o.hilo.postMessage({ id, nivel: t.nivel, tx: t.tx, tz: t.tz, zy: honda?.zy } satisfies AlObrero);
    }
  }
  const claveZona = (t: Trozo, zy: number) => `${t.tx},${zy},${t.tz}`;

  // --- Mallas ---
  function montar(grupo: Group, caras: Caras, mat: MeshLambertMaterial, y0: number, cerca: boolean): void {
    const g = new BufferGeometry(), p = caras.posiciones, cuantas = p.length / 16;
    if (cuantas > MAX_CARAS) throw new Error(`Un trozo tiene ${cuantas} caras`);
    g.setAttribute('position', new BufferAttribute(p, 4));
    g.setAttribute('dato', new BufferAttribute(caras.datos, 4));
    g.setIndex(indice);
    g.setDrawRange(0, cuantas * 6);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 4) for (let e = 0; e < 3; e++) {
      if (p[i + e] < min[e]) min[e] = p[i + e];
      if (p[i + e] > max[e]) max[e] = p[i + e];
    }
    const a = new Vector3(...min), b = new Vector3(...max);
    g.boundingSphere = new Sphere(a.clone().add(b).multiplyScalar(0.5), a.distanceTo(b) / 2);
    const m = new Mesh(g, mat);
    m.position.y = y0 * CUBO;
    m.scale.setScalar(CUBO);
    m.castShadow = cerca && mat === material;
    m.receiveShadow = cerca;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    grupo.add(m);
  }
  function recibir(e: Entrega): void {
    const { t, zy } = encargados.get(e.id)!;
    encargados.delete(e.id);
    msTrozo += (e.ms - msTrozo) * 0.1;
    const clave = `${t.nivel},${t.tx},${t.tz}`;
    if (zy !== undefined) pidiendoZona.delete(claveZona(t, zy));
    if (trozos.get(clave) !== t || (zy !== undefined && !t.mallas)) return; // ya no hace falta
    if (!t.mallas) {
      t.mallas = new Group();
      t.mallas.matrixAutoUpdate = false;
      t.mallas.visible = false;
      objeto.add(t.mallas);
    }
    if (e.zonas) {
      almacen.guardar(Almacen.clave(t.tx, t.tz), e.zonas, e.suelo);
      for (const h of e.zonas) {
        if (h.opaca) montar(t.mallas, h.opaca, material, h.zy * ZONA, true);
        if (h.agua) montar(t.mallas, h.agua, materialAgua, h.zy * ZONA, true);
      }
    } else {
      if (e.opaca) montar(t.mallas, e.opaca, material, 0, false);
      if (e.agua) montar(t.mallas, e.agua, materialAgua, 0, false);
    }
    cambio = true;
  }
  function soltar(clave: string, t: Trozo): void {
    trozos.delete(clave);
    if (!t.mallas) return;
    objeto.remove(t.mallas);
    for (const m of t.mallas.children as Mesh[]) {
      m.geometry.index = null; // es de todas: no se borra con una
      m.geometry.dispose();
    }
    if (t.nivel === 0) almacen.soltar(Almacen.clave(t.tx, t.tz));
  }

  // --- Qué se ve ---
  const raiz = Math.max(1, Math.ceil(Math.log2((ajustes.vista / CUBO) / ZONA / 2)));
  const claveDe = (nivel: number, tx: number, tz: number) => {
    const m = MUNDO.lado / (ZONA << nivel) - 1;
    return `${nivel},${tx & m},${tz & m}`;
  };
  const mirar = (nivel: number, tx: number, tz: number) => trozos.get(claveDe(nivel, tx, tz));
  const buscar = (nivel: number, tx: number, tz: number): Trozo => {
    const m = MUNDO.lado / (ZONA << nivel) - 1, clave = claveDe(nivel, tx, tz);
    tx &= m; tz &= m;
    let t = trozos.get(clave);
    if (!t) trozos.set(clave, t = { nivel, tx, tz, mallas: null, pedido: false, visto: 0 });
    return t;
  };
  /** Metros en horizontal del jugador al cuadrado; 0 si está dentro. */
  const lejos = (nivel: number, tx: number, tz: number) => {
    const lado = ZONA << nivel;
    const dx = Math.max(tx * lado - x, 0, x - (tx + 1) * lado), dz = Math.max(tz * lado - z, 0, z - (tz + 1) * lado);
    return Math.hypot(dx, dz);
  };
  const enVista = (nivel: number, tx: number, tz: number, margen = 0) => lejos(nivel, tx, tz) * CUBO < ajustes.vista + margen;
  const hijosDe = (tx: number, tz: number) => [0, 1, 2, 3].map((i) => [tx * 2 + (i & 1), tz * 2 + (i >> 1)]);

  function enseñar(t: Trozo, tx: number, tz: number): void {
    const lado = (ZONA << t.nivel) * CUBO, g = t.mallas!;
    if (g.position.x !== tx * lado || g.position.z !== tz * lado) {
      g.position.set(tx * lado, 0, tz * lado);
      g.updateMatrix();
      g.updateMatrixWorld(true);
    }
    g.visible = true;
  }
  const pide = (t: Trozo) => { if (!t.pedido) faltan.push(t); };
  let faltan: Trozo[] = [], huecos = 0;

  /** ¿Se puede cubrir este trozo con lo que hay? */
  function cubre(nivel: number, tx: number, tz: number): boolean {
    if (!enVista(nivel, tx, tz, ANTES)) return true;
    const t = buscar(nivel, tx, tz), seVe = enVista(nivel, tx, tz);
    t.visto = vuelta;
    if (!parte(nivel, tx, tz)) { pide(t); return !seVe || tapan(nivel, tx, tz); }
    let todos = true;
    for (const [a, b] of hijosDe(tx, tz)) if (!cubre(nivel - 1, a, b)) todos = false;
    if (!todos) pide(t); // el grande tapa el hueco mientras llegan los pequeños
    return todos || !!t.mallas;
  }
  /** Al alejarse, los pequeños que ya había siguen tapando hasta que llega el grande. */
  function tapan(nivel: number, tx: number, tz: number): boolean {
    if (!enVista(nivel, tx, tz)) return true;
    const t = mirar(nivel, tx, tz);
    return !!t?.mallas || (nivel > 0 && hijosDe(tx, tz).every(([a, b]) => tapan(nivel - 1, a, b)));
  }
  function pintarLoQueHay(nivel: number, tx: number, tz: number): void {
    if (!enVista(nivel, tx, tz)) return;
    const t = mirar(nivel, tx, tz);
    if (t?.mallas) { t.visto = vuelta; enseñar(t, tx, tz); }
    else if (nivel > 0) for (const [a, b] of hijosDe(tx, tz)) pintarLoQueHay(nivel - 1, a, b);
    else huecos++;
  }
  const parte = (nivel: number, tx: number, tz: number) =>
    nivel > 0 && lejos(nivel, tx, tz) < ajustes.detalle * (ZONA << nivel);
  function pintar(nivel: number, tx: number, tz: number): void {
    if (!enVista(nivel, tx, tz)) return;
    const t = buscar(nivel, tx, tz);
    if (!parte(nivel, tx, tz)) { pintarLoQueHay(nivel, tx, tz); return; }
    const hijos = hijosDe(tx, tz);
    if (t.mallas && !hijos.every(([a, b]) => cubre(nivel - 1, a, b))) enseñar(t, tx, tz);
    else for (const [a, b] of hijos) pintar(nivel - 1, a, b);
  }

  function decidir(): void {
    vuelta++;
    huecos = 0;
    faltan = [];
    const lado = ZONA << raiz, alcance = Math.ceil((ajustes.vista + ANTES) / CUBO / lado);
    const rx = Math.floor(x / lado), rz = Math.floor(z / lado);
    for (const t of trozos.values()) if (t.mallas) t.mallas.visible = false;
    for (let k = rz - alcance; k <= rz + alcance; k++) for (let i = rx - alcance; i <= rx + alcance; i++) {
      cubre(raiz, i, k);
      pintar(raiz, i, k);
    }
    // Primero lo que el jugador pisa; luego, de lejos a cerca, para que no haya huecos en el horizonte.
    const orden = new Map<Trozo, number>();
    for (const t of new Set(faltan)) {
      const l = ZONA << t.nivel;
      const d = Math.hypot(copiaCercana((t.tx + 0.5) * l, x, MUNDO.lado) - x, copiaCercana((t.tz + 0.5) * l, z, MUNDO.lado) - z);
      orden.set(t, t.nivel === 0 && d < 2 * ZONA ? d - 1e6 : d - t.nivel * 1e4);
    }
    pendientes = [...orden.keys()].sort((a, b) => orden.get(a)! - orden.get(b)!);

    // Bajo tierra solo se carga lo que rodea al jugador.
    hondas = [];
    const px = Math.floor(x / ZONA), py = Math.floor(y / ZONA), pz = Math.floor(z / ZONA);
    let hechas = 0, total = 0;
    for (let k = pz - RADIO_HONDO; k <= pz + RADIO_HONDO; k++) for (let i = px - RADIO_HONDO; i <= px + RADIO_HONDO; i++) {
      const t = buscar(0, i, k), junto = Math.abs(i - px) < 2 && Math.abs(k - pz) < 2;
      if (junto) { total++; if (t.mallas) hechas++; }
      if (!t.mallas) continue;
      for (let zy = py - 2; zy <= py + 1; zy++) {
        if (almacen.falta(Almacen.clave(i, k), zy) && !pidiendoZona.has(claveZona(t, zy))) hondas.push({ t, zy });
      }
    }
    preparado = Math.max(preparado, hechas / total);

    if (trozos.size > GUARDADOS) {
      const sobran = [...trozos].filter(([, t]) => t.visto < vuelta && (t.mallas || !t.pedido)).sort((a, b) => a[1].visto - b[1].visto);
      const conMalla = sobran.filter(([, t]) => t.mallas).length;
      let quitar = conMalla - GUARDADOS;
      for (const [clave, t] of sobran) if (!t.mallas || quitar-- > 0) soltar(clave, t);
    }
    repartir();
  }

  return {
    objeto, textura, estadoEn: almacen.estadoEn, nacimiento,
    get preparado() { return preparado; },
    actualizar(p) {
      if (fallo) throw fallo;
      const limite = performance.now() + MS_POR_IMAGEN;
      while (entregas.length && performance.now() < limite) recibir(entregas.shift()!);
      x = p.x / CUBO; y = p.y / CUBO; z = p.z / CUBO;
      const movido = !(Math.hypot(x - ultimaX, z - ultimaZ) < 8 && Math.abs(y - ultimaY) < 8);
      if (!movido && !cambio) return;
      ultimaX = x; ultimaY = y; ultimaZ = z; cambio = false;
      decidir();
    },
    hondura(p) {
      const cx = Math.floor(p.x / CUBO), cz = Math.floor(p.z / CUBO);
      return Math.min(1, Math.max(0, (almacen.sueloMinimo(cx, cz) - p.y / CUBO - 8) / 12));
    },
    datos: () => ({
      'Zonas en memoria': almacen.zonas,
      'Trozos a la vista': objeto.children.filter((g) => g.visible).length,
      'Huecos sin tapar': huecos,
      'Por cargar': pendientes.length + encargados.size,
      'Generar un trozo': `${msTrozo.toFixed(0)} ms`,
    }),
  };
}
