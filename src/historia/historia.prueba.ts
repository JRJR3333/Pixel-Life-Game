import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearSucesos, DIA, type Entorno, type Vida } from '../comun/puerta.ts';
import { BLOQUES } from '../mundo/puerta.ts';
import { leerFicha } from './ajustes.ts';
import { type Descubrimiento, DESCUBRIMIENTOS, ERAS, revisar } from './fichas.ts';
import { suerte } from './poblado.ts';
import { crearHistoria, UTILES } from './puerta.ts';
import { RECETAS, revisarUtiles } from './utiles.ts';

const IDS = Object.keys(DESCUBRIMIENTOS), en = { x: 1, y: 2, z: 3 };
interface Aviso { tipo: string; poblado: number; id: string; texto: string }
/** Un mundo de mentira con lo justo: reloj, sucesos y alguien que mira. */
function nueva({ semilla = 'prueba', guardado = null as unknown, testigo = (): number | null => 0, dia = 0 } = {}) {
  const avisos: Aviso[] = [], sucesos = crearSucesos(), reloj = { dia, segundos: 0, hora: 0, luz: 0 };
  sucesos.escuchar('descubierto', (s) => { avisos.push({ tipo: 'descubierto', ...s }); });
  sucesos.escuchar('ayuda', (s) => { avisos.push({ tipo: 'ayuda', ...s }); });
  const h = crearHistoria({ semilla, reloj, sucesos, vida: { testigo } as unknown as Vida } as unknown as Entorno, guardado);
  return {
    h, avisos,
    hasta(d: number) { reloj.dia = d; h.avanzar(0.016); },
    hacer(tipo: 'quitar' | 'poner' | 'golpear' | 'cazar' | 'encender' | 'fabricar' | 'comer', de: string) { sucesos.emitir('hecho', { tipo, de, en }); },
    /** Hace la primera lección de un descubrimiento. */
    ayudar(id: string) {
      const l = DESCUBRIMIENTOS[id].lecciones[0];
      for (let i = 0; i < l.veces; i++) this.hacer(l.accion, l.de[0]);
    },
    texto: () => JSON.stringify(h.guardar!()),
  };
}

test('fichas: las de verdad valen y los errores dicen dónde están', () => {
  revisar(DESCUBRIMIENTOS, ERAS);
  const con = (cambio: Partial<Descubrimiento>) => () => revisar({ ...DESCUBRIMIENTOS, fuego: { ...DESCUBRIMIENTOS.fuego, ...cambio } }, ERAS);
  assert.throws(con({ necesita: ['rueda'] }), /fuego\.necesita.*«rueda»/);
  assert.throws(con({ necesita: ['comida_caliente'] }), /círculo/);
  assert.throws(con({ mejora: { salud: 51 } }), /fuego\.mejora\.salud/);
  assert.throws(con({ era: 'luna' }), /fuego\.era/);
  assert.throws(con({ lecciones: [] }), /fuego\.lecciones/);
  assert.throws(() => leerFicha('x', { a: { valor: 3, min: 0, max: 2, unidad: '%' } }), /x, a/);
});

test('lo que se pide al jugador se puede hacer con los bloques que hay', () => {
  for (const [id, d] of Object.entries(DESCUBRIMIENTOS)) {
    const l = d.lecciones[0];
    assert.ok(l.veces === 1 || d.ayuda.includes(String(l.veces)), `${id}: el texto no dice ${l.veces}`);
    if (l.accion !== 'poner' && l.accion !== 'quitar') continue;
    const bloque = BLOQUES.find((b) => b.id === l.de[0]);
    assert.ok(bloque?.golpes, `${id}: ${l.de[0]} no se puede coger`);
    if (l.accion === 'poner') assert.ok(BLOQUES.some((b) => b.golpes && b.suelta === l.de[0]), `${id}: nada suelta ${l.de[0]}`);
  }
});

test('cada lección se puede dar: lo que se fabrica tiene receta para entonces', () => {
  for (const [id, d] of Object.entries(DESCUBRIMIENTOS)) {
    for (const l of d.lecciones.filter((x) => x.accion === 'fabricar')) {
      for (const x of l.de) assert.ok(RECETAS.some((r) => r.da.id === x && r.sabe === id), `${id}: no se puede fabricar ${x} a tiempo`);
    }
  }
});

test('útiles y recetas: los errores dicen dónde están', () => {
  const bloques = BLOQUES.map((b) => b.id), r = RECETAS[0], [u] = UTILES;
  assert.throws(() => revisarUtiles([{ ...u, dano: 101 }], [], bloques), /palo\.dano/);
  assert.throws(() => revisarUtiles(UTILES, [r, r], bloques), /repetida/);
  assert.throws(() => revisarUtiles(UTILES, [{ ...r, pide: [{ id: 'oro', cantidad: 1 }] }], bloques), /palo.*«oro»/);
  assert.throws(() => revisarUtiles(UTILES, [{ ...r, junto: 'horno' }], bloques), /«horno»/);
  assert.throws(() => revisarUtiles(UTILES, [{ ...r, sabe: 'rueda' }], bloques), /«rueda»/);
});

test('se fabrica lo que algún poblado sabe o está a punto de descubrir', () => {
  const p = nueva(), hay = (id: string) => p.h.recetas.some((r) => r.id === id);
  assert.deepEqual(['palo', 'mesa', 'hacha', 'antorcha', 'lanza', 'abrigo', 'cuenco'].filter(hay), ['palo', 'mesa', 'hacha', 'antorcha']);
  for (let d = 1; !p.h.conoce(0, 'piedra_tallada') && !p.h.conoce(1, 'piedra_tallada'); d++) p.hasta(d);
  assert.ok(hay('lanza'));
  assert.equal(p.h.recetas, p.h.recetas);
  p.hasta(100);
  assert.equal(p.h.recetas.length, RECETAS.length);
  assert.equal(nueva({ guardado: p.h.guardar!() }).h.recetas.length, RECETAS.length);
});

test('se descubre todo, en orden, y al final empieza la era siguiente', () => {
  const p = nueva();
  assert.equal(p.h.topePersonas(0), 15);
  for (let d = 1; d <= 100; d++) p.hasta(d);
  for (const n of [0, 1]) {
    const orden = Object.entries((p.h.guardar!() as { poblados: { sabe: Record<string, number> }[] }).poblados[n].sabe).sort((a, b) => a[1] - b[1]).map(([id]) => id);
    assert.deepEqual([...orden].sort(), [...IDS].sort());
    for (const id of orden) for (const x of DESCUBRIMIENTOS[id].necesita) assert.ok(orden.indexOf(x) < orden.indexOf(id));
    assert.equal(p.h.topePersonas(n), 30);
    assert.equal(p.h.avance(n).problema, null);
    assert.equal(p.h.avance(n).era, 'Era de las aldeas');
    assert.deepEqual(p.h.mejoras(n), { comida: 80, salud: 60, cobijo: 40, produccion: 20, saber: 20 });
  }
});

test('solo se tira al cambiar de día, y muchos días de golpe dan lo mismo que uno a uno', () => {
  const a = nueva(), b = nueva(), antes = a.texto();
  for (let i = 0; i < 50; i++) a.hasta(0);
  assert.equal(a.texto(), antes);
  for (let d = 1; d <= 12; d++) { a.hasta(d); a.hasta(d); }
  b.hasta(12);
  assert.equal(a.texto(), b.texto());
  assert.equal(b.avisos.length, 1); // un solo letrero
});

/** Una semilla en la que al poblado 0 no le sale el fuego el primer día si la probabilidad no pasa de `hasta`, pero sí con más. */
const semillaEntre = (desde: number, hasta: number) => Array.from({ length: 999 }, (_, i) => `s${i}`)
  .find((s) => { const v = suerte(`${s}/0/fuego/1`) * 100; return v >= desde && v < hasta; })!;

test('ayudar cuenta si alguien lo ve, y solo para la tirada de ese día', () => {
  const semilla = semillaEntre(20, 40);
  const sola = nueva({ semilla });
  sola.hasta(1);
  assert.equal(sola.h.conoce(0, 'fuego'), false);
  const ciega = nueva({ semilla, testigo: () => null });
  ciega.ayudar('fuego');
  ciega.hasta(1);
  assert.equal(ciega.h.conoce(0, 'fuego'), false);
  assert.equal(ciega.avisos.length, ciega.avisos.filter((a) => a.tipo === 'descubierto').length);
  const vista = nueva({ semilla });
  vista.ayudar('fuego');
  vista.hasta(1);
  assert.equal(vista.h.conoce(0, 'fuego'), true);

  // Ayudar tres veces el mismo día no suma más que una, y a la mañana siguiente hay que volver a hacerlo.
  const c = nueva({ semilla: semillaEntre(40, 101) });
  for (let i = 0; i < 3; i++) c.ayudar('fuego');
  assert.equal(c.avisos.filter((a) => a.tipo === 'ayuda').length, 1);
  assert.match(c.h.avance(0).ayuda!, /ya te han visto/);
  assert.equal(c.h.avance(1).ayuda, DESCUBRIMIENTOS.fuego.ayuda);
  c.hasta(1);
  assert.equal(c.h.conoce(0, 'fuego'), false);
  assert.equal(c.h.avance(0).ayuda, DESCUBRIMIENTOS.fuego.ayuda);
  c.hacer('poner', 'tronco');
  assert.match(c.h.avance(0).ayuda!, /Llevas 1 de 4/);
});

test('no se pregunta quién mira si lo hecho no sirve de nada', () => {
  let veces = 0;
  const p = nueva({ testigo: () => { veces++; return 0; } });
  p.hacer('quitar', 'arena');
  p.hacer('quitar', 'hierba'); // el cultivo aún no está abierto
  assert.equal(veces, 0);
  p.hacer('quitar', 'piedra');
  assert.equal(veces, 1);
});

test('guardar y cargar sigue igual, sin repetir ni saltarse días', () => {
  const seguida = nueva();
  seguida.hasta(5);
  seguida.hacer('poner', 'tierra');
  const texto = seguida.texto();
  assert.ok(texto.length < 1024);
  const otra = nueva({ guardado: JSON.parse(texto), dia: 5 });
  otra.hasta(5);
  assert.equal(otra.texto(), texto);
  otra.hasta(9);
  seguida.hasta(9);
  assert.equal(otra.texto(), seguida.texto());
});

test('un guardado estropeado no para el juego, y un descubrimiento desconocido se conserva', (t) => {
  t.mock.method(console, 'error', () => {});
  for (const guardado of ['x', 3, [], { version: 9 }, { version: 1, poblados: [null, { dia: -1 }, 3] },
    { version: 1, poblados: [{ dia: 2, sabe: { fuego: 'x' }, cuentas: { fuego: [1], lanza: 7 } }] }]) {
    const p = nueva({ guardado });
    assert.equal(p.h.conoce(0, 'fuego'), false);
    p.hasta(3);
    p.h.avance(0);
  }
  const p = nueva({ guardado: { version: 1, poblados: [{ dia: 4, sabe: { teletransporte: 2, fuego: 3 }, cuentas: {} }] } });
  assert.equal(p.h.conoce(0, 'fuego'), true);
  assert.deepEqual(p.h.avance(0).sabe, ['Fuego']);
  assert.match(p.texto(), /teletransporte/);
  assert.throws(() => p.h.conoce(0, 'teletransporte'), /teletransporte/);
  assert.throws(() => p.h.mejoras(2), /poblado 2/);
});

test('trucos: descubrir lo siguiente, todo, olvidar y abrir las recetas', () => {
  const p = nueva(), usar = (id: string, opcion?: string) => p.h.trucos!().find((t) => t.id === id)!.usar(opcion);
  assert.equal(usar('descubrir', '1'), 'Fuego');
  assert.deepEqual([p.h.conoce(0, 'fuego'), p.h.conoce(1, 'fuego')], [false, true]);
  assert.deepEqual(p.avisos, [{ tipo: 'descubierto', poblado: 1, id: 'fuego', texto: 'Poblado 2: Han descubierto el fuego.' }]);
  assert.ok(p.h.recetas.some((r) => r.id === 'cuenco'));

  usar('descubrir_todo');
  assert.equal(p.avisos.length, 2);
  for (const n of [0, 1]) assert.equal(p.h.avance(n).sabe.length, IDS.length);
  assert.match(p.avisos[1].texto, /^Poblado 1: 8 descubrimientos; el último, cultivo\. Poblado 2: 7 descubrimientos; el último, cultivo\.$/);
  assert.match(String(usar('descubrir', '0')), /nada por descubrir/);
  assert.match(String(usar('descubrir_todo')), /nada por descubrir/);
  assert.equal(p.avisos.length, 2);

  p.hasta(30);
  usar('olvidar');
  assert.equal(p.texto(), nueva().texto());
  assert.equal(p.h.recetas.length, nueva().h.recetas.length);
  // Vuelve a costar lo mismo que en una partida nueva, aunque hayan pasado muchos días.
  const otra = nueva();
  p.hasta(33);
  otra.hasta(3);
  assert.equal(p.texto(), otra.texto());

  const q = nueva(), antes = q.texto(), t = q.h.trucos!().find((x) => x.id === 'recetas')!;
  t.usar();
  assert.equal(t.elegida!(), 'si');
  assert.equal(q.h.recetas.length, RECETAS.length);
  assert.equal(q.texto(), antes);
  t.usar();
  assert.equal(t.elegida!(), 'no');
  assert.ok(q.h.recetas.length < RECETAS.length);
});

test('el ritmo es el aceptado: unas 3,4 h sin ayuda y 2,4 h con ella', (t) => {
  const horas = (conAyuda: boolean) => {
    let suma = 0;
    const N = 1500;
    for (let s = 0; s < N; s++) {
      const p = nueva({ semilla: `mundo ${s}` });
      let dia = 0;
      while (!p.h.conoce(0, 'cultivo')) {
        if (conAyuda) for (const id of IDS) p.ayudar(id);
        p.hasta(++dia);
      }
      suma += dia;
    }
    return suma / N * DIA / 3600;
  };
  const sola = horas(false), ayudada = horas(true);
  t.diagnostic(`sin ayuda ${sola.toFixed(2)} h, con ayuda ${ayudada.toFixed(2)} h`);
  assert.ok(Math.abs(sola - 3.4) < 0.25, `${sola} h`);
  assert.ok(Math.abs(ayudada - 2.4) < 0.25, `${ayudada} h`);
});
