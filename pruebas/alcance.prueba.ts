import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearAlcance } from '../src/motor/alcance.ts';

const durante = (a: ReturnType<typeof crearAlcance>, ms: number, segundos: number) => {
  for (let t = 0; t < segundos * 1000; t += ms) {
    const antes = a.metros;
    a.anotar(ms);
    assert.ok(antes - a.metros <= ms * 0.008 + 1e-9, 'la distancia no salta');
  }
};

test('a 30 imágenes por segundo o más no se acorta la vista', () => {
  const a = crearAlcance(128, 64);
  durante(a, 16.7, 60);
  durante(a, 33.4, 60);
  assert.equal(a.metros, 128);
});

test('si va lento, se acorta poco a poco hasta el mínimo', () => {
  const a = crearAlcance(128, 64);
  durante(a, 50, 7);
  assert.equal(a.metros, 128);
  durante(a, 50, 15);
  assert.equal(a.metros, 96);
  durante(a, 50, 120);
  assert.equal(a.metros, 64);
});
