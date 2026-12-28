// Los cubos de una zona en pocos bytes. Se parte en 64 dados de 8 × 8 × 8: el que tiene un solo bloque ocupa un número,
// y en los demás cada cubo gasta 1, 2, 4 u 8 bits, según cuántos bloques distintos haya en su dado.
// Es exacto: al leer sale siempre el mismo bloque que se metió.

/** Cubos de lado de una zona. */
export const ZONA = 32;
const DADO = 8, POR_DADO = DADO ** 3, DADOS = (ZONA / DADO) ** 3;

export interface Zona {
  /**
   * Por dado (x + 4 * (z + 4 * y)). Si el byte bajo es 0, todo el dado es el bloque que dice el resto.
   * Si no, cada cubo gasta 2^(byte bajo - 1) bits y el resto dice dónde empieza en `cuerpo`:
   * primero su lista de bloques, de 2^bits puestos, y luego los cubos. Con 8 bits no hay lista.
   */
  cabeza: Uint32Array;
  cuerpo: Uint8Array;
  /** Bytes ocupados de `cuerpo`: lo que sobra es para que crezca. */
  usado: number;
}

const largoLista = (codigo: number): number => (codigo === 4 ? 0 : 1 << (1 << (codigo - 1)));
const largo = (codigo: number): number => largoLista(codigo) + (POR_DADO << (codigo - 1) >> 3);
const codigoPara = (distintos: number): number => (distintos <= 2 ? 1 : distintos <= 4 ? 2 : distintos <= 16 ? 3 : 4);

// Para trabajar sin crear nada: el dado suelto, su lista y el puesto de cada bloque en ella.
const suelto = new Uint8Array(POR_DADO), lista = new Uint8Array(256), puesto = new Int16Array(256).fill(-1);
const mesa = new Uint8Array(DADOS * largo(4));

/** Escribe `suelto` en `salida` desde `donde` y devuelve el código usado; 0 si es todo igual, sin escribir nada. */
function escribir(salida: Uint8Array, donde: number): number {
  let n = 0;
  for (let i = 0; i < POR_DADO; i++) {
    const b = suelto[i];
    if (puesto[b] < 0) { puesto[b] = n; lista[n++] = b; }
  }
  const codigo = n === 1 ? 0 : codigoPara(n);
  if (codigo === 4) salida.set(suelto, donde);
  else if (codigo) {
    const bits = 1 << (codigo - 1), caben = largoLista(codigo);
    // Los puestos libres repiten el primero: así se sabe cuáles son.
    for (let i = 0; i < caben; i++) salida[donde + i] = lista[i < n ? i : 0];
    let o = donde + caben;
    for (let i = 0; i < POR_DADO; o++) {
      let v = 0;
      for (let k = 0; k < 8; k += bits) v |= puesto[suelto[i++]] << k;
      salida[o] = v;
    }
  }
  for (let i = 0; i < n; i++) puesto[lista[i]] = -1;
  return codigo;
}

/** cubos: dado de `lado` cubos, índice x + lado * (z + lado * y). (x0, y0, z0): esquina de la zona dentro de él. Si todo es igual, el número. */
export function empaquetarZona(cubos: ArrayLike<number>, lado: number, x0: number, y0: number, z0: number): Zona | number {
  const cabeza = new Uint32Array(DADOS);
  let usado = 0, igual = true;
  for (let d = 0; d < DADOS; d++) {
    const base = x0 + (d & 3) * DADO + lado * (z0 + ((d >> 2) & 3) * DADO + lado * (y0 + (d >> 4) * DADO));
    let i = 0;
    for (let y = 0; y < DADO; y++) for (let z = 0; z < DADO; z++) {
      const p = base + lado * (z + lado * y);
      for (let x = 0; x < DADO; x++) suelto[i++] = cubos[p + x];
    }
    const codigo = escribir(mesa, usado);
    cabeza[d] = codigo ? (usado << 8) | codigo : suelto[0] << 8;
    if (codigo) usado += largo(codigo);
    if (cabeza[d] !== cabeza[0]) igual = false;
  }
  return igual && usado === 0 ? cabeza[0] >>> 8 : { cabeza, cuerpo: mesa.slice(0, usado), usado };
}

export const zonaLisa = (bloque: number): Zona => ({ cabeza: new Uint32Array(DADOS).fill(bloque << 8), cuerpo: new Uint8Array(0), usado: 0 });

/** x, y, z: valen las del mundo, solo cuenta su sitio en la zona. */
export function leerZona(zona: Zona, x: number, y: number, z: number): number {
  const c = zona.cabeza[((x >> 3) & 3) | ((z >> 1) & 12) | ((y << 1) & 48)], codigo = c & 255, donde = c >>> 8;
  if (codigo === 0) return donde;
  const i = (x & 7) | ((z & 7) << 3) | ((y & 7) << 6), { cuerpo } = zona;
  if (codigo === 4) return cuerpo[donde + i];
  const paso = codigo - 1, bits = 1 << paso, caben = 1 << bits;
  return cuerpo[donde + ((cuerpo[donde + caben + (i << paso >> 3)] >> ((i << paso) & 7)) & (caben - 1))];
}

export function ponerEnZona(zona: Zona, x: number, y: number, z: number, bloque: number): void {
  const d = ((x >> 3) & 3) | ((z >> 1) & 12) | ((y << 1) & 48), i = (x & 7) | ((z & 7) << 3) | ((y & 7) << 6);
  const c = zona.cabeza[d], codigo = c & 255, donde = c >>> 8;
  if (codigo === 4) { zona.cuerpo[donde + i] = bloque; return; }
  if (codigo) {
    const paso = codigo - 1, bits = 1 << paso, caben = 1 << bits, { cuerpo } = zona;
    let k = 0;
    while (k < caben && cuerpo[donde + k] !== bloque) k++;
    if (k === caben) { // no está en la lista: puede quedar un puesto libre
      k = 1;
      while (k < caben && cuerpo[donde + k] !== cuerpo[donde]) k++;
      if (k < caben) cuerpo[donde + k] = bloque;
    }
    if (k < caben) {
      const o = donde + caben + (i << paso >> 3), corre = (i << paso) & 7;
      cuerpo[o] = (cuerpo[o] & ~((caben - 1) << corre)) | (k << corre);
      return;
    }
  } else if (donde === bloque) return;
  // No cabe en su lista: se vuelve a escribir el dado. Encima, si no crece; si crece, al final, y como mucho una vez por
  // cada tamaño, así que los huecos que quedan están acotados.
  for (let p = 0; p < POR_DADO; p++) suelto[p] = leerZona(zona, (d & 3) << 3 | (p & 7), (d >> 4) << 3 | (p >> 6), ((d >> 2) & 3) << 3 | ((p >> 3) & 7));
  suelto[i] = bloque;
  const nuevo = escribir(mesa, 0), ocupa = nuevo ? largo(nuevo) : 0;
  let en = donde;
  if (nuevo > codigo) {
    en = zona.usado;
    zona.usado += ocupa;
    if (zona.usado > zona.cuerpo.length) {
      const mas = new Uint8Array(Math.ceil(zona.usado * 1.25));
      mas.set(zona.cuerpo);
      zona.cuerpo = mas;
    }
  }
  zona.cuerpo.set(mesa.subarray(0, ocupa), en);
  zona.cabeza[d] = nuevo ? (en << 8) | nuevo : bloque << 8;
}

/** ¿Puede haber alguno de los bloques marcados en `cuales`? Mira las listas, no los cubos: a veces dice que sí de más. */
export function puedeTener(zona: Zona | number, cuales: ArrayLike<number>): boolean {
  if (typeof zona === 'number') return cuales[zona] > 0;
  for (const c of zona.cabeza) {
    const codigo = c & 255, donde = c >>> 8;
    if (codigo === 4 || (codigo === 0 && cuales[donde])) return true;
    if (codigo) for (let k = 0; k < largoLista(codigo); k++) if (cuales[zona.cuerpo[donde + k]]) return true;
  }
  return false;
}

export const bytesDe = (zona: Zona | number): number => (typeof zona === 'number' ? 0 : zona.cabeza.byteLength + zona.cuerpo.byteLength);
