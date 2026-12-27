// Lo que sabe un poblado y cómo aprende: una tirada al día por cada descubrimiento abierto.
import { FICHA_RITMO, leerFicha } from './ajustes.ts';
import { type Accion, DESCUBRIMIENTOS, ERAS, type Era, type Mejoras, revisar } from './fichas.ts';

revisar(DESCUBRIMIENTOS, ERAS);
const RITMO = leerFicha('ritmo', FICHA_RITMO);
const IDS = Object.keys(DESCUBRIMIENTOS);

/** Lo que se guarda. */
export interface PobladoGuardado {
  dia: number;
  /** Día en que se descubrió cada cosa. */
  sabe: Record<string, number>;
  /** Cuentas de cada lección, en el orden de su ficha. */
  cuentas: Record<string, number[]>;
}

/** De 0 a 1. Depende solo del texto: repetir el día, o recargar la partida, da la misma suerte. */
export function suerte(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}

const esNumero = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export class Poblado {
  private dia = 0;
  private readonly sabe = new Map<string, number>();
  private readonly cuentas = new Map<string, number[]>();
  /** Calculado al cambiar lo que sabe, porque se consulta en cada imagen. */
  mejoras!: Readonly<Mejoras>;
  era!: Era;
  abiertos!: readonly string[];

  private readonly sal: string;

  constructor(sal: string) {
    this.sal = sal;
    this.recalcular();
  }

  conoce(id: string): boolean { return this.sabe.has(id); }
  get conocidos(): string[] { return IDS.filter((id) => this.sabe.has(id)); }

  private recalcular(): void {
    const m: Mejoras = { comida: 0, salud: 0, cobijo: 0, produccion: 0, saber: 0 };
    for (const id of this.conocidos) {
      for (const [cual, v] of Object.entries(DESCUBRIMIENTOS[id].mejora)) {
        const c = cual as keyof Mejoras;
        m[c] = Math.min(RITMO.topeMejora, m[c] + v);
      }
    }
    this.mejoras = m;
    this.era = ERAS.filter((x) => x.abre === null || this.sabe.has(x.abre)).at(-1)!;
    this.abiertos = IDS.filter((id) => !this.sabe.has(id) && DESCUBRIMIENTOS[id].necesita.every((n) => this.sabe.has(n)));
  }

  ayudado(id: string): boolean {
    const c = this.cuentas.get(id);
    return !!c && DESCUBRIMIENTOS[id].lecciones.some((l, i) => c[i] >= l.veces);
  }

  /** La lección más avanzada: cuánto lleva y cuánto pide. */
  avance(id: string): { lleva: number; pide: number } {
    const c = this.cuentas.get(id), filas = DESCUBRIMIENTOS[id].lecciones.map((l, i) => ({ lleva: Math.min(c?.[i] ?? 0, l.veces), pide: l.veces }));
    return filas.reduce((a, b) => (b.lleva / b.pide > a.lleva / a.pide ? b : a));
  }

  /** De 0 a 100, en la próxima tirada. */
  probabilidad(id: string): number {
    const abierto = Math.max(0, ...DESCUBRIMIENTOS[id].necesita.map((n) => this.sabe.get(n)!));
    return Math.min(100, RITMO.probabilidad + RITMO.espera * (this.dia - abierto) + (this.ayudado(id) ? RITMO.ayuda : 0));
  }

  /** Pasa un día. Devuelve lo que se ha descubierto. */
  pasarDia(): string[] {
    const nuevos = this.abiertos.filter((id) => suerte(`${this.sal}/${id}/${this.dia + 1}`) * 100 < this.probabilidad(id));
    for (const id of this.abiertos) if (this.ayudado(id)) this.cuentas.delete(id); // la ayuda vale para una tirada
    this.dia++;
    if (nuevos.length) this.aprender(nuevos);
    return nuevos;
  }

  aprender(ids: readonly string[]): void {
    for (const id of ids) { this.sabe.set(id, this.dia); this.cuentas.delete(id); }
    this.recalcular();
  }

  /** Como en una partida nueva. */
  olvidar(): void {
    this.dia = 0;
    this.sabe.clear();
    this.cuentas.clear();
    this.recalcular();
  }

  /** Los abiertos a los que esta acción aún puede ayudar hoy. */
  aprenderia(accion: Accion, de: string): string[] {
    return this.abiertos.filter((id) => !this.ayudado(id) && DESCUBRIMIENTOS[id].lecciones.some((l) => l.accion === accion && l.de.includes(de)));
  }

  /** Alguien ha visto al jugador. Devuelve los descubrimientos que quedan ayudados con esto. */
  ver(accion: Accion, de: string): string[] {
    return this.aprenderia(accion, de).filter((id) => {
      const { lecciones } = DESCUBRIMIENTOS[id], c = this.cuentas.get(id) ?? lecciones.map(() => 0);
      lecciones.forEach((l, i) => { if (l.accion === accion && l.de.includes(de)) c[i]++; });
      this.cuentas.set(id, c);
      return this.ayudado(id);
    });
  }

  guardar(): PobladoGuardado {
    return { dia: this.dia, sabe: Object.fromEntries(this.sabe), cuentas: Object.fromEntries([...this.cuentas].map(([id, c]) => [id, [...c]])) };
  }

  /** Lo que no se entienda se deja como al empezar. Un descubrimiento sin ficha se conserva, pero no hace nada. */
  cargar(g: unknown): void {
    if (!esObjeto(g) || !esNumero(g.dia)) return;
    this.dia = g.dia;
    if (esObjeto(g.sabe)) for (const [id, d] of Object.entries(g.sabe)) if (esNumero(d)) this.sabe.set(id, Math.min(d, this.dia));
    if (esObjeto(g.cuentas)) {
      for (const [id, c] of Object.entries(g.cuentas)) {
        // Si la ficha ha cambiado de lecciones, la cuenta empieza de nuevo.
        if (Object.hasOwn(DESCUBRIMIENTOS, id) && Array.isArray(c) && c.length === DESCUBRIMIENTOS[id].lecciones.length && c.every(esNumero)) this.cuentas.set(id, [...c]);
      }
    }
    this.recalcular();
  }
}
