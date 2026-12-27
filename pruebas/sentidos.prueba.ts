import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearSucesos, Estado, type Entorno } from '../src/comun/puerta.ts';
import { MEDIODIA } from '../src/motor/escena.ts';
import { aLaVista, crearSentidos, techoEn, type ArteVivo } from '../src/motor/sentidos.ts';

test('el techo de la lluvia es lo más alto que hay encima, también el agua', () => {
  assert.equal(techoEn((_x, y) => (y === 30 || y < 10 ? Estado.solido : Estado.aire), 0, 0, 12), 31);
  assert.equal(techoEn((_x, y) => (y < 10 ? Estado.liquido : Estado.aire), 0, 0, 12), 10);
});

test('solo se dibuja lo que puede verse, y primero lo cercano', () => {
  const en = (x: number, z: number) => ({ figura: 'lobo', x, y: 0, z, giro: 0, gesto: 'quieto' as const, fase: 0 });
  const r = aLaVista([en(0, -90), en(0, -120), en(0, 50), en(0, 10), en(5, -30)], { camara: { x: 0, y: 0, z: 0 }, giro: 0, lejos: 100 });
  assert.deepEqual(r.map((v) => v.z), [10, -30, -90]);
});

test('romper un bloque suena y suelta trozos; bajo tierra no llueve y con frío nieva', () => {
  const dicho: string[] = [], objeto = {} as import('three').Object3D;
  const arte: ArteVivo = {
    luzDe: () => MEDIODIA,
    crearCielo: () => ({ objeto, actualizar() {} }),
    crearFiguras: () => ({ objeto, pintar: (v) => { dicho.push(`figuras ${[...v].length}`); } }),
    crearParticulas: () => ({ objeto, soltar: (t, _x, _y, _z, n, a) => { dicho.push(`${t} ${n} ${a}`); }, clima: (t) => { dicho.push(t); }, avanzar() {} }),
    crearSonido: () => ({ activar() {}, oyente() {}, material: (q, a) => { dicho.push(`${q} ${a}`); }, voz() {}, efecto() {}, actualizar() {} }),
  };
  let grados = 10;
  const sucesos = crearSucesos(), en = { x: 0, y: 0, z: 0 };
  const entorno = {
    sucesos, jugador: en, reloj: { hora: 0.5 }, estadoEn: () => Estado.aire, vida: null,
    materia: { clima: { lluvia: 0.5, temperaturaEn: () => grados } },
  } as unknown as Entorno;
  (globalThis as { addEventListener?: unknown }).addEventListener ??= () => {};
  const s = crearSentidos(arte, entorno, [{ id: 'hierba', estado: Estado.solido, aspecto: 'cesped' }], 50);
  sucesos.emitir('hecho', { tipo: 'quitar', de: 'hierba', en });
  sucesos.emitir('hecho', { tipo: 'cazar', de: 'lobo', en });
  assert.deepEqual(dicho.splice(0), ['romper cesped', 'trozos 14 cesped']);
  const m = { camara: en, giro: 0, hondura: 0, fuego: 0, lejos: 100, vistas: [], jugando: true };
  s.avanzar(0.1, m);
  grados = -3;
  s.avanzar(2, m);
  s.avanzar(0.1, { ...m, hondura: 1 });
  assert.deepEqual(dicho, ['figuras 0', 'lluvia', 'figuras 0', 'nieve', 'figuras 0', 'nada']);
});
