// Cielo, niebla, luz y sombra. Lo que se ve dentro lo pone cada parte.
import { Color, DirectionalLight, Fog, HemisphereLight, Scene, Vector3 } from 'three';
import type { Punto } from '../comun/puerta.ts';
import type { Ajustes } from './ajustes.ts';

const CIELO = 0xa9d3ee;
/** Metros alrededor del jugador con sombras. */
const RADIO_SOMBRA = 18;
/** Del jugador hacia el sol. */
const HACIA_SOL = new Vector3(14, 36, 20);

export interface Escena {
  escena: Scene;
  /** Coloca la luz alrededor del jugador. */
  seguir(p: Punto): void;
}

export function crearEscena(ajustes: Ajustes): Escena {
  const escena = new Scene();
  escena.background = new Color(CIELO);
  escena.fog = new Fog(CIELO, ...ajustes.niebla);

  escena.add(new HemisphereLight(0xe4f2ff, 0x9a8f7c, 1.7));
  const sol = new DirectionalLight(0xfff1d6, 2.2);
  if (ajustes.sombras) {
    sol.castShadow = true;
    sol.shadow.mapSize.setScalar(ajustes.sombras);
    const c = sol.shadow.camera;
    c.left = c.bottom = -RADIO_SOMBRA;
    c.right = c.top = RADIO_SOMBRA;
    c.near = 1;
    c.far = 90;
    sol.shadow.normalBias = 0.03;
  }
  escena.add(sol, sol.target);

  // La sombra se mueve por puntos enteros de su mapa: así el borde no tiembla al andar.
  const punto = ajustes.sombras ? (2 * RADIO_SOMBRA) / ajustes.sombras : 1;
  const delante = HACIA_SOL.clone().normalize();
  const derecha = new Vector3(0, 1, 0).cross(delante).normalize();
  const arriba = delante.clone().cross(derecha);
  const centro = new Vector3();

  return {
    escena,
    seguir(p) {
      centro.set(p.x, p.y, p.z);
      const d = centro.dot(derecha), a = centro.dot(arriba);
      centro.addScaledVector(derecha, Math.round(d / punto) * punto - d);
      centro.addScaledVector(arriba, Math.round(a / punto) * punto - a);
      sol.target.position.copy(centro);
      sol.position.copy(centro).add(HACIA_SOL);
    },
  };
}
