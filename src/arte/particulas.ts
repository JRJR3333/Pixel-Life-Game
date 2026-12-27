// Trozos, humo, chispas, gas, lluvia y nieve: cubos pequeños en una sola orden de dibujo.
import { BoxGeometry, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, MeshLambertMaterial, type Object3D } from 'three';
import type { Punto } from '../comun/puerta.ts';
import { aspectoOGris, coloresDe } from './aspectos.ts';

export type Particula = 'trozos' | 'gas' | 'humo' | 'chispas' | 'salpicadura';
export interface Particulas {
  readonly objeto: Object3D;
  soltar(tipo: Particula, x: number, y: number, z: number, cuantas: number, aspecto?: string): void;
  /** Cae solo alrededor del jugador. techo(x, z): altura en metros bajo la que ya no se ve. */
  clima(tipo: 'nada' | 'lluvia' | 'nieve', cuanto: number, techo: (x: number, z: number) => number): void;
  avanzar(dt: number, p: Punto): void;
}

interface Ficha { colores: number[]; tamano: number; vida: number; /** m/s² hacia abajo. */ peso: number; sube: number; abre: number; crece: number; brilla: number }
const FICHAS: Record<Particula, Ficha> = {
  trozos: { colores: [0x8b574d], tamano: 0.055, vida: 0.7, peso: 11, sube: 1.8, abre: 1.4, crece: -0.5, brilla: 0 },
  gas: { colores: [0xa0b860, 0xbccd78, 0xdde6a0], tamano: 0.07, vida: 2.6, peso: -0.3, sube: 0.5, abre: 0.25, crece: 1.2, brilla: 0 },
  humo: { colores: [0x5d5866, 0x76707c, 0x938c94], tamano: 0.09, vida: 2.4, peso: -0.35, sube: 0.7, abre: 0.25, crece: 0.9, brilla: 0 },
  chispas: { colores: [0xffdc73, 0xf98a3c, 0xfff0a0], tamano: 0.035, vida: 1.1, peso: -0.8, sube: 1, abre: 0.6, crece: -0.9, brilla: 1 },
  salpicadura: { colores: [0x3a94a0, 0x83cdc2, 0xe8f6f4], tamano: 0.045, vida: 0.6, peso: 9, sube: 2.6, abre: 1.1, crece: -0.4, brilla: 0 },
};
/** Metros a cada lado del jugador en los que llueve, y por encima de él. */
const RADIO = 11, ARRIBA = 9;
/** Parte de las partículas que puede usar el clima. */
const PARTE_CLIMA = 0.6;

export function crearParticulas(tope: number): Particulas {
  const delClima = Math.floor(tope * PARTE_CLIMA), sueltas = tope - delClima;
  const geometria = new BoxGeometry(1, 1, 1), material = new MeshLambertMaterial();
  const brillo = new InstancedBufferAttribute(new Float32Array(tope), 1);
  geometria.setAttribute('brillo', brillo);
  material.customProgramCacheKey = () => 'particulas';
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float brillo;\nvarying float vBrillo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBrillo = brillo;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBrillo;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vBrillo;');
  };
  const malla = new InstancedMesh(geometria, material, tope);
  malla.instanceColor = new InstancedBufferAttribute(new Float32Array(tope * 3), 3);
  for (const a of [brillo, malla.instanceColor, malla.instanceMatrix]) a.setUsage(DynamicDrawUsage);
  malla.frustumCulled = false;
  malla.count = 0;
  const matrices = malla.instanceMatrix.array, colores = malla.instanceColor.array, color = new Color();
  let n = 0;
  const pintar = (x: number, y: number, z: number, ancho: number, alto: number, tono: number, brilla: number) => {
    matrices.fill(0, n * 16, n * 16 + 16);
    matrices[n * 16] = matrices[n * 16 + 10] = ancho;
    matrices[n * 16 + 5] = alto;
    matrices[n * 16 + 12] = x; matrices[n * 16 + 13] = y; matrices[n * 16 + 14] = z; matrices[n * 16 + 15] = 1;
    color.setHex(tono).toArray(colores, n * 3);
    brillo.array[n++] = brilla;
  };

  interface Suelta { f: Ficha; tono: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; queda: number; talla: number }
  const vivas: Suelta[] = [];
  const gotas = Array.from({ length: delClima }, () => ({ x: Infinity, y: 0, z: 0, suelo: 0, ritmo: 0.8 + Math.random() * 0.4 }));
  let cae: 'nada' | 'lluvia' | 'nieve' = 'nada', cuanto = 0, techoDe: (x: number, z: number) => number = () => -Infinity, tiempo = 0;
  const azar = (r: number) => (Math.random() * 2 - 1) * r;
  /** Colores de los trozos de cada bloque. */
  const trozos = new Map<string, number[]>();
  const coloresDeTrozos = (aspecto: string) => {
    let c = trozos.get(aspecto);
    if (!c) {
      const puntos = coloresDe(aspectoOGris(aspecto).lados);
      trozos.set(aspecto, c = Array.from({ length: 12 }, (_, i) => puntos[(i * 397) % puntos.length]));
    }
    return c;
  };

  return {
    objeto: malla,
    soltar(tipo, x, y, z, cuantas, aspecto) {
      const f = FICHAS[tipo], tonos = tipo === 'trozos' && aspecto ? coloresDeTrozos(aspecto) : f.colores;
      for (let i = 0; i < cuantas; i++) {
        // Si no caben, se van las más viejas.
        if (vivas.length >= sueltas) vivas.shift();
        vivas.push({
          f, tono: tonos[Math.floor(Math.random() * tonos.length)], x: x + azar(0.1), y: y + azar(0.1), z: z + azar(0.1),
          vx: azar(f.abre), vy: f.sube * (0.5 + Math.random()), vz: azar(f.abre), queda: f.vida * (0.7 + Math.random() * 0.6), talla: f.tamano * (0.7 + Math.random() * 0.6),
        });
      }
    },
    clima(tipo, nuevo, techo) { cae = tipo; cuanto = nuevo; techoDe = techo; },
    avanzar(dt, p) {
      n = 0;
      tiempo += dt;
      let quedan = 0;
      for (const s of vivas) {
        s.queda -= dt;
        if (s.queda <= 0) continue;
        vivas[quedan++] = s;
        s.vy -= s.f.peso * dt;
        s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
        const gastada = 1 - Math.min(s.queda / s.f.vida, 1), t = s.talla * Math.max(0, 1 + s.f.crece * gastada) * Math.min(1, s.queda * 6);
        pintar(s.x, s.y, s.z, t, t, s.tono, s.f.brilla);
      }
      vivas.length = quedan;
      if (cae !== 'nada') {
        const nieva = cae === 'nieve', baja = nieva ? 1.6 : 15, visibles = Math.floor(delClima * cuanto);
        for (let i = 0; i < visibles; i++) {
          const g = gotas[i];
          g.y -= baja * g.ritmo * dt;
          if (nieva) { g.x += Math.sin(tiempo * 1.3 + i) * 0.4 * dt; g.z += Math.cos(tiempo + i * 2) * 0.4 * dt; }
          if (g.y < Math.max(g.suelo, p.y - ARRIBA) || Math.abs(g.x - p.x) > RADIO || Math.abs(g.z - p.z) > RADIO || g.y > p.y + ARRIBA * 2) {
            // La primera vez, repartidas por toda la altura; luego, desde arriba.
            const nueva = !Number.isFinite(g.x) || Math.abs(g.x - p.x) > RADIO * 3;
            g.x = p.x + azar(RADIO); g.z = p.z + azar(RADIO);
            g.y = p.y + (nueva ? azar(ARRIBA) : ARRIBA * (0.6 + Math.random() * 0.4));
            g.suelo = techoDe(g.x, g.z);
          }
          if (g.y > g.suelo) pintar(g.x, g.y, g.z, nieva ? 0.045 : 0.014, nieva ? 0.045 : 0.42, nieva ? 0xffffff : 0xa9c6dc, nieva ? 0.5 : 0.45);
        }
      }
      malla.count = n;
      for (const [a, por] of [[malla.instanceMatrix, 16], [malla.instanceColor!, 3], [brillo, 1]] as const) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * por);
        a.needsUpdate = true;
      }
    },
  };
}
