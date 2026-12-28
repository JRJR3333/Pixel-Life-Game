// Terreno a partir de la semilla. Cada cubo sale igual se pida como se pida y desde cualquier hilo.
import type { Generador, Punto } from '../comun/puerta.ts';
import { ARBOLES, CUEVAS, TERRENO } from './ajustes.ts';
import { type Arbol, bloqueDeArbol, crearArbol, VUELO } from './arboles.ts';
import { AIRE, numeroDeBloque } from './fichas.ts';
import { dentro, LADO, MAR } from './medidas.ts';
import { type Llano, Relieve } from './relieve.ts';
import { azar, crearRuido3, crearRuidos, numeroDe, suave } from './ruido.ts';

const HIERBA = numeroDeBloque('hierba'), TIERRA = numeroDeBloque('tierra'), ARENA = numeroDeBloque('arena');
const GRAVA = numeroDeBloque('grava'), NIEVE = numeroDeBloque('nieve'), FONDO = numeroDeBloque('roca_fondo');
const AGUA = numeroDeBloque('agua'), LAVA = numeroDeBloque('lava');
const PIEDRA = numeroDeBloque('piedra'), CLARA = numeroDeBloque('piedra_clara'), OSCURA = numeroDeBloque('piedra_oscura');
/** Franjas de la roca, de abajo arriba; se repiten. */
const FRANJAS = [PIEDRA, PIEDRA, OSCURA, PIEDRA, CLARA, PIEDRA, PIEDRA, CLARA, OSCURA, PIEDRA, PIEDRA, CLARA];
const ALTO_FRANJA = 5;

/** Columnas de una planta de lado × lado; índice x + lado * z. Sin contar cuevas ni árboles. */
interface Columnas {
  altura: Int16Array;
  /** Primer cubo libre por encima del agua; si no pasa de `altura`, no hay agua. */
  nivel: Int16Array;
  arriba: Uint8Array;
  /** Cuánto suben o bajan las franjas de roca. */
  franja: Int16Array;
  /** 1 donde una cueva puede salir a la superficie. */
  boca: Uint8Array;
  max: number;
}

const RUIDOS = { // nombre: [paso, sal]
  franja: [8, 50], franjaFina: [5, 51], boca: [8, 52], borde: [5, 53], bosque: [9, 71], claros: [7, 72],
} as const;
const REJA = 4; // las cuevas se calculan cada 4 cubos y se rellenan entre medias
const MAX_PLANTAS = 48;

export class GeneradorTerreno implements Generador {
  readonly semilla: number;
  private readonly forma: Relieve;
  private readonly ruido;
  private readonly plantas = new Map<string, Columnas>();
  private readonly bosque = new Map<number, Arbol | null>();
  private readonly cuevas: Cuevas;

  constructor(semilla: string) {
    this.semilla = numeroDe(semilla);
    this.forma = new Relieve(this.semilla);
    this.ruido = crearRuidos(RUIDOS, this.semilla);
    this.cuevas = new Cuevas(this.semilla);
  }

  /** Centros de los llanos reservados para los poblados. */
  get llanos(): readonly Llano[] { return this.forma.llanos; }

  rellenar(x0: number, y0: number, z0: number, lado: number, salida: Uint16Array): void {
    salida.fill(AIRE, 0, lado ** 3);
    const c = this.planta(x0, z0, lado), capa = lado * lado;
    if (y0 < c.max) {
      const hayCuevas = this.cuevas.preparar(x0, y0, z0, lado);
      for (let z = 0, i = 0; z < lado; z++) for (let x = 0; x < lado; x++, i++) {
        const h = c.altura[i], hasta = Math.min(lado, Math.max(h, c.nivel[i]) - y0);
        for (let y = 0; y < hasta; y++) {
          const alto = y0 + y;
          let b = alto >= h ? AGUA : this.suelo(c, i, alto);
          if (hayCuevas && alto < h && this.cabeCueva(c, i, alto) && this.cuevas.hueco(x, y, z, alto)) b = dentroDeCueva(alto);
          salida[i + capa * y] = b;
        }
      }
    }
    for (const a of this.arboles(x0, z0, x0 + lado, z0 + lado)) {
      const ax = Math.max(0, a.x - a.radio - x0), bx = Math.min(lado - 1, a.x + a.radio - x0);
      const az = Math.max(0, a.z - a.radio - z0), bz = Math.min(lado - 1, a.z + a.radio - z0);
      const by = Math.min(lado, a.cima - y0);
      for (let y = Math.max(0, a.y - y0); y < by; y++) for (let z = az; z <= bz; z++) for (let x = ax; x <= bx; x++) {
        const b = bloqueDeArbol(a, x0 + x - a.x, y0 + y - a.y, z0 + z - a.z);
        if (b === AIRE) continue;
        const i = x + lado * z + capa * y;
        // Donde se tocan dos copas gana el número más bajo: así da igual el orden, y el tronco va antes que las hojas.
        if (salida[i] === AIRE || (DE_ARBOL.has(salida[i]) && b < salida[i])) salida[i] = b;
      }
    }
  }

  relieve(x0: number, z0: number, paso: number, lado: number, conArboles: boolean,
    alturas: Int16Array, bloques: Uint16Array, agua: Int16Array): void {
    // Los trozos piden lo mismo dos veces aquí y otra en `rellenar`.
    const c = paso === 1 && lado > 2 ? this.planta(x0, z0, lado) : this.columnas(x0, z0, paso, lado);
    for (let k = 0, i = 0; k < lado; k++) for (let j = 0; j < lado; j++, i++) {
      let h = c.altura[i], b: number = c.arriba[i];
      agua[i] = c.nivel[i] > h ? c.nivel[i] : 0;
      if (c.boca[i]) {
        // Donde una cueva sale a la superficie, lo de arriba es el suelo de la cueva.
        const x = x0 + j * paso, z = z0 + k * paso;
        while (h > 3 && this.cabeCueva(c, i, h - 1) && this.cuevas.huecoEn(x, h - 1, z)) h--;
        if (h < c.altura[i]) b = this.suelo(c, i, h - 1);
      }
      alturas[i] = h;
      bloques[i] = b;
    }
    if (!conArboles) return;
    const fin = (lado - 1) * paso + 1;
    for (const a of this.arboles(x0, z0, x0 + fin, z0 + fin)) {
      const j0 = Math.max(0, Math.ceil((a.x - a.radio - x0) / paso)), j1 = Math.min(lado - 1, Math.floor((a.x + a.radio - x0) / paso));
      const k0 = Math.max(0, Math.ceil((a.z - a.radio - z0) / paso)), k1 = Math.min(lado - 1, Math.floor((a.z + a.radio - z0) / paso));
      for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) {
        const i = j + lado * k;
        for (let y = a.cima - 1; y >= alturas[i] - 1 && y >= a.y; y--) {
          const b = bloqueDeArbol(a, x0 + j * paso - a.x, y - a.y, z0 + k * paso - a.z);
          if (b === AIRE) continue;
          // El mismo desempate que en rellenar.
          if (y >= alturas[i] || (DE_ARBOL.has(bloques[i]) && b < bloques[i])) { alturas[i] = y + 1; bloques[i] = b; }
          break;
        }
      }
    }
  }

  nacimiento(): Punto {
    const { x: cx, z: cz } = this.forma.llanos[0], lado = 17, medio = 8;
    const alturas = new Int16Array(lado * lado), bloques = new Uint16Array(lado * lado), agua = new Int16Array(lado * lado);
    for (let r = 0; r < LADO / 2; r += 16) {
      for (let k = -r; k <= r; k += 16) for (let i = -r; i <= r; i += Math.abs(k) === r ? 16 : 2 * r) {
        this.relieve(cx + i - medio, cz + k - medio, 1, lado, true, alturas, bloques, agua);
        const h = alturas[medio + lado * medio];
        if (bloques.every((b) => b === HIERBA) && alturas.every((a) => Math.abs(a - h) <= 2))
          return { x: dentro(cx + i), y: h, z: dentro(cz + k) };
      }
    }
    throw new Error('No hay sitio donde empezar en este mundo');
  }

  /** Altura del suelo y del agua de una columna, sin cuevas: mucho más barato que `relieve`. */
  columna(x: number, z: number): { h: number; agua: number } {
    const h = this.forma.altura(x, z);
    return { h, agua: this.forma.nivel };
  }

  /** Centro de cada lago de montaña; `y`, el primer cubo libre sobre el agua. */
  lagos(): Punto[] { return this.forma.todosLosLagos().map((l) => ({ x: l.x, y: l.nivel, z: l.z })); }

  /** Bocas de cueva, de cerca a lejos de un sitio: el fondo del hueco. */
  *bocas(x0: number, z0: number): Generator<Punto> {
    const L = 32, PASO = 4, a = new Int16Array(L * L), b = new Uint16Array(L * L), w = new Int16Array(L * L), ancho = L * PASO;
    for (let r = 0; r < LADO / 2; r += ancho) for (let k = -r; k <= r; k += ancho) for (let i = -r; i <= r; i += Math.abs(k) === r ? ancho : 2 * r) {
      const x = x0 + i - ancho / 2, z = z0 + k - ancho / 2;
      this.relieve(x, z, PASO, L, false, a, b, w);
      let hondo = 0, fondo = 0;
      for (let q = 0; q < L * L; q++) {
        const baja = this.forma.altura(x + (q % L) * PASO, z + Math.floor(q / L) * PASO) - a[q];
        if (baja > hondo) { hondo = baja; fondo = q; }
      }
      if (hondo >= 8) yield { x: x + (fondo % L) * PASO, y: a[fondo], z: z + Math.floor(fondo / L) * PASO };
    }
  }

  // --- Suelo

  /** Columnas de un dado, guardadas porque se pide varias veces a distinta altura. */
  private planta(x0: number, z0: number, lado: number): Columnas {
    const clave = `${dentro(x0)},${dentro(z0)},${lado}`;
    let c = this.plantas.get(clave);
    if (!c) {
      c = this.columnas(x0, z0, 1, lado);
      if (this.plantas.size >= MAX_PLANTAS) this.plantas.delete(this.plantas.keys().next().value!);
      this.plantas.set(clave, c);
    }
    return c;
  }

  private columnas(x0: number, z0: number, paso: number, lado: number): Columnas {
    const n = lado * lado;
    const c: Columnas = {
      altura: new Int16Array(n), nivel: new Int16Array(n), arriba: new Uint8Array(n),
      franja: new Int16Array(n), boca: new Uint8Array(n), max: 0,
    };
    // Con paso 1 cada columna sirve también de vecina; con más paso hay que calcular las vecinas aparte.
    const l = paso === 1 ? lado + 1 : lado, h = new Int16Array(l * l), agua = new Int16Array(l * l);
    for (let k = 0; k < l; k++) for (let i = 0; i < l; i++) {
      h[i + k * l] = this.forma.altura(x0 + i * paso, z0 + k * paso);
      agua[i + k * l] = this.forma.nivel;
    }
    for (let k = 0, i = 0; k < lado; k++) for (let j = 0; j < lado; j++, i++) {
      const p = j + k * l, x = x0 + j * paso, z = z0 + k * paso, alto = h[p], nivel = agua[p];
      c.altura[i] = alto;
      c.nivel[i] = nivel;
      c.max = Math.max(c.max, alto, nivel);
      // Solo hay laderas de piedra lejos del agua y con altura: en lo demás no hace falta mirar las vecinas.
      let cuesta = 0;
      if (alto > nivel + 4) {
        const a = paso === 1 ? h[p + 1] : this.forma.altura(x + 1, z), b = paso === 1 ? h[p + l] : this.forma.altura(x, z + 1);
        cuesta = Math.max(Math.abs(a - alto), Math.abs(b - alto));
      }
      c.arriba[i] = this.superficie(x, z, alto, nivel, cuesta);
      c.franja[i] = Math.round(this.ruido.franja(x, z) * 14 + this.ruido.franjaFina(x, z) * 2) + 64;
      c.boca[i] = nivel === MAR && alto > MAR + 6 && this.ruido.boca(x, z) > CUEVAS.bocas && !this.forma.enLlano(x, z) ? 1 : 0;
    }
    return c;
  }

  /** Bloque de arriba de una columna. */
  private superficie(x: number, z: number, h: number, nivel: number, cuesta: number): number {
    const borde = this.ruido.borde(x, z);
    if (h < nivel - 4) return borde > 0.1 ? GRAVA : ARENA;
    if (h < nivel + 2 + borde * 2) return nivel === MAR ? ARENA : GRAVA;
    if (cuesta >= TERRENO.ladera) return PIEDRA;
    return h > MAR + TERRENO.nieve + borde * 24 ? NIEVE : HIERBA;
  }

  /** Bloque macizo de la columna `i` a la altura `y`, sin cuevas. */
  private suelo(c: Columnas, i: number, y: number): number {
    if (y <= 0) return FONDO;
    const hondo = c.altura[i] - 1 - y, arriba = c.arriba[i];
    if (hondo === 0) return arriba;
    if (arriba !== PIEDRA && hondo < TERRENO.capaTierra) return arriba === HIERBA || arriba === NIEVE ? TIERRA : arriba;
    return FRANJAS[Math.floor((y + c.franja[i]) / ALTO_FRANJA) % FRANJAS.length];
  }

  /** Las cuevas no tocan el fondo ni el agua, y solo salen a la superficie donde hay boca. */
  private cabeCueva(c: Columnas, i: number, y: number): boolean {
    return y > 2 && (c.boca[i] === 1 || c.altura[i] - 1 - y >= CUEVAS.techo);
  }

  // --- Árboles

  /** Árboles que ocupan algún cubo de la planta [x0, x1) × [z0, z1), en las coordenadas pedidas, sin dar la vuelta. */
  private arboles(x0: number, z0: number, x1: number, z1: number): Arbol[] {
    const c = ARBOLES.celda, r: Arbol[] = [];
    for (let k = Math.floor((z0 - VUELO) / c); k * c < z1 + VUELO; k++) {
      for (let i = Math.floor((x0 - VUELO) / c); i * c < x1 + VUELO; i++) {
        const a = this.arbol(i, k);
        if (!a) continue;
        const x = i * c + (a.x & (c - 1)), z = k * c + (a.z & (c - 1));
        if (x + a.radio < x0 || x - a.radio >= x1 || z + a.radio < z0 || z - a.radio >= z1) continue;
        r.push(x === a.x && z === a.z ? a : { ...a, x, z });
      }
    }
    return r;
  }

  private arbol(i: number, k: number): Arbol | null {
    const c = ARBOLES.celda, m = LADO / c - 1;
    i &= m; k &= m;
    const clave = i + k * (m + 1), hecho = this.bosque.get(clave);
    if (hecho !== undefined) return hecho;
    let a: Arbol | null = null;
    const r = azar(i, k, this.semilla + 70);
    const x = i * c + 2 + (r % (c - 4)), z = k * c + 2 + ((r >>> 8) % (c - 4));
    const denso = this.ruido.bosque(x, z) + this.ruido.claros(x, z) * 0.4;
    const posible = ARBOLES.claro + (ARBOLES.bosque - ARBOLES.claro) * suave(-0.05, 0.5, denso);
    if ((r >>> 16) / 65536 < posible) {
      const alturas = new Int16Array(4), bloques = new Uint16Array(4);
      this.relieve(x, z, 1, 2, false, alturas, bloques, new Int16Array(4));
      const h = Math.min(...alturas), sobre = h - MAR + ((r >>> 4) & 31);
      if (bloques.every((b) => b === HIERBA) && sobre < ARBOLES.limite)
        a = crearArbol(x, h, z, sobre > ARBOLES.pinos, azar(i, k, this.semilla + 73));
    }
    if (this.bosque.size >= 40000) this.bosque.clear();
    this.bosque.set(clave, a);
    return a;
  }
}

const DE_ARBOL = new Set(['tronco', 'tronco_pino', 'hojas', 'hojas_claras', 'hojas_pino'].map(numeroDeBloque));
const dentroDeCueva = (y: number) => (y < CUEVAS.lava ? LAVA : AIRE);

/** Galerías, donde se cruzan dos ruidos, y salas en lo hondo. */
class Cuevas {
  private readonly galerias;
  private readonly salas;
  private nudos = [new Float32Array(0), new Float32Array(0), new Float32Array(0)];
  /** 1 en las celdas de la reja donde puede haber hueco: en las demás no hace falta calcular cubo a cubo. */
  private posible = new Uint8Array(0);
  private n = 0;
  private dx = 0; private dy = 0; private dz = 0;

  constructor(semilla: number) {
    this.galerias = [0, 1].map((cual) => crearRuido3(7, 6, semilla + 60000 + cual * 5000));
    this.salas = crearRuido3(7, 5, semilla + 70000);
  }

  /** Calcula los nudos que rodean un dado. Devuelve si puede haber algún hueco. */
  preparar(x0: number, y0: number, z0: number, lado: number): boolean {
    this.dx = x0 & (REJA - 1); this.dy = y0 & (REJA - 1); this.dz = z0 & (REJA - 1);
    const n = this.n = Math.ceil((lado + REJA - 1) / REJA) + 1;
    if (this.nudos[0].length < n ** 3) {
      this.nudos = this.nudos.map(() => new Float32Array(n ** 3));
      this.posible = new Uint8Array(n ** 3);
    }
    const [a, b, s] = this.nudos;
    let alguno = false;
    for (let y = 0, i = 0; y < n; y++) for (let z = 0; z < n; z++) for (let x = 0; x < n; x++, i++) {
      const px = x0 - this.dx + x * REJA, py = y0 - this.dy + y * REJA, pz = z0 - this.dz + z * REJA;
      a[i] = this.galeria(px, py, pz, 0);
      b[i] = this.galeria(px, py, pz, 1);
      s[i] = this.sala(px, py, pz);
      if ((Math.abs(a[i]) < 0.35 && Math.abs(b[i]) < 0.35) || s[i] > CUEVAS.sala - 0.3) alguno = true;
    }
    if (alguno) this.descartar(n);
    return alguno;
  }

  /** Entre ocho nudos nunca sale más que el mayor ni menos que el menor. */
  private descartar(n: number): void {
    const [a, b, s] = this.nudos, g = CUEVAS.galeria + 0.001, capa = n * n;
    const cruza = (v: Float32Array, p: number) => {
      let menor = Infinity, mayor = -Infinity;
      for (let i = 0; i < 8; i++) {
        const w = v[p + (i & 1) + (i & 2 ? n : 0) + (i & 4 ? capa : 0)];
        if (w < menor) menor = w;
        if (w > mayor) mayor = w;
      }
      return menor < g && mayor > -g;
    };
    for (let y = 0; y < n - 1; y++) for (let z = 0; z < n - 1; z++) for (let x = 0; x < n - 1; x++) {
      const p = x + n * (z + n * y);
      let sala = -Infinity;
      for (let i = 0; i < 8; i++) sala = Math.max(sala, s[p + (i & 1) + (i & 2 ? n : 0) + (i & 4 ? capa : 0)]);
      this.posible[p] = sala > CUEVAS.sala - 0.001 || (cruza(a, p) && cruza(b, p)) ? 1 : 0;
    }
  }

  /** ¿Es cueva este cubo del dado preparado? */
  hueco(x: number, y: number, z: number, alto: number): boolean {
    x += this.dx; y += this.dy; z += this.dz;
    if (!this.posible[(x >> 2) + this.n * ((z >> 2) + this.n * (y >> 2))]) return false;
    const [a, b, s] = this.nudos, g = grosor(alto);
    return (Math.abs(entre(a, this.n, x, y, z)) < g && Math.abs(entre(b, this.n, x, y, z)) < g)
      || entre(s, this.n, x, y, z) > CUEVAS.sala;
  }

  /** Lo mismo para un cubo suelto del mundo. */
  huecoEn(x: number, y: number, z: number): boolean {
    const g = grosor(y), n = new Float32Array(8);
    const x0 = x & ~(REJA - 1), y0 = y & ~(REJA - 1), z0 = z & ~(REJA - 1);
    const valor = (f: (x: number, y: number, z: number) => number) => {
      for (let i = 0; i < 8; i++) n[i] = f(x0 + (i & 1) * REJA, y0 + (i >> 2) * REJA, z0 + ((i >> 1) & 1) * REJA);
      return entre(n, 2, x - x0, y - y0, z - z0);
    };
    if (Math.abs(valor((a, b, c) => this.galeria(a, b, c, 0))) < g && Math.abs(valor((a, b, c) => this.galeria(a, b, c, 1))) < g) return true;
    return valor((a, b, c) => this.sala(a, b, c)) > CUEVAS.sala;
  }

  private galeria(x: number, y: number, z: number, cual: number) { return this.galerias[cual](x, y, z); }
  private sala(x: number, y: number, z: number) { return this.salas(x, y, z) - suave(60, 180, y) * 0.4; }
}

const grosor = (y: number) => CUEVAS.galeria * suave(-8, 14, y);

/** Valor entre los ocho nudos que rodean un cubo; n nudos por lado. */
function entre(v: Float32Array, n: number, x: number, y: number, z: number): number {
  const fx = (x & 3) / REJA, fy = (y & 3) / REJA, fz = (z & 3) / REJA;
  const p = (x >> 2) + n * ((z >> 2) + n * (y >> 2)), q = p + n * n;
  const a = v[p] + (v[p + 1] - v[p]) * fx, b = v[p + n] + (v[p + n + 1] - v[p + n]) * fx;
  const c = v[q] + (v[q + 1] - v[q]) * fx, d = v[q + n] + (v[q + n + 1] - v[q + n]) * fx;
  const e = a + (b - a) * fz;
  return e + (c + (d - c) * fz - e) * fy;
}
