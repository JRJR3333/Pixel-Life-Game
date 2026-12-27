// Puerta del área 5: es lo único que las demás áreas usan de esta carpeta. No usa la página ni dibuja nada.
import type { Entorno, Historia, Receta } from '../comun/puerta.ts';
import { DESCUBRIMIENTOS } from './fichas.ts';
import { Poblado } from './poblado.ts';
import { RECETAS } from './utiles.ts';

export { UTILES } from './utiles.ts';

/** Los del mundo de prueba. Se nombran por su puesto, 0 y 1, igual que los llanos de Mundo. */
const POBLADOS = 2;

function leer(guardado: unknown): unknown[] {
  if (guardado === null || guardado === undefined) return [];
  const g = guardado as { version?: unknown; poblados?: unknown };
  if (g.version === 1 && Array.isArray(g.poblados)) return g.poblados;
  console.error('No se entiende la historia guardada: empieza de nuevo');
  return [];
}

export function crearHistoria(entorno: Entorno, guardado: unknown): Historia {
  const { semilla, reloj, sucesos } = entorno;
  const poblados = Array.from({ length: POBLADOS }, (_, i) => new Poblado(`${semilla}/${i}`));
  leer(guardado).slice(0, POBLADOS).forEach((g, i) => poblados[i].cargar(g));
  const cual = (i: number): Poblado => {
    if (!poblados[i]) throw new Error(`No existe el poblado ${i}`);
    return poblados[i];
  };
  let visto = reloj.dia; // último día del reloj

  /** Lo que algún poblado sabe o está a punto de descubrir. Cambia pocas veces, así que se guarda hecho. */
  const posibles = (): readonly Receta[] =>
    RECETAS.filter(({ sabe }) => !sabe || poblados.some((p) => p.conoce(sabe) || p.abiertos.includes(sabe)));
  let recetas = posibles();

  sucesos.escuchar('hecho', ({ tipo, de, en }) => {
    // Mirar quién lo ve cuesta: solo si a alguien le puede servir.
    if (!poblados.some((p) => p.aprenderia(tipo, de).length)) return;
    const poblado = entorno.vida?.testigo(en) ?? null;
    if (poblado === null) return;
    for (const id of cual(poblado).ver(tipo, de)) {
      sucesos.emitir('ayuda', { poblado, id, texto: `Te han visto. Mañana es más fácil que descubran: ${DESCUBRIMIENTOS[id].nombre.toLowerCase()}.` });
    }
  });

  return {
    get recetas() { return recetas; },
    avanzar() {
      // Se cuentan los cambios de día, no el número: si el reloj vuelve a cero, el poblado no se queda parado.
      if (reloj.dia < visto) visto = reloj.dia;
      for (; visto < reloj.dia; visto++) {
        poblados.forEach((p, poblado) => {
          const nuevos = p.pasarDia();
          if (nuevos.length) recetas = posibles();
          for (const id of nuevos) sucesos.emitir('descubierto', { poblado, id, texto: DESCUBRIMIENTOS[id].anuncio });
        });
      }
    },
    avance(poblado) {
      const p = cual(poblado), id = p.abiertos[0], sabe = p.conocidos.map((x) => DESCUBRIMIENTOS[x].nombre);
      if (!id) return { era: p.era.nombre, sabe, problema: null, ayuda: null };
      const d = DESCUBRIMIENTOS[id], { lleva, pide } = p.avance(id);
      return {
        era: p.era.nombre, sabe, problema: d.problema,
        ayuda: p.ayudado(id) ? 'Hoy ya te han visto hacerlo. Mañana sabrás si lo han aprendido.' : lleva ? `${d.ayuda} Llevas ${lleva} de ${pide}.` : d.ayuda,
      };
    },
    conoce(poblado, id) {
      if (!Object.hasOwn(DESCUBRIMIENTOS, id)) throw new Error(`No existe el descubrimiento «${id}»`);
      return cual(poblado).conoce(id);
    },
    mejoras: (poblado) => cual(poblado).mejoras,
    topePersonas: (poblado) => cual(poblado).era.personas,
    guardar: () => ({ version: 1, poblados: poblados.map((p) => p.guardar()) }),
    datos: () => Object.fromEntries(poblados.map((p, i) => [`Poblado ${i + 1}`, `${p.conocidos.length} descubrimientos`])),
  };
}
