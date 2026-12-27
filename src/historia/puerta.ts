// Puerta del área 5: es lo único que las demás áreas usan de esta carpeta. No usa la página ni dibuja nada.
import type { Entorno, Historia, Receta, Truco } from '../comun/puerta.ts';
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

function resumir(ids: readonly string[]): string {
  if (ids.length === 1) return DESCUBRIMIENTOS[ids[0]].anuncio;
  const nombres = ids.map((id) => DESCUBRIMIENTOS[id].nombre.toLowerCase()), ultimo = nombres.pop();
  return ids.length <= 3 ? `han descubierto ${nombres.join(', ')} y ${ultimo}.` : `${ids.length} descubrimientos; el último, ${ultimo}.`;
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

  const nombre = (i: number): string => entorno.vida?.poblados?.find((p) => p.id === i)?.nombre ?? `Poblado ${i + 1}`;

  let todas = false; // todas las recetas, para probar; no se guarda
  /** Lo que algún poblado sabe o está a punto de descubrir. Cambia pocas veces, así que se guarda hecho. */
  const posibles = (): readonly Receta[] => todas ? RECETAS :
    RECETAS.filter(({ sabe }) => !sabe || poblados.some((p) => p.conoce(sabe) || p.abiertos.includes(sabe)));
  let recetas = posibles();

  /** `nuevos`: lo que acaba de aprender cada poblado. Va todo en un solo aviso, para que no salgan muchos letreros seguidos. */
  const anunciar = (nuevos: readonly (readonly string[])[]): string => {
    const con = nuevos.flatMap((ids, poblado) => (ids.length ? [{ poblado, ids }] : []));
    if (!con.length) return '';
    recetas = posibles();
    const texto = con.map(({ poblado, ids }) => `${nombre(poblado)}: ${resumir(ids)}`).join(' ');
    const { poblado, ids } = con[con.length - 1];
    sucesos.emitir('descubierto', { poblado, id: ids[ids.length - 1], texto });
    return texto;
  };
  const aprenderTodo = (p: Poblado): string[] => {
    const ids: string[] = [];
    while (p.abiertos.length) { const lote = p.abiertos; p.aprender(lote); ids.push(...lote); }
    return ids;
  };
  const trucos = (): Truco[] => [
    {
      id: 'descubrir', grupo: 'Poblados', nombre: 'Descubrir ya lo siguiente',
      opciones: poblados.map((_, i) => ({ id: String(i), nombre: nombre(i) })),
      usar(opcion) {
        const p = cual(Number(opcion)), id = p.abiertos[0];
        if (!id) return 'Ya no le queda nada por descubrir';
        p.aprender([id]);
        anunciar(poblados.map((x) => (x === p ? [id] : [])));
        return DESCUBRIMIENTOS[id].nombre;
      },
    },
    { id: 'descubrir_todo', grupo: 'Poblados', nombre: 'Descubrirlo todo', usar: () => anunciar(poblados.map(aprenderTodo)) || 'Ya no queda nada por descubrir' },
    {
      id: 'olvidar', grupo: 'Poblados', nombre: 'Olvidarlo todo',
      usar() {
        for (const p of poblados) p.olvidar();
        recetas = posibles();
        return 'Los poblados no saben nada. Lo que ya habían construido sigue en pie';
      },
    },
    {
      id: 'recetas', grupo: 'Poblados', nombre: 'Poder fabricarlo todo', elegida: () => (todas ? 'si' : 'no'),
      usar() { todas = !todas; recetas = posibles(); },
    },
  ];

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
      if (visto === reloj.dia) return;
      const nuevos: string[][] = poblados.map(() => []);
      for (; visto < reloj.dia; visto++) poblados.forEach((p, i) => { nuevos[i].push(...p.pasarDia()); });
      anunciar(nuevos);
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
    trucos,
    datos: () => Object.fromEntries(poblados.map((p, i) => [`Poblado ${i + 1}`, `${p.conocidos.length} descubrimientos`])),
  };
}
