import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
// @ts-expect-error herramienta sin tipos
import { revisar } from '../herramientas/areas.mjs';

const normas = JSON.parse(readFileSync(new URL('../herramientas/areas.json', import.meta.url), 'utf8'));
const reglas = { ...normas, fase: 1, trabajan: [1, 3] };
const fallos = (rama: string, archivos: string[], titulo = 'cambio'): number =>
  revisar({ rama, titulo, archivos }, reglas).length;

test('cada área cambia solo su carpeta', () => {
  assert.equal(fallos('area-3/salto', ['src/jugador/cuerpo.ts']), 0);
  assert.equal(fallos('area-3/salto', ['src/jugador/cuerpo.ts', 'src/mundo/agua.ts']), 1);
  assert.equal(fallos('area-3/salto', ['src/jugador2/a.ts']), 1);
  assert.equal(fallos('area-1/pista', ['src/motor/pista.ts', 'src/comun/puerta.ts', 'package.json']), 0);
  assert.equal(fallos('area-1/pista', ['src/jugador/cuerpo.ts']), 1);
  assert.equal(fallos('area-1/pista', ['src/nueva/a.ts']), 1);
});

test('solo el área 1 cambia la comprobación', () => {
  assert.equal(fallos('area-3/x', ['herramientas/areas.json', '.github/workflows/areas.yml']), 2);
});

test('el área sale de la rama o del título, sin contradecirse', () => {
  assert.equal(fallos('claude/hilo', ['src/jugador/cuerpo.ts'], 'area-3: salto'), 0);
  assert.equal(fallos('claude/hilo', ['src/jugador/cuerpo.ts']), 1);
  assert.equal(fallos('area-1/x', ['src/jugador/cuerpo.ts'], 'area-3: salto'), 1);
  assert.equal(fallos('area-9/x', ['src/jugador/cuerpo.ts']), 1);
});

test('las áreas que no trabajan en la fase actual esperan', () => {
  assert.equal(fallos('area-2/agua', ['src/mundo/agua.ts']), 1);
});
