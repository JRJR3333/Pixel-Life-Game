// Comprueba que cada área usa de las demás solo su puerta.ts. Uso: node herramientas/limites.mjs [carpeta]
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const AREAS = ['comun', 'motor', 'mundo', 'jugador', 'poblados', 'historia', 'arte'];
const IMPORTA = /(?:\bfrom\s*|\bimport\s*\(?\s*)(['"`])([^'"`]+)\1/g;

export function buscarFallos(raiz) {
  const fallos = [];
  for (const entrada of readdirSync(raiz, { recursive: true, withFileTypes: true })) {
    if (!entrada.isFile()) continue;
    const archivo = join(entrada.parentPath, entrada.name);
    const area = relative(raiz, archivo).split(sep)[0];
    if (!AREAS.includes(area)) { fallos.push(`${archivo}: no está en la carpeta de ningún área`); continue; }
    if (!/\.[cm]?[jt]s$/.test(entrada.name)) continue;
    for (const [, , destino] of readFileSync(archivo, 'utf8').matchAll(IMPORTA)) {
      if (!destino.startsWith('.')) continue;
      const partes = relative(raiz, resolve(dirname(archivo), destino)).split(sep);
      if (partes[0] === area) continue;
      if (area === 'comun') fallos.push(`${archivo}: comun no puede usar ${destino}`);
      else if (!AREAS.includes(partes[0]) || partes.length !== 2 || partes[1] !== 'puerta.ts')
        fallos.push(`${archivo}: usa ${destino}; de otra área solo se puede usar su puerta.ts`);
    }
  }
  return fallos;
}

if (import.meta.filename === process.argv[1]) {
  const fallos = buscarFallos(resolve(process.argv[2] ?? 'src'));
  for (const f of fallos) console.error(f);
  console.log(fallos.length ? `${fallos.length} fallos` : 'Límites entre áreas correctos');
  process.exitCode = fallos.length ? 1 : 0;
}
