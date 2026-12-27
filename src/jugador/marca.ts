// Borde del cubo apuntado, que se oscurece al romperse, y muestra transparente de dónde iría uno nuevo.
import { BoxGeometry, EdgesGeometry, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial } from 'three';
import { CUBO } from '../comun/puerta.ts';
import type { Celda } from './apuntar.ts';

const HOLGURA = 1.03; // algo mayor que el cubo, para que se vea por encima de él

export class Marca {
  readonly grupo = new Group();
  private readonly caja = new BoxGeometry(CUBO, CUBO, CUBO);
  private readonly aristas = new EdgesGeometry(this.caja);
  private readonly linea = new LineBasicMaterial({ color: 0x14181c });
  private readonly golpe = new MeshBasicMaterial({ color: 0x14181c, transparent: true, opacity: 0, depthWrite: false });
  private readonly muestra = new MeshBasicMaterial({ transparent: true, opacity: 0.35, depthWrite: false });
  private readonly borde = new LineSegments(this.aristas, this.linea);
  private readonly sombra = new Mesh(this.caja, this.golpe);
  private readonly nuevo = new Mesh(this.caja, this.muestra);

  constructor() {
    this.borde.scale.setScalar(HOLGURA);
    this.sombra.scale.setScalar(HOLGURA);
    this.nuevo.scale.setScalar(0.9);
    this.grupo.add(this.borde, this.sombra, this.nuevo);
    this.colocar(null, 0, null, 0);
  }

  /** hueco: donde iría el cubo nuevo; null si no se puede poner nada. */
  colocar(cubo: Celda | null, roto: number, hueco: Celda | null, color: number): void {
    this.borde.visible = !!cubo;
    this.sombra.visible = !!cubo && roto > 0;
    this.nuevo.visible = !!hueco;
    if (cubo) {
      this.borde.position.set((cubo.x + 0.5) * CUBO, (cubo.y + 0.5) * CUBO, (cubo.z + 0.5) * CUBO);
      this.sombra.position.copy(this.borde.position);
      this.golpe.opacity = 0.15 + roto * 0.55;
    }
    if (hueco) {
      this.nuevo.position.set((hueco.x + 0.5) * CUBO, (hueco.y + 0.5) * CUBO, (hueco.z + 0.5) * CUBO);
      this.muestra.color.setHex(color);
    }
  }

  destruir(): void {
    this.grupo.removeFromParent();
    for (const r of [this.caja, this.aristas, this.linea, this.golpe, this.muestra]) r.dispose();
  }
}
