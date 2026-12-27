import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearSucesos } from '../src/comun/puerta.ts';

test('los sucesos llegan a quien escucha, hasta que deja de escuchar', () => {
  const s = crearSucesos(), oido: string[] = [];
  s.emitir('aviso', { texto: 'nadie escucha' });
  const callar = s.escuchar('aviso', ({ texto }) => { oido.push(texto); });
  s.escuchar('recibe', ({ id }) => { oido.push(id); });
  s.emitir('aviso', { texto: 'hola' });
  callar();
  s.emitir('aviso', { texto: 'adiós' });
  s.emitir('recibe', { id: 'palo', cantidad: 2 });
  assert.deepEqual(oido, ['hola', 'palo']);
});
