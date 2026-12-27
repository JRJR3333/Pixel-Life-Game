// Lo que el jugador ha cambiado sobre el mundo de la semilla. El terreno se vuelve a generar cuando haga falta; esto no.
import { MUNDO } from '../comun/puerta.ts';
import { Almacen } from './almacen.ts';
import { ZONA } from './mallar.ts';

/** De una zona: puesto del cubo dentro de ella (x + 32 * (z + 32 * y)) y bloque que tiene ahora. */
export type CambiosZona = Map<number, number>;

export class Cambios {
  /** Por columna y, dentro, por altura de zona. */
  private readonly columnas = new Map<number, Map<number, CambiosZona>>();
  private tocadas = new Map<string, { clave: number; zy: number }>();
  /** Se llama en cada cambio; lo usa quien guarda. */
  alTocar: () => void = () => {};

  poner(x: number, y: number, z: number, bloque: number): void {
    const clave = Almacen.clave(x >> 5, z >> 5), zy = y >> 5;
    if (!this.deZona(clave, zy)) this.cargar(clave, zy, new Map());
    this.deZona(clave, zy)!.set((x & 31) + 32 * ((z & 31) + 32 * (y & 31)), bloque);
    this.tocadas.set(`${clave},${zy}`, { clave, zy });
    this.alTocar();
  }
  cargar(clave: number, zy: number, zona: CambiosZona): void {
    let columna = this.columnas.get(clave);
    if (!columna) this.columnas.set(clave, columna = new Map());
    columna.set(zy, zona);
  }
  /** Las zonas cambiadas desde la última vez que se preguntó. */
  sacarTocadas(): { clave: number; zy: number; zona: CambiosZona }[] {
    const r = [...this.tocadas.values()].map(({ clave, zy }) => ({ clave, zy, zona: this.deZona(clave, zy)! }));
    this.tocadas.clear();
    return r;
  }
  /** Lo que se ha dejado en ese cubo, o undefined si sigue como en la semilla. */
  en(x: number, y: number, z: number): number | undefined {
    return this.deZona(Almacen.clave(x >> 5, z >> 5), y >> 5)?.get((x & 31) + 32 * ((z & 31) + 32 * (y & 31)));
  }
  deZona(clave: number, zy: number): CambiosZona | undefined { return this.columnas.get(clave)?.get(zy); }

  /**
   * Los que afectan a una columna de zonas y a su margen de un cubo, de cuatro en cuatro números: x, y, z, bloque.
   * x y z se cuentan desde el margen (0 a 33); y es la altura en el mundo.
   */
  alrededor(tx: number, tz: number): Int32Array | undefined {
    const r: number[] = [];
    for (let k = -1; k <= 1; k++) for (let i = -1; i <= 1; i++) {
      for (const [zy, zona] of this.columnas.get(Almacen.clave(tx + i, tz + k)) ?? []) for (const [p, bloque] of zona) {
        const x = (p & 31) + 1 + i * ZONA, z = ((p >> 5) & 31) + 1 + k * ZONA;
        if (x >= 0 && x <= ZONA + 1 && z >= 0 && z <= ZONA + 1) r.push(x, zy * ZONA + (p >> 10), z, bloque);
      }
    }
    return r.length ? Int32Array.from(r) : undefined;
  }
}

/** ¿Se puede cambiar un cubo a esta altura? El fondo del mundo se queda. */
export const alturaVale = (y: number): boolean => y > 0 && y < MUNDO.alto;
