// Ritmo del avance: cada día de juego hay una tirada por descubrimiento abierto. Para que el mundo vaya más deprisa o más despacio basta con tocar los números de `valor`.

export interface Estadistica { valor: number; min: number; max: number; unidad: string }
const e = (valor: number, min: number, max: number, unidad: string): Estadistica => ({ valor, min, max, unidad });

export const FICHA_RITMO = {
  probabilidad: e(20, 0, 100, '% el primer día'),
  espera: e(10, 0, 50, 'puntos más por cada día que pasa sin salir'),
  ayuda: e(20, 0, 50, 'puntos más si el jugador ha ayudado; una vez al día por descubrimiento'),
  topeMejora: e(900, 0, 900, '% que puede sumar una estadística entre todos los descubrimientos'),
};

export type Ficha = Record<string, Estadistica>;
export type Valores<F extends Ficha> = { [K in keyof F]: number };

/** Devuelve los números sueltos y falla con un mensaje claro si alguno se sale de sus límites. */
export function leerFicha<F extends Ficha>(nombre: string, ficha: F): Valores<F> {
  const salida = {} as Valores<F>;
  for (const clave in ficha) {
    const { valor, min, max, unidad } = ficha[clave];
    if (!(valor >= min && valor <= max)) throw new Error(`Ficha ${nombre}, ${clave}: ${valor} no está entre ${min} y ${max} (${unidad})`);
    salida[clave] = valor;
  }
  return salida;
}
