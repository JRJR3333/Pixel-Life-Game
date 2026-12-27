import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearSucesos, DIA, type Celda, type Entorno, type Materia, type Vida } from '../src/comun/puerta.ts';
import { crearGenerador } from '../src/mundo/puerta.ts';
import { crearLuces, type Foco } from '../src/motor/luces.ts';
import { crearReloj } from '../src/motor/reloj.ts';
import { crearSuelo } from '../src/motor/suelo.ts';
import { crearVivo } from '../src/motor/vivo.ts';

const base = {
  semilla: 'x', sucesos: crearSucesos(), estadoEn: () => 0 as const, jugador: { x: 0, y: 0, z: 0 }, sueloEn: () => 200,
  cubos: { bloqueEn: () => 0, poner: () => true, ponerVarios(_: readonly (Celda & { bloque: number })[]) {} },
};

test('el reloj empieza de día, da la vuelta y sigue donde se guardó', () => {
  const r = crearReloj(null);
  assert.deepEqual([r.luz > 0.8, r.dia], [true, 0]);
  r.avanzar(DIA * 0.7); // medianoche
  assert.deepEqual([r.luz, r.dia, r.hora < 0.01], [0, 1, true]);
  assert.equal(crearReloj(r.segundos).hora, r.hora);
  assert.equal(crearReloj('roto').segundos, 0);
});

test('las partes se ven entre ellas al avanzar, y si una no puede guardar se queda lo que valía', () => {
  let visto: unknown, falla = false;
  const materia = (e: Entorno): Materia => {
    assert.equal(e.vida, null);
    return { clima: { lluvia: 0, temperaturaEn: () => 15 }, encender: () => false, avanzar() { visto = e.vida; }, guardar: () => 7 };
  };
  const vida = (_: Entorno, guardado: unknown) => ({
    avanzar() {}, guardar() { if (falla) throw new Error('prueba'); return Number(guardado) + 1; },
  }) as unknown as Vida;
  const v = crearVivo(base, { materia, vida }, { vida: 4, historia: 'de otra versión' });
  v.avanzar(10);
  assert.equal(visto, v.entorno.vida);
  assert.deepEqual(v.guardar(), { reloj: 10, materia: 7, vida: 5, historia: 'de otra versión' });
  const error = console.error;
  console.error = () => {};
  falla = true;
  assert.equal(v.guardar().vida, 5);
  console.error = error;
});

test('el suelo cuenta lo construido y lo cavado, y no los techos', () => {
  const gen = crearGenerador('prueba'), p = gen.nacimiento(), cambios = new Map<string, number>();
  const en = (x: number, y: number, z: number) => cambios.get(`${x},${y},${z}`);
  const suelo = crearSuelo(gen, () => -1, en, [false, true]);
  assert.equal(suelo(p.x, p.z), p.y);
  assert.equal(suelo(p.x + 8192, p.z - 8192), p.y);
  cambios.set(`${p.x},${p.y},${p.z}`, 1);
  cambios.set(`${p.x},${p.y + 9},${p.z}`, 1);
  assert.equal(suelo(p.x, p.z), p.y + 1);
  cambios.set(`${p.x},${p.y},${p.z}`, 0);
  cambios.set(`${p.x},${p.y - 1},${p.z}`, 0);
  assert.equal(suelo(p.x, p.z), p.y - 1);
});

test('una luz nueva espera a que se apague la que ocupa su sitio', () => {
  const foco = (clave: string, x: number): Foco => ({ clave, x, y: 0, z: 0, radio: 5 });
  let hay = [foco('a', 1)];
  const luces = crearLuces(1, () => hay), luz = luces.objeto.children[0] as import('three').PointLight;
  for (let i = 0; i < 20; i++) luces.actualizar(0.1);
  assert.deepEqual([luz.position.x, luz.intensity > 3], [1, true]);
  hay = [foco('b', 9)];
  luces.actualizar(0.3);
  assert.deepEqual([luz.position.x, luz.intensity < 3], [1, true]);
  for (let i = 0; i < 20; i++) luces.actualizar(0.1);
  assert.deepEqual([luz.position.x, luz.intensity > 3], [9, true]);
});

test('los trucos del tiempo solo van hacia delante, y los de las partes salen en la misma lista', () => {
  const materia = () => ({ clima: { lluvia: 0, temperaturaEn: () => 15 }, encender: () => false, avanzar() {}, trucos: () => [{ id: 'x', grupo: 'Clima', nombre: 'X', usar() {} }] }) as Materia;
  assert.equal(crearVivo(base, { materia }, {}).entorno.trucos, undefined);
  const v = crearVivo(base, { materia }, {}, true), { reloj } = v.entorno;
  const usar = (id: string, opcion: string) => { const t = v.entorno.trucos!().find((x) => x.id === id)!; t.usar(opcion); return t; };
  assert.equal(v.entorno.trucos!().at(-1)!.id, 'x');
  usar('hora', 'amanecer');
  assert.deepEqual([Math.abs(reloj.hora - 0.27) < 1e-6, reloj.dia], [true, 1]);
  usar('hora', 'medianoche');
  assert.deepEqual([reloj.dia, reloj.luz], [2, 0]);
  usar('saltar', 'cinco');
  assert.equal(reloj.dia, 7);
  assert.equal(usar('ritmo', '60').elegida!(), '60');
  const antes = reloj.segundos;
  v.avanzar(1);
  assert.equal(Math.round(reloj.segundos - antes), 60);
});
