// Preferencias de este aparato. No van en la partida.
const CLAVE = 'juego.jugador.ajustes';

export interface Ajustes { sensibilidad: number; saltoAutomatico: boolean; tercera: boolean }

export function cargarAjustes(tactil: boolean): Ajustes {
  const a: Ajustes = { sensibilidad: 1, saltoAutomatico: tactil, tercera: false };
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Partial<Ajustes>;
    if (typeof g.sensibilidad === 'number') a.sensibilidad = Math.min(3, Math.max(0.3, g.sensibilidad));
    if (typeof g.saltoAutomatico === 'boolean') a.saltoAutomatico = g.saltoAutomatico;
    if (typeof g.tercera === 'boolean') a.tercera = g.tercera;
  } catch { /* sin memoria del navegador: valores de fábrica */ }
  return a;
}

export function guardarAjustes(a: Ajustes): void {
  try { localStorage.setItem(CLAVE, JSON.stringify(a)); } catch { /* no se puede guardar */ }
}
