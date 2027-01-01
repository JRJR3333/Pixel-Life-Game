// Dibuja todas las figuras en una sola orden: cada caja es una copia de la misma, con su sitio y su color.
import {
  BoxGeometry, Color, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, type Object3D, Quaternion, Vector3,
} from 'three';
import type { Vista } from '../comun/puerta.ts';
import { type Figura, GENES, montar, talla, UTILES } from './figuras.ts';
import { posar } from './posturas.ts';
import { aspectoOGris } from './aspectos.ts';

export interface Figuras {
  readonly objeto: Object3D;
  pintar(vistas: Iterable<Vista>): void;
  destruir(): void;
}
const ALTO_PERSONA = 1.75;
/** Cajas de media por figura, con lo que lleva en la mano. */
const CAJAS = 34;

/** Las cajas llevan los mismos puntos que los cubos del mundo: 32 por metro. */
function crearMaterial(): MeshLambertMaterial {
  const m = new MeshLambertMaterial();
  m.customProgramCacheKey = () => 'figuras';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec2 rasgo;
varying vec3 vPunto;
varying vec3 vCaja;
varying float vGolpe;`)
      .replace('#include <begin_vertex>', `vec3 transformed = position;
transformed.xz *= mix(1.0, rasgo.x, position.y + 0.5);
vec3 medida = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
vPunto = (position * medida - normal * 0.004) * 64.0 + float(gl_InstanceID % 61) * 7.0;
vGolpe = rasgo.y;
vCaja = position;`)
      .replace('#include <fog_vertex>', `#ifdef USE_FOG
vec3 hastaCamara = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz - cameraPosition;
vFogDepth = max(length(hastaCamara.xz), abs(hastaCamara.y));
#endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vPunto;
varying vec3 vCaja;
varying float vGolpe;
float azar(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
// Grano fino, manchas suaves y cada pieza algo más oscura por abajo: así no parece de plástico ni a cuadros.
diffuseColor.rgb *= 1.0 + (azar(floor(vPunto)) - 0.5) * 0.13 + (azar(floor(vPunto / 4.0) + 9.0) - 0.5) * 0.05;
diffuseColor.rgb *= mix(0.8, 1.05, smoothstep(-0.5, 0.35, vCaja.y));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.35, 0.28), vGolpe * 0.75);`);
  };
  return m;
}

/** `tope`: figuras a la vez. Las que no caben no se dibujan, así que van primero las que más importan. */
export function crearFiguras(tope: number): Figuras {
  const cajas = tope * CAJAS;
  const geometria = new BoxGeometry(1, 1, 1), material = crearMaterial();
  const malla = new InstancedMesh(geometria, material, cajas);
  const rasgos = new InstancedBufferAttribute(new Float32Array(cajas * 2), 2);
  geometria.setAttribute('rasgo', rasgos);
  malla.instanceColor = new InstancedBufferAttribute(new Float32Array(cajas * 3), 3);
  for (const a of [rasgos, malla.instanceColor, malla.instanceMatrix]) a.setUsage(DynamicDrawUsage);
  malla.frustumCulled = false;
  malla.castShadow = true;
  malla.count = 0;

  const montadas = new Map<string, Figura>();
  const montada = (v: Vista): Figura => {
    // La edad va a saltos para no montar una figura nueva en cada imagen.
    const edad = Math.round(Math.min(Math.max(v.edad ?? 1, 0), 1) * 24) / 24;
    let clave = `${v.figura}|${edad}|${v.oficio}|${v.color}`;
    if (v.genes) for (const g of v.genes) clave += `|${Math.round(g * 64)}`;
    let f = montadas.get(clave);
    if (!f) {
      if (montadas.size > 500) montadas.clear();
      montadas.set(clave, f = montar(v.figura, edad, v.genes, v.oficio, v.color));
    }
    return f;
  };
  /** Lo que no es un ser: un útil, o un cubo pequeño del color del bloque. En la mano se agarra; suelto, se apoya. */
  const cosas = new Map<string, Figura>();
  const cosa = (id: string, enMano: boolean): Figura => {
    const clave = enMano ? `mano|${id}` : id;
    let f = cosas.get(clave);
    if (!f) {
      f = Object.hasOwn(UTILES, id) ? montar(id) : {
        piezas: [{ papel: 'util', de: -1, en: enMano ? [0, -0.02, -0.08] : [0, 0.085, 0], caja: [0.17, 0.17, 0.17], centro: [0, 0, 0], color: Number(aspectoOGris(id).colorMapa), punta: 1, gira: [0, 0, 0] }],
        pierna: 1, ancho: 0.17, alto: 0.17, largo: 0.17,
      };
      cosas.set(clave, f);
    }
    return f;
  };

  const raiz = new Matrix4(), local = new Matrix4(), caja = new Matrix4(), mano = new Matrix4();
  const lugar = new Vector3(), tamano = new Vector3(), uno = new Vector3(1, 1, 1), giro = new Quaternion(), angulos = new Euler();
  const color = new Color(), huesos: Matrix4[] = [];
  let n = 0;

  const dibujar = (f: Figura, base: Matrix4, golpe: number, giroDe: (papel: string) => readonly [number, number, number]): number => {
    let agarre = -1;
    f.piezas.forEach((p, i) => {
      const [x, y, z] = giroDe(p.papel);
      angulos.set(p.gira[0] + x, p.gira[1] + y, p.gira[2] + z, 'YXZ');
      local.compose(lugar.set(...p.en), giro.setFromEuler(angulos), uno);
      const h = huesos[i] ??= new Matrix4();
      h.multiplyMatrices(p.de < 0 ? base : huesos[p.de], local);
      if (p.papel === 'mano0') agarre = i;
      if (n >= cajas) return;
      caja.makeScale(...p.caja).setPosition(...p.centro).premultiply(h).toArray(malla.instanceMatrix.array, n * 16);
      color.setHex(p.color).toArray(malla.instanceColor!.array, n * 3);
      rasgos.array[n * 2] = p.punta;
      rasgos.array[n * 2 + 1] = golpe;
      n++;
    });
    return agarre;
  };
  const quieta = [0, 0, 0] as const, sinGiro = () => quieta;

  return {
    objeto: malla,
    pintar(vistas) {
      n = 0;
      for (const v of vistas) {
        const esSer = Object.hasOwn(GENES, v.figura), f = esSer ? montada(v) : cosa(v.figura, false), t = talla(v.figura, v.edad ?? 1, v.genes), golpe = v.golpe ?? 0;
        const p = posar(v.figura, v.gesto, v.fase, f.pierna * t, v.mirada ?? 0);
        if (esSer) angulos.set(p.cuerpo[0], v.giro + p.cuerpo[1], p.cuerpo[2], 'YXZ');
        else angulos.set(0, v.giro, 0, 'YXZ');
        tamano.setScalar(t);
        if (v.alto) tamano.y *= v.alto / (ALTO_PERSONA * t);
        raiz.compose(lugar.set(v.x, v.y + (esSer ? p.sube * f.pierna * tamano.y : 0), v.z), giro.setFromEuler(angulos), tamano);
        const agarre = dibujar(f, raiz, golpe, esSer ? p.giro : sinGiro);
        if (v.mano && agarre >= 0) {
          // El mango queda hacia delante y arriba.
          mano.makeRotationX(-1.15).setPosition(0, -0.06, 0).premultiply(huesos[agarre]);
          dibujar(cosa(v.mano, true), mano, golpe, sinGiro);
        }
      }
      malla.count = n;
      for (const [a, por] of [[malla.instanceMatrix, 16], [malla.instanceColor!, 3], [rasgos, 2]] as const) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * por);
        a.needsUpdate = true;
      }
    },
    destruir() {
      malla.removeFromParent();
      malla.dispose();
      geometria.dispose();
      material.dispose();
    },
  };
}
