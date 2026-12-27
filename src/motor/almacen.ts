// Cubos de las zonas cercanas, en memoria. Responde a las reglas qué hay en cada sitio.
import { Estado, MUNDO, type Bloque, type EstadoEn } from '../comun/puerta.ts';
import { ZONA } from './mallar.ts';

/** Una columna de zonas. Por encima de `hasta` solo hay aire. */
interface Columna { hasta: number; suelo: number; zonas: Map<number, Uint16Array | number> }
const POR_LADO = MUNDO.lado / ZONA, VUELTA = MUNDO.lado - 1;

export class Almacen {
  private readonly columnas = new Map<number, Columna>();
  private readonly estados: Estado[];
  // Casi todas las preguntas seguidas caen en la misma columna.
  private ultima = -1;
  private columna: Columna | undefined;

  constructor(bloques: readonly Bloque[]) { this.estados = bloques.map((b) => b.estado); }

  static clave = (tx: number, tz: number): number => (tx & (POR_LADO - 1)) + (tz & (POR_LADO - 1)) * POR_LADO;

  guardar(clave: number, zonas: { zy: number; datos: Uint16Array | number }[], suelo = 0): void {
    let c = this.columnas.get(clave);
    if (!c) {
      this.columnas.set(clave, c = { hasta: Math.max(...zonas.map((z) => z.zy)), suelo, zonas: new Map() });
      this.ultima = -1;
    }
    for (const z of zonas) c.zonas.set(z.zy, z.datos);
  }
  soltar(clave: number): void { this.columnas.delete(clave); this.ultima = -1; }

  /** Altura del suelo más bajo de la columna de zonas donde cae ese cubo; 0 si no está cargada. */
  sueloMinimo(x: number, z: number): number { return this.columnas.get(Almacen.clave(x >> 5, z >> 5))?.suelo ?? 0; }

  /** ¿Falta esta zona de una columna que sí está? */
  falta(clave: number, zy: number): boolean {
    const c = this.columnas.get(clave);
    return !!c && zy >= 0 && zy <= c.hasta && !c.zonas.has(zy);
  }
  get zonas(): number { let n = 0; for (const c of this.columnas.values()) n += c.zonas.size; return n; }

  readonly estadoEn: EstadoEn = (x, y, z) => {
    if (y < 0) return Estado.solido;
    if (y >= MUNDO.alto) return Estado.aire;
    x &= VUELTA; z &= VUELTA;
    const clave = (x >> 5) + (z >> 5) * POR_LADO;
    if (clave !== this.ultima) { this.columna = this.columnas.get(clave); this.ultima = clave; }
    const c = this.columna;
    if (!c) return Estado.sinCargar;
    if (y >> 5 > c.hasta) return Estado.aire;
    const d = c.zonas.get(y >> 5);
    if (d === undefined) return Estado.sinCargar;
    return this.estados[typeof d === 'number' ? d : d[(x & 31) + 32 * ((z & 31) + 32 * (y & 31))]];
  };
}
