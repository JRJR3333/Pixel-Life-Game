// Reglas de la materia: lo que cae, corre, arde, se hiela y rebrota. Miran las fichas, nunca el nombre de un bloque.
// Cada regla tiene un tope por paso; lo que sobra espera al siguiente.
import { CUBO, type Celda, type Entorno, type Materia, type Punto, type Truco } from '../comun/puerta.ts';
import { ARBOL, CAIDAS, CLIMA, FUEGO, LENTO, LIQUIDOS, PASO, TEMPERATURA, TRUCOS } from './ajustes.ts';
import { VUELO } from './arboles.ts';
import { aireA, lluviaEn } from './clima.ts';
import { AIRE, BLOQUES, MATERIA, numeroDeBloque } from './fichas.ts';
import { GeneradorTerreno } from './generador.ts';
import { ALTO, dentro, LADO } from './medidas.ts';
import { SITIOS } from './sitios.ts';

interface Llama { quedan: number; contagia: number; salto: number; deja: number; foco: { quemados: number } }

const FUEGO_N = numeroDeBloque('fuego');
/** Bloque de cada líquido con cada nivel. */
const CON_NIVEL = new Map<number, number[]>();
MATERIA.forEach((m, n) => {
  if (!m.liquido) return;
  if (!CON_NIVEL.has(m.liquido)) CON_NIVEL.set(m.liquido, [AIRE]);
  CON_NIVEL.get(m.liquido)![m.nivel] = n;
});
const LADOS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const SEIS = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]] as const;
const TODOS: (readonly [number, number, number])[] = [];
for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) if (x || y || z) TODOS.push([x, y, z]);

// Un cubo como un solo número; de menor a mayor van de abajo arriba.
const clave = (x: number, y: number, z: number) => dentro(x) + LADO * (dentro(z) + LADO * y);
const xDe = (k: number) => k % LADO, zDe = (k: number) => Math.floor(k / LADO) % LADO, yDe = (k: number) => Math.floor(k / (LADO * LADO));

/** Lo que está a medias, para seguir al volver a la partida. Los bloques van por su id. */
interface Guardado {
  llamas: [clave: number, quedan: number, salto: number, deja: string][];
  flojos: number[]; arboles: number[]; copas: number[]; derribo: number[];
  corrientes: [liquido: string, claves: number[]][];
}

/** `dado` se cambia en las pruebas. */
export function crearMateria(entorno: Entorno, guardado: unknown, dado: () => number = Math.random): Materia {
  const { cubos, sucesos, reloj, jugador } = entorno;
  const flojos = new Set<number>(), cayendo = new Set<number>(), arboles = new Set<number>();
  /** Hojas que han perdido algo al lado: hay que ver si siguen unidas a alguna madera. */
  const copas = new Set<number>();
  /** Madera y hojas que llegaban a una zona sin cargar: se miran al volver. */
  const arbolesLejos = new Set<number>(), copasLejos = new Set<number>();
  /** Por cada líquido, los cubos que hay que volver a mirar. */
  const corrientes = new Map([...CON_NIVEL.keys()].map((l) => [l, new Set<number>()]));
  const llamas = new Map<number, Llama>();
  /** Cubos de zonas que no están cargadas: se miran al volver. */
  const lejos = new Map<number, Set<number>>();
  /** Lo que ha cambiado en este paso: se entrega junto, para dibujarlo una vez. */
  const cambios = new Map<number, number>();
  let derribo: number[] = [], pasos = 0, sobra = 0, entregando = false, ms = 0;

  /** Lo elegido en los ajustes de desarrollador. No se guarda. */
  const puesto: { clima: 'automatico' | keyof typeof TRUCOS.lluvia; temperatura: 'normal' | 'helada' | 'calor' } = { clima: 'automatico', temperatura: 'normal' };
  /** Hacia dónde anda el jugador, para poner cosas delante, y las fuentes puestas a mano, para quitarlas. */
  let haciaX = 0, haciaZ = -1, antesX = jugador.x, antesZ = jugador.z;
  const fuentes = new Set<number>();

  const en = (x: number, y: number, z: number) => (cambios.size ? cambios.get(clave(x, y, z)) : undefined) ?? cubos.bloqueEn(x, y, z);
  /** Lo que no está cargado cuenta como sólido. */
  const hueco = (n: number) => n >= 0 && !MATERIA[n].solido;

  function poner(x: number, y: number, z: number, n: number): boolean {
    const antes = en(x, y, z);
    if (antes < 0 || antes === n || y <= 0 || y >= ALTO) return false;
    cambios.set(clave(x, y, z), n);
    avisar(x, y, z, antes);
    return true;
  }

  function entregar() {
    if (!cambios.size) return;
    const lista = [...cambios].map(([k, bloque]) => ({ x: xDe(k), y: yDe(k), z: zDe(k), bloque }));
    entregando = true;
    try { cubos.ponerVarios(lista); } finally { entregando = false; cambios.clear(); }
  }

  /** Centro de un cubo, en metros. */
  const centro = (x: number, y: number, z: number): Punto => ({ x: (x + 0.5) * CUBO, y: (y + 0.5) * CUBO, z: (z + 0.5) * CUBO });

  /** Apunta en cada regla los cubos a los que puede afectar un cambio. */
  function avisar(x: number, y: number, z: number, antes: number) {
    const ahora = Math.max(AIRE, en(x, y, z)), k = clave(x, y, z);
    const eraLiquido = !!(MATERIA[antes]?.liquido || MATERIA[ahora].liquido);
    let liquidoCerca = eraLiquido;
    if (MATERIA[ahora].apoyo !== null) flojos.add(k);
    for (const [a, b, c] of SEIS) {
      const nx = x + a, ny = y + b, nz = z + c, n = en(nx, ny, nz);
      if (n < 0 || ny <= 0) continue;
      const m = MATERIA[n];
      if (m.apoyo !== null) flojos.add(clave(nx, ny, nz));
      if (m.liquido) liquidoCerca = true;
      if (m.liquido || (eraLiquido && !m.solido)) revisar(clave(nx, ny, nz));
      // Si pierde el suelo, el líquido de encima deja de extenderse.
      if (b === 1 && m.liquido) for (const [dx, dz] of LADOS) revisar(clave(nx + dx, ny, nz + dz));
    }
    if (liquidoCerca && !MATERIA[ahora].solido) revisar(k);
    if (MATERIA[ahora].solido || !MATERIA[Math.max(AIRE, antes)].solido) return;
    for (const [a, b, c] of TODOS) {
      const n = en(x + a, y + b, z + c);
      if (n > 0 && MATERIA[n].arbol) (MATERIA[n].arbol === 'madera' ? arboles : copas).add(clave(x + a, y + b, z + c));
    }
  }
  const revisar = (k: number) => { for (const c of corrientes.values()) c.add(k); };

  // --- Caídas

  /** ¿Se sujeta un cubo que no tiene nada debajo? */
  function sujeto(x: number, y: number, z: number, apoyo: number): boolean {
    let borde = [[x, z]];
    const vistos = new Set([clave(x, y, z)]);
    for (let paso = 0; paso < apoyo; paso++) {
      const otro: number[][] = [];
      for (const [a, c] of borde) for (const [dx, dz] of LADOS) {
        const nx = a + dx, nz = c + dz, k = clave(nx, y, nz);
        if (vistos.has(k)) continue;
        vistos.add(k);
        const n = en(nx, y, nz);
        if (n < 0) return true;
        if (!MATERIA[n].solido || cayendo.has(k)) continue;
        if (MATERIA[n].apoyo === null || !hueco(en(nx, y - 1, nz))) return true;
        otro.push([nx, nz]);
      }
      borde = otro;
    }
    return false;
  }

  function caer() {
    for (const k of [...flojos].sort((a, b) => a - b)) {
      if (cayendo.size >= CAIDAS.maximo) break;
      flojos.delete(k);
      const x = xDe(k), y = yDe(k), z = zDe(k), n = en(x, y, z);
      if (n <= 0) continue;
      const { apoyo } = MATERIA[n];
      if (apoyo !== null && hueco(en(x, y - 1, z)) && !sujeto(x, y, z, apoyo)) cayendo.add(k);
    }
    for (const k of [...cayendo].sort((a, b) => a - b)) {
      cayendo.delete(k);
      const x = xDe(k), y = yDe(k), z = zDe(k), n = en(x, y, z);
      if (n <= 0 || MATERIA[n].apoyo === null) continue;
      let hasta = y;
      while (hasta > 1 && y - hasta < CAIDAS.porPaso && hueco(en(x, hasta - 1, z))) hasta--;
      if (hasta === y || !poner(x, hasta, z, n)) continue;
      poner(x, y, z, AIRE);
      if (hueco(en(x, hasta - 1, z))) { flojos.delete(clave(x, hasta, z)); cayendo.add(clave(x, hasta, z)); }
    }
  }

  // --- Agua y lava

  function correr(liquido: number, tope: number): number {
    const cola = corrientes.get(liquido)!, niveles = CON_NIVEL.get(liquido)!, quieto = MATERIA[liquido];
    let hechos = 0;
    const turno: number[] = [];
    for (const k of cola) { if (turno.length >= tope) break; turno.push(k); }
    for (const k of turno) {
      cola.delete(k);
      hechos++;
      const x = xDe(k), y = yDe(k), z = zDe(k), n = en(x, y, z);
      if (n < 0) { apartar(liquido, k); continue; }
      const m = MATERIA[n];
      if (m.solido || (m.liquido && m.liquido !== liquido)) continue;
      if (m.mojado && seMoja(x, y, z)) {
        poner(x, y, z, m.mojado);
        sucesos.emitir('particulas', { tipo: 'gas', en: centro(x, y + 1, z), cuantas: 4 });
        continue;
      }
      if (n === liquido) continue;
      // El nivel sale solo de los vecinos: de arriba llega entero y de lado, uno menos.
      const arriba = en(x, y + 1, z);
      let nivel = arriba > 0 && MATERIA[arriba].liquido === liquido ? Math.min(MATERIA[arriba].nivel, quieto.nivel - 1) : 0, quietos = 0;
      for (const [dx, dz] of LADOS) {
        const v = en(x + dx, y, z + dz);
        if (v <= 0 || MATERIA[v].liquido !== liquido) continue;
        if (v === liquido) quietos++;
        // Lo que cae no se extiende hasta tocar suelo; lo quieto se apoya también en lo quieto.
        const b = en(x + dx, y - 1, z + dz);
        if (b >= 0 && !MATERIA[b].solido && !(v === liquido && b === liquido)) continue;
        nivel = Math.max(nivel, MATERIA[v].nivel - 1);
      }
      if (quieto.renace && quietos >= 2) {
        const b = en(x, y - 1, z);
        if (b === liquido || (b > 0 && MATERIA[b].solido)) nivel = quieto.nivel;
      }
      const debe = niveles[nivel];
      if (debe !== (m.liquido ? n : AIRE)) poner(x, y, z, debe);
      if (debe && MATERIA[debe].moja) mojar({ x, y, z });
    }
    return hechos;
  }

  const seMoja = (x: number, y: number, z: number) => SEIS.some(([a, b, c]) => { const n = en(x + a, y + b, z + c); return n > 0 && MATERIA[n].moja; });

  function apartar(liquido: number, k: number) {
    let s = lejos.get(liquido);
    if (!s) lejos.set(liquido, s = new Set());
    if (s.size < 5000) s.add(k);
  }

  // --- Fuego

  function prender(x: number, y: number, z: number, salto: number, foco: Llama['foco']): boolean {
    const n = en(x, y, z);
    if (n <= 0 || !MATERIA[n].arde || llamas.size >= FUEGO.maximo || foco.quemados >= FUEGO.maximo) return false;
    // Hace falta aire, y con agua al lado no prende.
    if (seMoja(x, y, z) || !SEIS.some(([a, b, c]) => { const v = en(x + a, y + b, z + c); return v >= 0 && !MATERIA[v].solido; })) return false;
    if (!poner(x, y, z, FUEGO_N)) return false;
    foco.quemados++;
    const dura = FUEGO.dura + dado() * FUEGO.masAzar;
    llamas.set(clave(x, y, z), { quedan: dura, contagia: dura * (0.3 + dado() * 0.5), salto, deja: MATERIA[n].quemado, foco });
    return true;
  }

  function arder(segundos: number) {
    let humos = 0;
    for (const [k, l] of [...llamas]) {
      const x = xDe(k), y = yDe(k), z = zDe(k), n = en(x, y, z);
      if (n < 0) continue;
      if (n !== FUEGO_N) { llamas.delete(k); continue; }
      l.quedan -= segundos;
      if (l.quedan <= 0 || seMoja(x, y, z)) { llamas.delete(k); poner(x, y, z, l.deja); continue; }
      if (humos < FUEGO.conHumo && dado() < FUEGO.humo * segundos) {
        humos++;
        sucesos.emitir('particulas', { tipo: 'humo', en: centro(x, y + 1, z), cuantas: 1 });
      }
      if (l.contagia <= 0 || (l.contagia -= segundos) > 0) continue;
      contagiar(x, y, z, l.salto, l.foco);
    }
  }

  /** Una sola vez por cubo que arde: cada vecino puede prender, con menos probabilidad en cada salto. */
  function contagiar(x: number, y: number, z: number, salto: number, foco: Llama['foco']) {
    const freno = (1 - salto / FUEGO.saltos) * (1 - foco.quemados / FUEGO.maximo) * (1 - clima.lluvia * CLIMA.frenaFuego);
    for (const [a, b, c] of TODOS) {
      const v = en(x + a, y + b, z + c);
      if (v <= 0) continue;
      if (MATERIA[v].fundido) poner(x + a, y + b, z + c, MATERIA[v].fundido);
      else if (MATERIA[v].arde && dado() < MATERIA[v].arde * freno) prender(x + a, y + b, z + c, salto + 1, foco);
    }
  }

  // --- Árboles

  /** Recorre la madera unida a este cubo. Si no toca el suelo, se derrumba con sus hojas. Devuelve si ha habido que recorrer algo. */
  function talar(k0: number): boolean {
    const inicio = en(xDe(k0), yDe(k0), zDe(k0));
    if (inicio <= 0 || MATERIA[inicio].arbol !== 'madera') return false;
    const madera = new Set([k0]);
    // Todo lo recorrido comparte la suerte del primero.
    const seSujeta = () => { for (const k of madera) arboles.delete(k); return true; };
    for (const k of madera) {
      const x = xDe(k), y = yDe(k), z = zDe(k);
      for (const [a, b, c] of TODOS) {
        const n = en(x + a, y + b, z + c);
        if (n < 0) { arbolesLejos.add(k0); return true; }
        if (!MATERIA[n].solido) continue;
        if (MATERIA[n].arbol === 'madera') madera.add(clave(x + a, y + b, z + c));
        else if (!MATERIA[n].arbol && Math.abs(a) + Math.abs(b) + Math.abs(c) === 1) return seSujeta(); // se apoya en algo
      }
      if (madera.size > ARBOL.madera) return seSujeta();
    }
    for (const k of madera) arboles.delete(k);
    const cuenta = new Map<number, number>();
    for (const k of madera) { const n = en(xDe(k), yDe(k), zDe(k)); cuenta.set(n, (cuenta.get(n) ?? 0) + 1); }
    for (const [n, cuantos] of cuenta) { const { suelta } = BLOQUES[n]; if (suelta) sucesos.emitir('cae', { id: suelta, cantidad: cuantos, en: centro(xDe(k0), yDe(k0), zDe(k0)) }); }

    // Cada hoja es de la madera que tenga más cerca: las del árbol de al lado se quedan.
    const suya = new Map<number, number>(), ajena = new Map<number, number>(), otra = new Set<number>();
    const extender = (desde: Iterable<number>, cerca: Map<number, number>, alVer: (n: number, k: number) => boolean) => {
      let borde = [...desde];
      for (let d = 1; borde.length && cerca.size < ARBOL.hojas; d++) {
        const sig: number[] = [];
        for (const k of borde) for (const [a, b, c] of SEIS) {
          const x = xDe(k) + a, y = yDe(k) + b, z = zDe(k) + c, v = clave(x, y, z), n = en(x, y, z);
          if (n <= 0 || cerca.has(v) || !alVer(n, v)) continue;
          cerca.set(v, d); sig.push(v);
        }
        borde = sig;
      }
    };
    extender(madera, suya, (n, k) => {
      if (MATERIA[n].arbol === 'madera' && !madera.has(k)) otra.add(k);
      return MATERIA[n].arbol === 'hojas';
    });
    extender(otra, ajena, (_, k) => suya.has(k));
    const caen = [...madera];
    for (const [k, d] of suya) if (d <= (ajena.get(k) ?? Infinity)) caen.push(k);
    derribo = derribo.concat(caen.sort((a, b) => a - b));
    // Alguna masa de la copa puede no tocar al resto: se repasa todo lo que hay alrededor de la madera.
    const x0 = xDe(k0), z0 = zDe(k0);
    let abajo: number = ALTO, arriba = 0;
    for (const k of madera) { abajo = Math.min(abajo, yDe(k)); arriba = Math.max(arriba, yDe(k)); }
    for (let y = abajo; y <= arriba + ARBOL.sobra; y++) for (let c = -VUELO; c <= VUELO; c++) for (let b = -VUELO; b <= VUELO; b++) {
      const n = en(x0 + b, y, z0 + c), k = clave(x0 + b, y, z0 + c);
      if (n > 0 && MATERIA[n].arbol === 'hojas' && !suya.has(k)) copas.add(k);
    }
    return true;
  }

  /** Sigue las hojas unidas a esta, también en diagonal. Si ninguna toca madera, caen todas. Devuelve cuántas ha mirado. */
  function repasarCopa(k0: number): number {
    copas.delete(k0);
    const inicio = en(xDe(k0), yDe(k0), zDe(k0));
    if (inicio <= 0 || MATERIA[inicio].arbol !== 'hojas') return 1;
    const hojas = new Set([k0]);
    let sujetas = false;
    seguir: for (const k of hojas) {
      const x = xDe(k), y = yDe(k), z = zDe(k);
      for (const [a, b, c] of TODOS) {
        const n = en(x + a, y + b, z + c);
        if (n < 0) copasLejos.add(k0);
        if (n < 0 || MATERIA[n].arbol === 'madera') { sujetas = true; break seguir; }
        if (MATERIA[n].arbol === 'hojas') hojas.add(clave(x + a, y + b, z + c));
      }
    }
    for (const k of hojas) copas.delete(k);
    if (!sujetas) derribo = derribo.concat([...hojas].sort((a, b) => a - b));
    return hojas.size;
  }

  function derribar() {
    const ahora = derribo.splice(0, ARBOL.porPaso);
    for (const k of ahora) {
      const n = en(xDe(k), yDe(k), zDe(k));
      if (n > 0 && MATERIA[n].arbol) poner(xDe(k), yDe(k), zDe(k), AIRE);
    }
  }

  // --- Hielo y hierba

  function lento() {
    const alAzar = () => Math.floor((dado() * 2 - 1) * LENTO.lejos);
    const px = Math.floor(jugador.x / CUBO), py = Math.floor(jugador.y / CUBO), pz = Math.floor(jugador.z / CUBO);
    for (let i = 0; i < LENTO.columnas * PASO; i++) {
      const x = px + alAzar(), z = pz + alAzar();
      let y = Math.min(ALTO - 1, py + LENTO.alto);
      if (en(x, y, z) !== AIRE) continue;
      while (y > py - LENTO.alto && y > 1 && en(x, y, z) === AIRE) y--;
      const n = en(x, y, z);
      if (n <= 0) continue;
      const m = MATERIA[n];
      if (m.helado && grados(x, y, z) <= 0) poner(x, y, z, m.helado);
      else if (m.fundido && grados(x, y, z) > 0) poner(x, y, z, m.fundido);
      else if (m.brota && dado() < LENTO.brota && TODOS.some(([a, b, c]) => en(x + a, y + b, z + c) === m.brota)) poner(x, y, z, m.brota);
    }
  }

  function grados(x: number, y: number, z: number): number {
    const r = TEMPERATURA.alcance;
    let calor = 0;
    for (let b = -r + 1; b < r; b++) for (let c = -r + 1; c < r; c++) for (let a = -r + 1; a < r; a++) {
      const n = en(x + a, y + b, z + c);
      if (n > 0 && MATERIA[n].calor) calor = Math.max(calor, MATERIA[n].calor * (1 - Math.sqrt(a * a + b * b + c * c) / r));
    }
    const aire = aireA(y, reloj.luz, clima.lluvia);
    return (puesto.temperatura === 'helada' ? Math.min(aire, TRUCOS.helada) : puesto.temperatura === 'calor' ? Math.max(aire, TRUCOS.calor) : aire) + calor;
  }

  function paso() {
    pasos++;
    caer();
    let quedan = LIQUIDOS.porPaso;
    for (const l of corrientes.keys()) {
      // Lo que quema al tocar va más despacio que lo que moja.
      const cada = MATERIA[l].moja ? LIQUIDOS.agua : LIQUIDOS.lava;
      if (pasos % cada === 0) quedan -= correr(l, Math.min(quedan, LIQUIDOS.porPaso / 2));
    }
    arder(PASO);
    if (derribo.length) derribar();
    else if (arboles.size) {
      for (const k of arboles) { arboles.delete(k); if (talar(k)) break; }
    }
    else for (let miradas = 0; copas.size && !derribo.length && miradas < ARBOL.repaso;) { const [k] = copas; miradas += repasarCopa(k); }
    lento();
    if (pasos % 50 === 0) {
      for (const [l, s] of lejos) for (const k of s) corrientes.get(l)!.add(k);
      lejos.clear();
      for (const k of arbolesLejos) arboles.add(k);
      for (const k of copasLejos) copas.add(k);
      arbolesLejos.clear(); copasLejos.clear();
    }
  }

  /** Los cubos que se mojan sin ser líquido, como una hoguera. */
  function mojar({ x, y, z }: Celda) {
    for (const [a, b, c] of SEIS) {
      const n = en(x + a, y + b, z + c);
      if (n > 0 && MATERIA[n].solido && MATERIA[n].mojado && !llamas.has(clave(x + a, y + b, z + c))) poner(x + a, y + b, z + c, MATERIA[n].mojado);
    }
  }

  const clima = {
    get lluvia() { return puesto.clima !== 'automatico' ? TRUCOS.lluvia[puesto.clima] : lluviaEn(reloj.segundos, entorno.semilla); },
    temperaturaEn: (p: Punto) => grados(Math.floor(p.x / CUBO), Math.floor(p.y / CUBO), Math.floor(p.z / CUBO)),
  };

  // --- Ajustes de desarrollador

  function rumbo() {
    const dx = jugador.x - antesX, dz = jugador.z - antesZ, d = Math.sqrt(dx * dx + dz * dz);
    if (d < 0.25) return;
    if (d < 5) { haciaX = dx / d; haciaZ = dz / d; } // más es un salto de un sitio a otro
    antesX = jugador.x; antesZ = jugador.z;
  }

  /** Primer hueco sobre el suelo delante del jugador, o donde lo haya más cerca de ahí. */
  function delante(alto: number): Celda | null {
    const x0 = Math.floor(jugador.x / CUBO + haciaX * TRUCOS.delante), z0 = Math.floor(jugador.z / CUBO + haciaZ * TRUCOS.delante);
    for (let r = 0; r <= 8; r++) for (let c = -r; c <= r; c++) for (let a = -r; a <= r; a++) {
      if (Math.max(Math.abs(a), Math.abs(c)) !== r) continue;
      const x = x0 + a, z = z0 + c, y = entorno.sueloEn(x, z);
      let libre = true;
      for (let h = 0; h < alto && libre; h++) for (let k = 0; k < 4; k++) if (en(x + (k & 1), y + h, z + (k >> 1)) !== AIRE) { libre = false; break; }
      if (libre) return { x, y, z };
    }
    return null;
  }

  function ponerDelante(que: string): string {
    const p = delante(que === 'arena' ? 16 : 2);
    if (!p) return 'No hay sitio delante: prueba en un claro.';
    const { x, y, z } = p;
    if (que === 'arena') {
      for (let h = 8; h < 16; h++) for (let k = 0; k < 4; k++) poner(x + (k & 1), y + h, z + (k >> 1), numeroDeBloque('arena'));
    } else if (que === 'fuego') {
      // Si el suelo no arde, se ponen unas ramas.
      const foco = { quemados: 0 };
      if (!prender(x, y - 1, z, 0, foco)) {
        for (let k = 0; k < 4; k++) poner(x + (k & 1), y, z + (k >> 1), numeroDeBloque('ramas'));
        if (!prender(x, y, z, 0, foco)) { entregar(); return 'Aquí no puede arder: hay agua al lado.'; }
      }
    } else {
      poner(x, y, z, numeroDeBloque(que));
      fuentes.add(clave(x, y, z));
    }
    entregar();
    return 'Puesto a unos 4 metros.';
  }

  function apagar(): string {
    const cuantos = llamas.size;
    cubos.ponerVarios([...llamas].map(([k, l]) => ({ x: xDe(k), y: yDe(k), z: zDe(k), bloque: l.deja })));
    llamas.clear();
    return cuantos ? `Apagados ${cuantos} cubos.` : 'No hay nada ardiendo.';
  }

  function secar(): string {
    const cuantas = fuentes.size;
    cubos.ponerVarios([...fuentes].map((k) => ({ x: xDe(k), y: yDe(k), z: zDe(k), bloque: AIRE })));
    fuentes.clear();
    return cuantas ? 'Quitadas. Lo que corre se seca en unos segundos.' : 'No has puesto agua ni lava desde que abriste el juego.';
  }

  let generador: GeneradorTerreno | null = null; // solo si se busca un sitio
  const trucos: readonly Truco[] = [
    {
      id: 'clima', grupo: 'Clima', nombre: 'Tiempo',
      opciones: [{ id: 'automatico', nombre: 'Automático' }, { id: 'despejado', nombre: 'Despejado' }, { id: 'lluvia', nombre: 'Lluvia' }, { id: 'tormenta', nombre: 'Tormenta' }],
      elegida: () => puesto.clima,
      usar(o) { if (o === 'automatico' || (o && Object.hasOwn(TRUCOS.lluvia, o))) puesto.clima = o as typeof puesto.clima; },
    },
    {
      id: 'temperatura', grupo: 'Clima', nombre: 'Temperatura',
      opciones: [{ id: 'normal', nombre: 'Normal' }, { id: 'helada', nombre: 'Helada' }, { id: 'calor', nombre: 'Calor' }],
      elegida: () => puesto.temperatura,
      usar(o) { if (o === 'normal' || o === 'helada' || o === 'calor') puesto.temperatura = o; },
    },
    {
      id: 'poner_delante', grupo: 'Mundo', nombre: 'Poner delante',
      opciones: [{ id: 'agua', nombre: 'Agua' }, { id: 'lava', nombre: 'Lava' }, { id: 'fuego', nombre: 'Fuego' }, { id: 'arena', nombre: 'Arena' }],
      usar(o) { if (o && this.opciones!.some((q) => q.id === o)) return ponerDelante(o); },
    },
    {
      id: 'ir_a', grupo: 'Lugar', nombre: 'Ir a',
      opciones: Object.entries(SITIOS).map(([id, { nombre }]) => ({ id, nombre })),
      usar(o) {
        if (!o || !Object.hasOwn(SITIOS, o)) return;
        generador ??= new GeneradorTerreno(entorno.semilla);
        const p = SITIOS[o].buscar(generador, Math.floor(jugador.x / CUBO), Math.floor(jugador.z / CUBO));
        if (!p) return 'En este mundo no hay ninguno.';
        sucesos.emitir('llevar', { en: { x: (p.x + 0.5) * CUBO, y: p.y * CUBO, z: (p.z + 0.5) * CUBO } });
      },
    },
    { id: 'apagar_fuegos', grupo: 'Mundo', nombre: 'Apagar todos los fuegos', usar: apagar },
    { id: 'quitar_fuentes', grupo: 'Mundo', nombre: 'Quitar el agua y la lava puestas', usar: secar },
  ];

  sucesos.escuchar('cubo', (c) => { if (!entregando) avisar(c.x, c.y, c.z, c.antes); });
  if (guardado) cargar(guardado as Partial<Guardado>);

  function cargar(g: Partial<Guardado>) {
    const foco = { quemados: g.llamas?.length ?? 0 };
    for (const [k, quedan, salto, deja] of g.llamas ?? []) {
      const n = BLOQUES.findIndex((b) => b.id === deja);
      llamas.set(k, { quedan, contagia: quedan / 2, salto, deja: Math.max(AIRE, n), foco });
    }
    for (const k of g.flojos ?? []) flojos.add(k);
    for (const k of g.arboles ?? []) arboles.add(k);
    for (const k of g.copas ?? []) copas.add(k);
    derribo = [...g.derribo ?? []];
    for (const [id, ks] of g.corrientes ?? []) {
      const cola = corrientes.get(BLOQUES.findIndex((b) => b.id === id));
      for (const k of ks) cola?.add(k);
    }
  }

  return {
    clima,
    avanzar(segundos) {
      sobra = Math.min(sobra + segundos, PASO * 2);
      if (sobra < PASO) return;
      sobra -= PASO;
      rumbo();
      const antes = performance.now();
      paso();
      entregar();
      ms += (performance.now() - antes - ms) * 0.1;
    },
    encender(x, y, z) {
      // Vale apuntar al cubo o al hueco que tiene encima.
      const abajo = en(x, y, z) === AIRE ? y - 1 : y, si = prender(x, abajo, z, 0, { quemados: 0 });
      entregar();
      return si;
    },
    trucos: () => trucos,
    guardar: (): Guardado => ({
      llamas: [...llamas].map(([k, l]) => [k, l.quedan, l.salto, BLOQUES[l.deja].id]),
      flojos: [...flojos, ...cayendo], arboles: [...arboles, ...arbolesLejos], copas: [...copas, ...copasLejos], derribo,
      corrientes: [...corrientes].map(([l, s]) => [BLOQUES[l].id, [...s, ...(lejos.get(l) ?? [])]]),
    }),
    datos: () => {
      let agua = 0;
      for (const s of corrientes.values()) agua += s.size;
      return { 'Reglas del mundo': `${ms.toFixed(1)} ms por paso`, 'Cubos en marcha': flojos.size + cayendo.size + agua + llamas.size + arboles.size + copas.size + derribo.length };
    },
  };
}
