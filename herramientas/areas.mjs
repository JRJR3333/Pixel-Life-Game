// Comprueba que una propuesta de cambio toca solo la carpeta de su área y que esa área trabaja en la fase actual.
// GitHub ejecuta siempre la versión de la rama principal. Solo lee la lista de archivos; nunca ejecuta lo propuesto.
import { readFileSync } from 'node:fs';

/** El área sale de la rama (area-3/salto) o, si la rama no lo dice, del título (area-3: salto). */
export function areaDe(rama, titulo) {
  const deRama = /^area-(\d+)\//.exec(rama)?.[1];
  const deTitulo = /^area-(\d+):/.exec(titulo)?.[1];
  if (deRama && deTitulo && deRama !== deTitulo) return undefined;
  return deRama ?? deTitulo;
}

/** `archivos`: rutas cambiadas, incluido el nombre antiguo de los archivos movidos. */
export function revisar({ rama, titulo, archivos }, { fase, trabajan, carpetas }) {
  const area = areaDe(rama, titulo);
  if (!area || !Object.hasOwn(carpetas, area))
    return ['No se sabe de qué área es. La rama debe empezar por "area-3/" o el título por "area-3:", con un área que exista y sin contradecirse.'];
  const fallos = [];
  if (!trabajan.includes(Number(area))) fallos.push(`El área ${area} no trabaja en la fase ${fase}.`);
  for (const archivo of archivos) {
    const duena = Object.keys(carpetas).find((a) => carpetas[a].some((c) => archivo.startsWith(c)));
    // Lo que está fuera de src es del área 1. Una carpeta de src sin dueña no es de nadie.
    const permitido = duena ? duena === area : area === '1' && !archivo.startsWith('src/');
    if (!permitido) fallos.push(`${archivo}: no es del área ${area}${duena ? `, es del área ${duena}` : ''}.`);
  }
  return fallos;
}

async function pedir(ruta) {
  const r = await fetch(`${process.env.GITHUB_API_URL}/repos/${process.env.GITHUB_REPOSITORY}/${ruta}`, {
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json' },
  });
  if (!r.ok) throw new Error(`GitHub respondió ${r.status} a ${ruta}`);
  return r.json();
}

if (import.meta.filename === process.argv[1]) {
  const numero = Number(process.env.PROPUESTA);
  const propuesta = await pedir(`pulls/${numero}`);
  const cambios = [];
  for (let pagina = 1; ; pagina++) {
    const lote = await pedir(`pulls/${numero}/files?per_page=100&page=${pagina}`);
    cambios.push(...lote);
    if (lote.length < 100) break;
  }
  const fallos = revisar({
    rama: propuesta.head.ref,
    titulo: propuesta.title,
    archivos: cambios.flatMap((c) => (c.previous_filename ? [c.previous_filename, c.filename] : [c.filename])),
  }, JSON.parse(readFileSync(new URL('areas.json', import.meta.url), 'utf8')));
  // GitHub corta la lista en 3.000 archivos: si falta alguno, no se puede dar por bueno.
  if (cambios.length !== propuesta.changed_files) fallos.push('La lista de archivos está incompleta; divide el cambio.');
  for (const f of fallos) console.error(f);
  console.log(fallos.length ? `${fallos.length} fallos` : 'El cambio toca solo su área');
  process.exitCode = fallos.length ? 1 : 0;
}
