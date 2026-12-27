import assert from 'node:assert/strict';
import test from 'node:test';
import { CUBO, DIA, Estado, MUNDO, envolver } from '../comun/puerta.ts';
import { BLOQUES } from '../mundo/puerta.ts';
import { crearDado } from './azar.ts';
import { caminar, crearCuerpo } from './cuerpo.ts';
import { mundoFalso } from './falso.ts';
import { type Animal, type Fauna, edadDe } from './fauna.ts';
import { ESPECIES, IDS_OFICIOS, type IdEspecie, PERSONAS, revisarFichas } from './fichas.ts';
import { alAzar, factor, heredar } from './genes.ts';
import { crearMapa } from './mapa.ts';
import { PLANOS } from './planos.ts';
import { type Ayudas, SIN_AYUDAS, fundar, pasarDia } from './poblacion.ts';
import type { Poblado } from './poblado.ts';
import { crearVida } from './vida.ts';

const SEMILLA = 'pixel-life', mapa = crearMapa(SEMILLA);
function partida(sabe: string[] = [], guardado: unknown = null) {
  const w = mundoFalso(SEMILLA, sabe);
  w.ir(mapa.inicio.x * CUBO, mapa.inicio.z * CUBO);
  const vida = crearVida(w.entorno, guardado, mapa), poblados = vida.poblados as unknown as Poblado[];
  return { ...w, vida, poblados, correr: (s: number, dt?: number) => w.pasar(s, (d) => vida.avanzar(d), dt) };
}
/** Un solo animal, en un prado sin nadie más. */
function solo(tipo: IdEspecie, a: number, sabe: string[] = []) {
  const p = partida(sabe);
  p.correr(1);
  const fauna = p.vida.fauna as Fauna, base = fauna.activos.find((b) => b.puesto && b.f.medio === 'tierra')!;
  const meter = fauna['meter'].bind(fauna), { zona } = base;
  for (const z of fauna['zonas'].values()) { z.animales.length = 0; z.especies.length = 0; }
  const y = p.entorno.sueloEn(mapa.inicio.x, mapa.inicio.z + a / CUBO) * CUBO;
  const bicho: Animal = meter(zona, tipo, p.jugador.x, y, p.jugador.z + a, -30 * DIA, alAzar(crearDado(1)));
  return { ...p, bicho, lejos: () => Math.hypot(bicho.x - p.jugador.x, bicho.z - p.jugador.z) };
}
const sucesos = (p: { mundo: { lista: { tipo: string; que: unknown }[] } }, tipo: string) => p.mundo.lista.filter((s) => s.tipo === tipo).map((s) => s.que as Record<string, never>);

test('las fichas pasan la revisión y una mala se rechaza con su nombre', () => {
  revisarFichas();
  assert.throws(() => revisarFichas({ lobo: { ...ESPECIES.lobo, correr: 99 } }), /lobo\.correr/);
});

test('un hijo toma cada gen de uno de sus padres, con un cambio pequeño y sin salirse', () => {
  const dado = crearDado(3);
  for (let n = 0; n < 200; n++) {
    const a = alAzar(dado), b = alAzar(dado), h = heredar(a, b, dado);
    h.forEach((g, i) => {
      assert.ok(g >= 0 && g <= 1);
      assert.ok(Math.min(Math.abs(g - a[i]), Math.abs(g - b[i])) < 0.1);
    });
    assert.equal(factor(h, 'velocidad'), 1); // aún no se reparte
  }
});

test('camina, sube escalones, no atraviesa paredes ni se tira por un barranco', () => {
  // Suelo en y = 10; escalón de 2 cubos en x = 8; pared en x = 20; en z negativa, un barranco.
  const en = (x: number, y: number, z: number) => (y < (z < -4 ? 0 : x >= 20 ? 30 : x >= 8 ? 12 : 10) ? Estado.solido : Estado.aire);
  const a = { alto: 4, sube: 2, baja: 4, radio: 0.3 }, c = crearCuerpo(0.1, 10 * CUBO, 0.1);
  let pasa = true;
  for (let i = 0; i < 200; i++) pasa = caminar(c, 1, 0, 2, 0.05, a, en) && pasa;
  assert.equal(c.y, 12 * CUBO);
  assert.ok(!pasa && c.x > 4 && c.x < 5);
  for (let i = 0; i < 200; i++) caminar(c, 0, -1, 2, 0.05, a, en);
  assert.ok(c.z > -1.1 && c.y === 12 * CUBO);
});

test('un lobo ve al jugador, corre, muerde y avisa a la música', () => {
  const p = solo('lobo', 12);
  p.correr(6);
  assert.ok(p.vida.peligro > 50, `peligro ${p.vida.peligro}`);
  assert.ok(sucesos(p, 'dano').length >= 1);
  assert.equal(sucesos(p, 'dano')[0].cuanto, ESPECIES.lobo.dano);
});

test('de un lobo se escapa corriendo: se cansa antes de llegar', () => {
  const p = solo('lobo', 14);
  p.pasar(25, (dt) => { p.ir(p.jugador.x, p.jugador.z - 6 * dt); p.vida.avanzar(dt); });
  assert.equal(sucesos(p, 'dano').length, 0);
  assert.ok(p.lejos() > 20, `a ${p.lejos()} m`);
});

test('un lobo no se acerca al fuego', () => {
  const p = solo('lobo', 12), fuego = BLOQUES.findIndex((b) => b.id === 'brasas');
  p.poner(mapa.inicio.x + 2, p.entorno.sueloEn(mapa.inicio.x + 2, mapa.inicio.z), mapa.inicio.z, fuego);
  p.correr(20);
  assert.equal(sucesos(p, 'dano').length, 0);
});

test('un conejo huye, y al cazarlo da carne y piel y cuenta como caza', () => {
  const p = solo('conejo', 5);
  p.correr(2);
  assert.ok(p.lejos() > 7, `a ${p.lejos()} m`);
  p.vida.golpear(p.bicho.id, 5);
  assert.equal(sucesos(p, 'hecho').length, 0);
  p.vida.golpear(p.bicho.id, 5);
  assert.deepEqual(sucesos(p, 'hecho').map((h) => [h.tipo, h.de]), [['cazar', 'conejo']]);
  assert.deepEqual(sucesos(p, 'cae').map((c) => c.id), ['carne', 'piel']);
  p.correr(0.1);
  assert.ok(!p.vida.vistas.some((v) => v.figura === 'conejo'));
});

test('las abejas no hacen nada hasta que les pegas', () => {
  const p = solo('abeja', 4);
  p.correr(15);
  assert.equal(sucesos(p, 'dano').length, 0);
  Object.assign(p.bicho, { x: p.jugador.x + 2, z: p.jugador.z });
  p.vida.golpear(p.bicho.id, 1);
  p.correr(8);
  assert.ok(sucesos(p, 'dano').length > 0);
});

test('se apunta al que está delante y no al de detrás', () => {
  const p = solo('oveja', 3);
  p.vida.avanzar(0);
  const ojos = { x: p.bicho.x, y: p.bicho.y + 0.5, z: p.bicho.z - 3 };
  assert.equal(p.vida.apuntar(ojos, { x: 0, y: 0, z: 1 }, 4)?.nombre, 'Oveja');
  assert.equal(p.vida.apuntar(ojos, { x: 0, y: 0, z: -1 }, 4), null);
  assert.equal(p.vida.apuntar(ojos, { x: 0, y: 0, z: 1 }, 2), null);
  assert.ok(p.vida.ocupa({ x: Math.floor(p.bicho.x / CUBO), y: Math.floor(p.bicho.y / CUBO) + 1, z: Math.floor(p.bicho.z / CUBO) }));
});

test('crece por etapas y los animales crían sin pasar de su máximo', () => {
  assert.deepEqual([0, 0.4, 0.8, 1, 9].map((d) => edadDe(d * DIA, 1)), [0, 0.35, 0.7, 1, 1]);
  const p = partida();
  p.correr(4 * DIA, 0.2);
  const fauna = p.vida.fauna as Fauna, zonas = [...fauna['zonas'].values()];
  let nacidos = 0;
  for (const z of zonas) {
    for (const tipo of z.especies) assert.ok(z.animales.filter((a) => a.tipo === tipo).length <= ESPECIES[tipo].maximo);
    nacidos += z.animales.filter((a) => a.nace > 0).length;
  }
  assert.ok(nacidos > 0);
  // Se guardan y vuelven iguales.
  const q = partida([], JSON.parse(JSON.stringify(p.vida.guardar!())));
  Object.assign(q.reloj, p.reloj);
  q.correr(2);
  const cuenta = (f: Fauna) => [...f['zonas'].values()].filter((z) => z.tocada).map((z) => [z.clave, z.animales.length]).sort((a, b) => a[0] - b[0]);
  const antes = new Map(cuenta(fauna).map(([k, n]) => [k, n]));
  for (const [k, n] of cuenta(q.vida.fauna as Fauna)) assert.equal(n, antes.get(k));
});

test('cerca de donde se empieza y de los poblados no salen hostiles', () => {
  const p = partida();
  p.correr(1);
  for (const a of (p.vida.fauna as Fauna).activos) if (a.f.caracter === 'hostil') {
    assert.ok(Math.hypot(a.x - p.jugador.x, a.z - p.jugador.z) > 38, a.tipo);
  }
});

test('cada poblado empieza con 10 personas, dos de cada oficio, y de día trabajan en su sitio', () => {
  const p = partida();
  assert.equal(p.poblados.length, 2);
  const [a, b] = p.poblados;
  const corta = (d: number) => { const m = envolver(d, MUNDO.lado * CUBO); return Math.min(m, MUNDO.lado * CUBO - m); };
  assert.ok(Math.hypot(corta(a.centro.x - b.centro.x), corta(a.centro.z - b.centro.z)) > 900);
  for (const q of p.poblados) for (const id of IDS_OFICIOS) assert.equal(q.censo.gente.filter((g) => g.oficio === id).length, 2);
  p.correr(120);
  const gestos = new Map(p.vida.vistas.filter((v) => v.figura === 'persona').map((v) => [v.oficio, v.gesto]));
  assert.equal(gestos.get('vendedor'), 'atender');
  assert.equal(gestos.get('artesano'), 'tallar');
  assert.equal(gestos.get('constructor'), 'colocar');
  assert.equal(p.vida.poblados[0].personas, 10);
});

test('de noche duermen, y por la mañana vuelven al trabajo saliendo de la choza', () => {
  const p = partida(['fuego', 'choza']);
  // Todas las obras hechas de golpe.
  const { obras } = p.poblados[0];
  p.jugador.y += 100;
  for (let i = 0; i < 400; i++) obras.avanzar(60, 2, 1, (id) => id !== 'cultivo', () => true);
  assert.ok(obras.lista.filter((o) => o?.ficha.plano === 'choza' && o.van === o.plano.piezas.length).length >= 3, 'chozas');
  p.correr(DIA * 0.68, 0.05); // casi medianoche
  const { vecinos } = p.poblados[0], dormidos = vecinos.filter((v) => v.llega && v.plan.dormido);
  assert.ok(dormidos.length >= 9, `${dormidos.length} dormidos`);
  p.correr(DIA * 0.42);
  const trabajan = vecinos.filter((v) => v.llega && v.plan.trabaja && v.p.oficio !== 'cazador' && v.p.oficio !== 'recolector');
  assert.ok(trabajan.length >= 4, trabajan.map((v) => v.p.oficio).join());
});

test('la obra avanza igual si el jugador se va, y se repara lo que se rompe', () => {
  const cerca = partida(['choza']), lejos = partida(['choza']);
  lejos.ir(1500, 600);
  for (const p of [cerca, lejos]) p.correr(DIA * 1.5, 0.1);
  const van = (p: typeof cerca) => p.poblados[0].obras.lista.reduce((s, o) => s + (o?.van ?? 0), 0);
  assert.ok(van(cerca) > 320 && Math.abs(van(cerca) - van(lejos)) < van(lejos) * 0.15, `${van(cerca)} y ${van(lejos)}`);
  const { obras } = cerca.poblados[0], o = obras.lista[0]!, s = obras.sitio(o, o.plano.piezas[100]);
  const antes = cerca.leer(s.x, s.y, s.z);
  assert.ok(antes > 0);
  cerca.poner(s.x, s.y, s.z, 0);
  cerca.correr(DIA);
  assert.equal(cerca.leer(s.x, s.y, s.z), antes);
});

test('una obra respeta lo que ya hay en su sitio', () => {
  const p = partida(['fuego']), { obras } = p.poblados[0], roca = BLOQUES.findIndex((b) => b.id === 'roca_fondo');
  obras.avanzar(1, 0, 1, () => true, () => true);
  const o = obras.lista[3]!, s = obras.sitio(o, o.plano.piezas[10]);
  p.poner(s.x, s.y, s.z, roca);
  p.correr(300);
  assert.equal(o.van, o.plano.piezas.length);
  assert.equal(p.leer(s.x, s.y, s.z), roca);
});

test('un testigo ve lo que pasa cerca, pero no a través de una pared ni desde lejos', () => {
  const p = partida();
  p.correr(30);
  const v = p.poblados[0].vecinos.find((w) => w.p.oficio === 'cazador' && w.llega)!, en = { x: v.x + 3, y: v.y + 1.6, z: v.z };
  assert.equal(p.vida.testigo(en), 0);
  assert.equal(p.vida.testigo({ ...en, y: en.y + 30 }), null);
  for (const w of p.poblados[0].vecinos) if (w !== v) w.puesto = false;
  const x = Math.floor((v.x + 1.5) / CUBO), y = Math.floor(v.y / CUBO), z = Math.floor(v.z / CUBO);
  for (let a = -8; a <= 8; a++) for (let b = 0; b < 16; b++) p.poner(x, y + b, z + a, 5);
  assert.equal(p.vida.testigo(en), null);
});

test('un trueque quita comida, da lo prometido y acaba en amistad; a golpes nadie muere', () => {
  const p = partida();
  p.correr(60);
  const pueblo = p.poblados[0], v = pueblo.vecinos.find((w) => w.p.oficio === 'vendedor')!, t = p.vida.trato(v.p.id)!;
  assert.ok(t.da.cantidad > 0);
  const comida = pueblo.censo.comida;
  let van = 0;
  while (p.vida.aceptar(v.p.id)) van++;
  assert.ok(van > 0 && van <= PERSONAS.tratos);
  assert.equal(pueblo.censo.comida, comida - van * t.da.cantidad);
  assert.deepEqual(sucesos(p, 'recibe')[0], t.da);
  for (let i = 0; i < 30; i++) p.vida.golpear(v.p.id, 10);
  p.correr(1);
  assert.equal(pueblo.personas, 10);
  assert.equal(v.vista.gesto, 'dormir');
  assert.equal(p.vida.trato(v.p.id), null);
  p.correr(PERSONAS.herido);
  assert.notEqual(v.vista.gesto, 'dormir');
});

test('en 200 partidas de 300 días ningún poblado se vacía, nadie pasa del tope y no falta ningún oficio mucho tiempo', () => {
  let falta = 0, dias = 0, nacidos = 0;
  for (let s = 0; s < 200; s++) {
    const dado = crearDado(s), c = fundar(1, dado);
    for (let d = 0; d < 300; d++) {
      nacidos += pasarDia(c, SIN_AYUDAS, dado).nacen.length;
      assert.ok(c.gente.length >= 3 && c.gente.length <= PERSONAS.maximo, `${c.gente.length} el día ${d}`);
      falta += IDS_OFICIOS.filter((id) => !c.gente.some((p) => p.oficio === id)).length;
      dias++;
    }
    for (const p of c.gente) if (p.pareja !== null) assert.equal(c.gente.find((q) => q.id === p.pareja)?.pareja, p.id);
  }
  assert.ok(nacidos > 200 * 20, `${nacidos} nacidos`);
  assert.ok(falta / dias < 0.25, `faltan ${falta / dias} oficios al día`);
});

test('un amigo del jugador no muere de viejo ni ocupa plaza', () => {
  const dado = crearDado(5), c = fundar(1, dado), ayudas: Ayudas = SIN_AYUDAS;
  c.gente[0].trato = PERSONAS.amigo;
  const { id } = c.gente[0];
  for (let d = 0; d < 120; d++) pasarDia(c, ayudas, dado);
  assert.ok(c.gente.some((p) => p.id === id));
});

test('lo guardado vuelve igual, y unos datos rotos no rompen la partida', () => {
  const p = partida(['fuego']);
  p.correr(DIA * 1.2, 0.1);
  const datos = JSON.parse(JSON.stringify(p.vida.guardar!())), q = partida(['fuego'], datos);
  assert.deepEqual(q.poblados[0].censo.gente, p.poblados[0].censo.gente);
  assert.deepEqual(JSON.parse(JSON.stringify(q.poblados[0].obras.guardar())), datos.poblados[0].obras);
  for (const roto of [5, {}, { version: 1 }, { version: 1, poblados: [{ censo: { gente: 3 } }, { obras: { hechas: [[99]] } }], fauna: { 3: { a: [['dragon', 1]] } } }]) {
    const r = partida([], roto);
    r.correr(1);
    assert.equal(r.poblados.length, 2);
    assert.equal(r.poblados[0].personas, 10);
  }
});

test('ningún plano repite un cubo ni se sale de su medida', () => {
  for (const [id, plano] of Object.entries(PLANOS)) for (let s = 0; s < 10; s++) {
    const { piezas, medio } = plano(crearDado(s));
    assert.equal(new Set(piezas.map((p) => `${p.x},${p.y},${p.z}`)).size, piezas.length, id);
    for (const p of piezas) assert.ok(Math.max(Math.abs(p.x), Math.abs(p.z)) <= medio && p.y >= 0 && p.bloque > 0, id);
  }
});

const truco = (p: ReturnType<typeof partida>, id: string) => p.vida.trucos!().find((t) => t.id === id)!;

test('ajustes: crea cualquier animal delante, y sin ataques nadie muerde', () => {
  const p = partida();
  p.correr(1);
  p.vida.apuntar({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, 1);
  const crear = truco(p, 'crear-animal');
  for (const { id } of crear.opciones!) {
    const antes = new Set([...(p.vida.fauna as Fauna)['zonas'].values()].flatMap((z) => z.animales.map((a) => a.id)));
    const dice = crear.usar(id);
    const nuevo = [...(p.vida.fauna as Fauna)['zonas'].values()].flatMap((z) => z.animales).find((a) => !antes.has(a.id));
    if (id === 'pez') continue; // depende de que haya agua cerca
    assert.ok(nuevo && nuevo.tipo === id, `${id}: ${dice}`);
    assert.ok(nuevo.x > p.jugador.x + 1.5 && Math.hypot(nuevo.x - p.jugador.x - 4, nuevo.z - p.jugador.z) < 2.5, id);
  }
  truco(p, 'ataques').usar('no');
  assert.equal(truco(p, 'ataques').elegida!(), 'no');
  p.correr(10);
  assert.equal(sucesos(p, 'dano').length, 0);
  assert.ok(p.vida.vistas.some((v) => v.figura === 'oso'));
  truco(p, 'ataques').usar('si');
  p.correr(10);
  assert.ok(sucesos(p, 'dano').length > 0);
  truco(p, 'quitar-hostiles').usar();
  p.vida.avanzar(0.05);
  assert.ok(!(p.vida.fauna as Fauna).activos.some((a) => a.f.caracter === 'hostil' && Math.hypot(a.x - p.jugador.x, a.z - p.jugador.z) < 55));
});

test('ajustes: en pausa también se quita un hostil recién creado, y solo a los hostiles', () => {
  const p = partida();
  p.correr(1);
  const fauna = p.vida.fauna as Fauna, todos = () => [...fauna['zonas'].values()].flatMap((z) => z.animales).length;
  truco(p, 'quitar-hostiles').usar();
  const antes = todos(), activos = fauna.activos.length;
  truco(p, 'crear-animal').usar('lobo');
  assert.equal(todos(), antes + 1);
  assert.equal(truco(p, 'quitar-hostiles').usar(), 'Hostiles quitados: 1');
  assert.equal(todos(), antes);
  assert.equal(fauna.activos.length, activos);
});

test('ajustes: termina lo empezado, lo construye todo y añade personas', () => {
  const p = partida();
  p.correr(60);
  const { obras } = p.poblados[0], acabadas = () => obras.lista.filter((o) => o && o.van === o.plano.piezas.length).length;
  assert.equal(acabadas(), 3);
  assert.match(truco(p, 'terminar-obras').usar() as string, /paravientos/);
  assert.equal(acabadas(), 4);
  assert.match(truco(p, 'terminar-obras').usar() as string, /No hay/);
  truco(p, 'todas-las-obras').usar();
  assert.equal(acabadas(), 10);
  assert.match(truco(p, 'anadir-persona').usar() as string, /Umbra/);
  p.correr(1);
  assert.equal(p.poblados[0].personas, 11);
  assert.equal(p.vida.vistas.filter((v) => v.figura === 'persona').length, 11);
});

test('adelantar 20 días de golpe no para el juego ni vacía el poblado, y la gente sigue en su sitio', () => {
  const p = partida(['fuego', 'choza']);
  p.correr(5);
  p.reloj.segundos += 20 * DIA;
  let peor = 0;
  p.pasar(3, (dt) => { const t = performance.now(); p.vida.avanzar(dt); peor = Math.max(peor, performance.now() - t); });
  assert.ok(peor < 150, `${peor} ms`);
  for (const q of p.poblados) {
    assert.equal(q.censo.dia, p.reloj.dia);
    assert.ok(q.personas >= 5, `${q.personas}`);
    assert.ok(q.obras.lista.filter((o) => o && o.van === o.plano.piezas.length).length >= 8);
  }
  const { vecinos } = p.poblados[0];
  assert.ok(vecinos.filter((v) => v.p.oficio && v.llega).length >= vecinos.filter((v) => v.p.oficio).length * 0.6);
});

test('con el día a ×60 y con el día parado todo sigue vivo', () => {
  const p = partida(['fuego', 'choza']);
  p.pasar(100, (dt) => p.vida.avanzar(dt), 0.05, 60); // cinco días
  for (const q of p.poblados) assert.ok(q.personas >= 8 && q.censo.dia === p.reloj.dia);
  assert.ok(p.poblados[0].obras.lista[5]!.van > 100);
  const { activos } = p.vida.fauna as Fauna, antes = activos.map((a) => [a, a.recorrido] as const), andaban = p.poblados[0].vecinos.map((v) => v.recorrido);
  p.pasar(60, (dt) => p.vida.avanzar(dt), 0.05, 0);
  assert.ok(antes.filter(([a, r]) => a.recorrido > r).length > antes.length / 3);
  assert.ok(p.poblados[0].vecinos.some((v, i) => v.recorrido > andaban[i]));
});
