// Dibuja la pista: suelo sin fin, cajas en una sola orden de dibujo, cielo, niebla, luz y sombra.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, type Texture, NearestFilter, LinearMipmapLinearFilter, PlaneGeometry, RepeatWrapping,
  Scene, SRGBColorSpace, Vector3,
} from 'three';
import { CUBO, copiaCercana, type Punto } from '../comun/puerta.ts';
import { LADO_MUNDO, type Ajustes } from './ajustes.ts';
import { cajas, rotulos, ORIGEN, SUELO } from './pista.ts';

const CIELO = 0xa9d3ee;
/** Metros que cubre una repetición de la textura: 4 × 4 cubos. */
const DIBUJO = 4 * CUBO;
/** Metros alrededor del jugador con sombras. */
const RADIO_SOMBRA = 18;
/** Del jugador hacia el sol. */
const HACIA_SOL = new Vector3(14, 36, 20);

/** Textura provisional: 4 × 4 cubos con el borde marcado, para que se vea el tamaño de cada uno. */
function texturaCubos(): CanvasTexture {
  const lado = 32, lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = lado * 4;
  const c = lienzo.getContext('2d')!;
  const tonos = [250, 240, 246, 236, 238, 248, 234, 244, 247, 235, 249, 239, 241, 245, 237, 251];
  tonos.forEach((tono, i) => {
    const x = (i % 4) * lado, y = Math.floor(i / 4) * lado;
    c.fillStyle = `rgb(${tono - 32},${tono - 32},${tono - 32})`;
    c.fillRect(x, y, lado, lado);
    c.fillStyle = `rgb(${tono},${tono},${tono})`;
    c.fillRect(x + 1, y + 1, lado - 2, lado - 2);
  });
  const t = new CanvasTexture(lienzo);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = NearestFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Une todas las cajas en una malla. La textura sale de la posición, así que casa entre cajas. */
function mallaCajas(textura: CanvasTexture): Mesh {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], ind: number[] = [];
  const color = new Color();
  for (const c of cajas) {
    color.set(c.color);
    const min = [c.x, c.y, c.z].map((v) => v * CUBO);
    const max = [c.x + c.ancho, c.y + c.alto, c.z + c.fondo].map((v) => v * CUBO);
    for (let eje = 0; eje < 3; eje++)
      for (const signo of [1, -1]) {
        if (eje === 1 && signo < 0 && c.y === 0) continue; // apoyada en el suelo: no se ve
        const u = (eje + 1) % 3, v = (eje + 2) % 3, base = pos.length / 3;
        for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const p = [0, 0, 0];
          p[eje] = signo > 0 ? max[eje] : min[eje];
          p[u] = a ? max[u] : min[u];
          p[v] = b ? max[v] : min[v];
          pos.push(...p);
          const n = [0, 0, 0];
          n[eje] = signo;
          nor.push(...n);
          uv.push(p[u] / DIBUJO, p[v] / DIBUJO);
          col.push(color.r, color.g, color.b);
        }
        ind.push(...(signo > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((i) => base + i));
      }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.setIndex(ind);
  const m = new Mesh(g, new MeshLambertMaterial({ map: textura, vertexColors: true }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

function mallaRotulo(texto: string): Mesh {
  const lienzo = document.createElement('canvas'), alto = 96;
  const c = lienzo.getContext('2d')!, letra = `700 64px system-ui, sans-serif`;
  c.font = letra;
  lienzo.width = Math.ceil(c.measureText(texto).width) + 48;
  lienzo.height = alto;
  c.font = letra;
  c.fillStyle = '#1d2b33';
  c.beginPath();
  c.roundRect(0, 0, lienzo.width, alto, 20);
  c.fill();
  c.fillStyle = '#fff';
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.fillText(texto, lienzo.width / 2, alto / 2 + 4);
  const t = new CanvasTexture(lienzo);
  t.colorSpace = SRGBColorSpace;
  const m = new Mesh(new PlaneGeometry(0.7 * (lienzo.width / alto), 0.7), new MeshBasicMaterial({ map: t, transparent: true }));
  return m;
}

export interface Escena {
  escena: Scene;
  /** Todas las texturas, para subirlas antes de empezar. */
  texturas: Texture[];
  /** Coloca el suelo, la pista y la luz alrededor del jugador. */
  seguir(p: Punto): void;
}

export function crearEscena(ajustes: Ajustes): Escena {
  const escena = new Scene();
  escena.background = new Color(CIELO);
  escena.fog = new Fog(CIELO, ...ajustes.niebla);

  const textura = texturaCubos();
  const tamano = Math.ceil(ajustes.niebla[1] * 2.2);
  const plano = new PlaneGeometry(tamano, tamano).rotateX(-Math.PI / 2);
  const uv = plano.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (tamano / DIBUJO), uv.getY(i) * (tamano / DIBUJO));
  const suelo = new Mesh(plano, new MeshLambertMaterial({ map: textura, color: 0xd9d2c0 }));
  suelo.receiveShadow = true;
  escena.add(suelo);

  const pista = new Group();
  pista.add(mallaCajas(textura));
  for (const r of rotulos) {
    const m = mallaRotulo(r.texto);
    m.position.set(r.x * CUBO, r.y * CUBO, r.z * CUBO + 0.02);
    pista.add(m);
  }
  escena.add(pista);

  escena.add(new HemisphereLight(0xe4f2ff, 0x9a8f7c, 1.7));
  const sol = new DirectionalLight(0xfff1d6, 2.2);
  if (ajustes.sombras) {
    sol.castShadow = true;
    sol.shadow.mapSize.setScalar(ajustes.sombras);
    const c = sol.shadow.camera;
    c.left = c.bottom = -RADIO_SOMBRA;
    c.right = c.top = RADIO_SOMBRA;
    c.near = 1;
    c.far = 80;
    sol.shadow.normalBias = 0.03;
  }
  escena.add(sol, sol.target);

  const lado = LADO_MUNDO * CUBO, origen = ORIGEN * CUBO, altura = SUELO * CUBO;
  // La sombra se mueve por puntos enteros de su mapa: así el borde no tiembla al andar.
  const punto = ajustes.sombras ? (2 * RADIO_SOMBRA) / ajustes.sombras : 1;
  const delante = HACIA_SOL.clone().normalize();
  const derecha = new Vector3(0, 1, 0).cross(delante).normalize();
  const arriba = delante.clone().cross(derecha);
  const centro = new Vector3();

  const texturas: Texture[] = [];
  escena.traverse((o) => {
    if (o instanceof Mesh && o.material.map && !texturas.includes(o.material.map)) texturas.push(o.material.map);
  });

  return {
    escena,
    texturas,
    seguir(p) {
      // El suelo, de metro en metro: es lo que mide su dibujo, así que no se nota.
      suelo.position.set(Math.round(p.x), altura, Math.round(p.z));
      pista.position.set(copiaCercana(origen, p.x, lado), altura, copiaCercana(origen, p.z, lado));
      centro.set(p.x, p.y, p.z);
      const d = centro.dot(derecha), a = centro.dot(arriba);
      centro.addScaledVector(derecha, Math.round(d / punto) * punto - d);
      centro.addScaledVector(arriba, Math.round(a / punto) * punto - a);
      sol.target.position.copy(centro);
      sol.position.copy(centro).add(HACIA_SOL);
    },
  };
}
