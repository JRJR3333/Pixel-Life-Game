// Forma del suelo: altura y nivel del agua de cada columna. Todo se repite cada LADO.
import { LAGOS, POBLADOS, RIOS, TERRENO } from './ajustes.ts';
import { corta, dentro, LADO, MAR } from './medidas.ts';
import { azar, crearRuidos, suave } from './ruido.ts';

interface Lago { x: number; z: number; radio: number; nivel: number }
/** Centro de un llano para un poblado. `altura` va sobre el agua. */
export interface Llano { x: number; z: number; altura: number }

const RUIDOS = { // nombre: [paso, sal]
  orilla: [5, 41], ondas: [8, 42], ondasFinas: [6, 43], rio: [11, 30], rioMedio: [9, 31], rioFino: [7, 32],
  ancho: [11, 1], anchoMedio: [10, 2], colinas: [9, 3], colinasFinas: [8, 4], monte: [11, 6], monteFino: [9, 7],
  cresta: [10, 8], crestaFina: [8, 9], rocas: [7, 10], detalle: [6, 11],
} as const;
const TRAMO = 128; // separación de los puntos que se miran para elegir los llanos

export class Relieve {
  /** Nivel del agua en la última columna calculada con altura(). */
  nivel: number = MAR;
  readonly llanos: Llano[];
  private readonly semilla: number;
  private readonly ruido;
  private readonly lagos = new Map<number, Lago | null>();

  constructor(semilla: number) {
    this.semilla = semilla;
    this.ruido = crearRuidos(RUIDOS, semilla);
    this.llanos = this.buscarLlanos();
  }

  /** Primer cubo libre por encima del suelo. Deja en `nivel` el agua de esa columna. */
  altura(x: number, z: number): number {
    x = dentro(x); z = dentro(z);
    let d = this.sinLagos(x, z);
    this.nivel = MAR;
    // Un lago puede asomar desde las celdas vecinas.
    const c = LAGOS.celda, m = LADO / c - 1, alcance = LAGOS.radioMaximo * 2.6;
    for (let i = Math.floor((x - alcance) / c); i <= Math.floor((x + alcance) / c); i++) {
      for (let k = Math.floor((z - alcance) / c); k <= Math.floor((z + alcance) / c); k++) {
        const l = this.lago(i & m, k & m);
        if (!l) continue;
        const dx = corta(x - l.x), dz = corta(z - l.z);
        const r = Math.sqrt(dx * dx + dz * dz) * (1 + 0.28 * this.ruido.orilla(x, z)) / l.radio;
        if (r < 1) {
          d = l.nivel - MAR + 2 - (LAGOS.hondo + 2) * (1 - r * r);
          this.nivel = l.nivel;
        } else if (r < 2) {
          // La orilla queda dos cubos por encima del agua y se funde con la ladera.
          const borde = l.nivel - MAR + 2;
          d = borde + (d - borde) * suave(1.12, 2, r);
        }
      }
    }
    return Math.round(MAR + d);
  }

  /** ¿Está en la parte llana reservada para un poblado? */
  enLlano(x: number, z: number): boolean {
    return this.llanos.some((l) => corta(x - l.x) ** 2 + corta(z - l.z) ** 2 < POBLADOS.llano ** 2);
  }

  /** Altura sobre el agua, con llanos y ríos. */
  private sinLagos(x: number, z: number): number {
    let d = this.natural(x, z);
    for (const l of this.llanos) {
      const dx = corta(x - l.x), dz = corta(z - l.z), r = Math.sqrt(dx * dx + dz * dz);
      if (r >= POBLADOS.radio) continue;
      const suelo = l.altura + this.ruido.ondas(x, z) * 5 + this.ruido.ondasFinas(x, z) * 2;
      d = suelo + (d - suelo) * suave(POBLADOS.llano, POBLADOS.radio, r);
    }
    const r = this.rio(x, z);
    // Cuanto más alto el terreno, más ancho el valle, para que no sea un tajo.
    const valle = RIOS.valle * (0.35 + Math.min(1, Math.max(0, d) / 200));
    if (r < valle && d > -RIOS.hondo) {
      const lecho = -RIOS.hondo * (1 - suave(RIOS.ancho * 0.3, RIOS.ancho * 1.6, r)) + 3 * suave(RIOS.ancho, RIOS.ancho * 2, r);
      d = lecho + (d - lecho) * suave(RIOS.ancho * 1.2, valle, r);
    }
    return Math.min(TERRENO.cumbre, d);
  }

  /** 0 en el centro del río; crece al alejarse. */
  private rio(x: number, z: number): number {
    return Math.abs(this.ruido.rio(x, z) + this.ruido.rioMedio(x, z) * 0.22 + this.ruido.rioFino(x, z) * 0.05);
  }

  /** Llanuras, colinas y montañas, sin nada más. */
  private natural(x: number, z: number): number {
    const ancho = this.ruido.ancho(x, z) * 0.7 + this.ruido.anchoMedio(x, z) * 0.35;
    const colinas = this.ruido.colinas(x, z) * 0.6 + this.ruido.colinasFinas(x, z) * 0.3;
    const monte = suave(0.05, 0.62, this.ruido.monte(x, z) + this.ruido.monteFino(x, z) * 0.16 + ancho * 0.25);
    let d = 34 + ancho * 50 + colinas * 34;
    if (monte > 0) {
      const cresta = 1 - Math.abs(this.ruido.cresta(x, z) * 0.9 + this.ruido.crestaFina(x, z) * 0.22);
      d += monte * (50 + cresta * cresta * 260 + this.ruido.rocas(x, z) * 16);
    }
    d += this.ruido.detalle(x, z) * 2.5;
    // Cerca del agua la orilla se tumba.
    return (d * Math.abs(d)) / (Math.abs(d) + 6);
  }

  todosLosLagos(): readonly Lago[] {
    const n = LADO / LAGOS.celda, r: Lago[] = [];
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const l = this.lago(i, k); if (l) r.push(l); }
    return r;
  }

  private lago(i: number, k: number): Lago | null {
    const clave = i + k * 4096;
    const hecho = this.lagos.get(clave);
    if (hecho !== undefined) return hecho;
    let mejor: Lago | null = null, menos = LAGOS.desnivel;
    for (let n = 0; n < 40; n++) {
      const a = azar(i, k, this.semilla + 5000 + n);
      const x = i * LAGOS.celda + (a % LAGOS.celda), z = k * LAGOS.celda + ((a >>> 12) % LAGOS.celda);
      const h = this.sinLagos(x, z);
      if (h < LAGOS.alturaMinima || h > LAGOS.alturaMaxima) continue;
      const radio = LAGOS.radioMinimo + ((a >>> 24) / 255) * (LAGOS.radioMaximo - LAGOS.radioMinimo);
      const r = Math.round(radio);
      const lados = [this.sinLagos(dentro(x + r), z), this.sinLagos(dentro(x - r), z),
        this.sinLagos(x, dentro(z + r)), this.sinLagos(x, dentro(z - r))];
      const bajo = Math.min(h, ...lados), desnivel = Math.max(h, ...lados) - bajo;
      if (desnivel >= menos) continue;
      menos = desnivel;
      mejor = { x, z, radio, nivel: MAR + Math.round(bajo + desnivel * 0.35) };
    }
    this.lagos.set(clave, mejor);
    return mejor;
  }

  /** Los sitios más llanos, con río cerca y separados entre sí. */
  private buscarLlanos(): Llano[] {
    const n = LADO / TRAMO, alturas = new Float32Array(n * n), rios = new Float32Array(n * n);
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
      alturas[i + k * n] = this.natural(i * TRAMO, k * TRAMO);
      rios[i + k * n] = this.rio(i * TRAMO, k * TRAMO);
    }
    const r = Math.floor(POBLADOS.llano / TRAMO), sitios: (Llano & { nota: number })[] = [];
    for (let k = 0; k < n; k += 2) for (let i = 0; i < n; i += 2) {
      let suma = 0, cuadrados = 0, cuantos = 0, rio = 9, centro = 9;
      for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
        if (a * a + b * b > r * r) continue;
        const p = ((i + a) & (n - 1)) + ((k + b) & (n - 1)) * n, h = alturas[p];
        suma += h; cuadrados += h * h; cuantos++;
        if (a * a + b * b <= 9) centro = Math.min(centro, rios[p]); else rio = Math.min(rio, rios[p]);
      }
      const media = suma / cuantos, desvio = Math.sqrt(Math.max(0, cuadrados / cuantos - media * media));
      // En medio del llano no puede haber río; en el borde tiene que haberlo.
      const nota = desvio + Math.max(0, 12 - media) * 2 + Math.max(0, media - 60) * 0.5
        + (rio > 0.06 ? 60 : 0) + (centro < 0.09 ? 60 : 0);
      sitios.push({ x: i * TRAMO, z: k * TRAMO, altura: Math.min(60, Math.max(14, media)), nota });
    }
    sitios.sort((a, b) => a.nota - b.nota || a.x - b.x || a.z - b.z);
    const elegidos: Llano[] = [];
    for (const s of sitios) {
      if (elegidos.length === POBLADOS.cuantos) break;
      if (elegidos.every((e) => corta(e.x - s.x) ** 2 + corta(e.z - s.z) ** 2 >= POBLADOS.separacion ** 2))
        elegidos.push({ x: s.x, z: s.z, altura: s.altura });
    }
    return elegidos;
  }
}
