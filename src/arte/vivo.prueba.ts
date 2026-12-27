import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Vista } from '../comun/puerta.ts';
import { luzDe } from './cielo.ts';
import { crearFiguras } from './dibujo-figuras.ts';
import { GENES, medidas, montar, UTILES } from './figuras.ts';
import { crearParticulas } from './particulas.ts';
import { posar } from './posturas.ts';
import { capasDe, componer, familiaDe, seguirPeligro, sinSonido, vozDe } from './sonidos.ts';

const GESTOS: Vista['gesto'][] = ['quieto', 'andar', 'correr', 'golpear', 'sentado', 'dormir', 'comer', 'nadar', 'volar', 'colocar', 'atender', 'acechar', 'recoger', 'tallar'];
const seres = Object.keys(GENES);
const vista = (v: Partial<Vista>): Vista => ({ figura: 'persona', x: 0, y: 0, z: 0, giro: 0, gesto: 'quieto', fase: 0, ...v });

test('todas las figuras se montan a cualquier edad, y cada pieza cuelga de una anterior', () => {
  for (const f of [...seres, ...Object.keys(UTILES)])
    for (const edad of [0, 0.5, 1])
      montar(f, edad).piezas.forEach((p, i) => {
        assert.ok(p.de < i, f);
        assert.ok(p.caja.every((v) => v > 0), `${f}, ${p.papel}`);
      });
  assert.throws(() => montar('dragon'), /dragon/);
});

test('los tamaños son de verdad: la persona mide lo que el jugador y las crías son menores', () => {
  assert.ok(Math.abs(medidas('persona').alto - 1.75) < 0.01);
  for (const f of seres) assert.ok(medidas(f, 0).alto < medidas(f, 1).alto, f);
  assert.ok(medidas('oso').alto > medidas('lobo').alto && medidas('lobo').alto > medidas('conejo').alto);
});

test('todas las posturas dan ángulos válidos', () => {
  for (const f of seres)
    for (const g of GESTOS)
      for (const fase of [0, 0.4, 7, 1e5]) {
        const p = posar(f, g, fase, 0.5, 0.2);
        for (const { papel } of montar(f).piezas) assert.ok(p.giro(papel).every(Number.isFinite), `${f}, ${g}, ${papel}`);
      }
});

test('las figuras van en una sola orden, no pasan de su tope y aguantan bloques en la mano', () => {
  const f = crearFiguras(2), malla = f.objeto as unknown as { count: number };
  f.pintar([vista({ mano: 'hacha' }), vista({ mano: 'tierra', oficio: 'cazador' })]);
  const dos = malla.count;
  assert.ok(dos > 40);
  f.pintar(Array.from({ length: 50 }, () => vista({})));
  assert.equal(malla.count, 68);
  f.pintar([]);
  assert.equal(malla.count, 0);
  f.destruir();
});

test('un bloque suelto es un cubo pequeño, y lo desconocido sale gris y avisa una vez sin parar el juego', (t) => {
  const avisos = t.mock.method(console, 'warn', () => {});
  const f = crearFiguras(9), malla = f.objeto as unknown as { count: number }, p = crearParticulas(20);
  f.pintar([vista({ figura: 'tierra' }), vista({ figura: 'tronco' })]);
  assert.equal(malla.count, 2);
  assert.equal(avisos.mock.callCount(), 0);
  for (let i = 0; i < 3; i++) f.pintar([vista({ figura: 'cosa_rara', gesto: 'dormir' }), vista({ mano: 'cosa_rara' })]);
  assert.ok(malla.count > 2);
  p.soltar('trozos', 0, 0, 0, 3, 'cosa_rara');
  assert.ok(medidas('tierra').alto > 0);
  assert.equal(avisos.mock.callCount(), 1);
});

test('la luz cambia sin saltos, de noche se ve y el sol va de este a oeste', () => {
  let antes = luzDe(0, 0);
  for (let i = 1; i <= 2400; i++) {
    const l = luzDe(i / 2400, 0);
    assert.ok(Math.abs(l.ambiente - antes.ambiente) < 0.03 && Math.abs(l.fuerza - antes.fuerza) < 0.12, `hora ${i / 2400}`);
    // La luz solo cambia de lado cuando está apagada.
    if (Math.abs(l.hacia.x - antes.hacia.x) > 0.2) assert.ok(l.fuerza < 0.1);
    antes = l;
  }
  assert.ok(luzDe(0, 1).ambiente > 0.6);
  assert.ok(luzDe(0.3, 0).hacia.x > 0 && luzDe(0.7, 0).hacia.x < 0);
});

test('las partículas no pasan de su tope y se acaban', () => {
  const p = crearParticulas(100), malla = p.objeto as unknown as { count: number }, aqui = { x: 0, y: 0, z: 0 };
  p.soltar('trozos', 0, 0, 0, 500, 'hierba');
  p.clima('lluvia', 1, () => -50);
  p.avanzar(0.01, aqui);
  assert.ok(malla.count <= 100 && malla.count > 40);
  p.clima('nada', 0, () => 0);
  for (let i = 0; i < 100; i++) p.avanzar(0.05, aqui);
  assert.equal(malla.count, 0);
});

test('todo bloque suena a algo y todo animal tiene voz', () => {
  assert.deepEqual(sinSonido(), []);
  assert.ok(familiaDe('no_existe'));
  for (const f of seres) if (f !== 'pez') for (const a of ['tranquilo', 'alerta', 'herido'] as const) assert.ok(vozDe(f, a), f);
});

test('la música sigue al peligro: sube en 2 s, baja en 8 y apaga la melodía', () => {
  let p = 0;
  for (let i = 0; i < 20; i++) p = seguirPeligro(p, 100, 0.1);
  assert.equal(p, 100);
  for (let i = 0; i < 79; i++) p = seguirPeligro(p, 0, 0.1);
  assert.ok(p > 0 && seguirPeligro(p, 0, 0.2) === 0);
  assert.deepEqual(capasDe(0), { calma: 1, grave: 0, tambor: 0 });
  assert.equal(capasDe(40).tambor, 0);
  assert.deepEqual(capasDe(100), { calma: 0, grave: 1, tambor: 1 });
  assert.deepEqual(componer(3), componer(3));
  assert.ok(componer(3).notas.length > 20);
});
