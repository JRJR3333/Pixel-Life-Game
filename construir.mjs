// Construye dist/index.html: un solo archivo con todo dentro.
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const comun = { bundle: true, minify: true, target: 'es2022', write: false, logLevel: 'warning', legalComments: 'none' };
// El hilo que genera el terreno va dentro del juego, como texto.
const obrero = await build({ ...comun, entryPoints: ['src/motor/obrero.ts'], format: 'iife' });
const { outputFiles } = await build({
  ...comun, entryPoints: ['src/motor/arranque.ts'], format: 'esm',
  define: {
    CODIGO_OBRERO: JSON.stringify(obrero.outputFiles[0].text),
    // Con CON_VIDA=1 sale la versión privada: lo que aún no ha aprobado Juan no se enciende en lo publicado.
    CON_VIDA: String(process.env.CON_VIDA === '1'),
    CON_TRUCOS: String(process.env.CON_VIDA === '1' && process.env.CON_TRUCOS !== '0'),
  },
});
const codigo = outputFiles[0].text.replaceAll('</script', '<\\/script');
let pagina = await readFile('src/motor/index.html', 'utf8');
// El nombre nuevo sale con la versión privada hasta que se publique.
if (process.env.CON_VIDA === '1') pagina = pagina.replace('<title>Pixel Life Game</title>', '<title>Pixel Life</title>');
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', pagina.replace('/*JUEGO*/', () => codigo));
console.log(`dist/index.html listo: ${Math.round(codigo.length / 1024)} KB`);
