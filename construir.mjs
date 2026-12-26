// Construye dist/index.html: un solo archivo con todo dentro.
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const { outputFiles } = await build({
  entryPoints: ['src/motor/arranque.ts'], bundle: true, minify: true, target: 'es2022', format: 'esm',
  write: false, logLevel: 'warning', legalComments: 'none',
});
const codigo = outputFiles[0].text.replaceAll('</script', '<\\/script');
const pagina = await readFile('src/motor/index.html', 'utf8');
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', pagina.replace('/*JUEGO*/', () => codigo));
console.log(`dist/index.html listo: ${Math.round(codigo.length / 1024)} KB`);
