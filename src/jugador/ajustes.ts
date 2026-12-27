// Preferencias de este aparato. No van en la partida.
const CLAVE = 'juego.jugador.ajustes';

export interface Ajustes { sensibilidad: number; tercera: boolean; mapaEntero: boolean }

export function cargarAjustes(): Ajustes {
  const a: Ajustes = { sensibilidad: 1, tercera: false, mapaEntero: false };
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Partial<Ajustes>;
    if (typeof g.sensibilidad === 'number') a.sensibilidad = Math.min(3, Math.max(0.3, g.sensibilidad));
    if (typeof g.tercera === 'boolean') a.tercera = g.tercera;
    if (typeof g.mapaEntero === 'boolean') a.mapaEntero = g.mapaEntero;
  } catch { /* sin memoria del navegador: valores de fábrica */ }
  return a;
}

export function guardarAjustes(a: Ajustes): void {
  try { localStorage.setItem(CLAVE, JSON.stringify(a)); } catch { /* no se puede guardar */ }
}
