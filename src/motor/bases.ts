// Lo mínimo para usar IndexedDB con promesas. Una base por cosa, con una sola tabla.
export const esperar = <T>(p: IDBRequest<T>) => new Promise<T>((si, no) => { p.onsuccess = () => si(p.result); p.onerror = () => no(p.error); });

/** Se resuelve cuando lo pedido ya está escrito. */
export const escrito = (t: IDBTransaction) => new Promise<void>((si, no) => {
  t.oncomplete = () => si();
  t.onerror = t.onabort = () => no(t.error ?? new Error('El navegador no ha podido guardar'));
});

export interface Base { leer(): IDBObjectStore; escribir(): { tabla: IDBObjectStore; fin: Promise<void>; ya(): void } }

const abiertas = new Map<string, Promise<Base>>();
export function abrirBase(nombre: string, tabla: string): Promise<Base> {
  let b = abiertas.get(nombre);
  if (!b) {
    const abrir = indexedDB.open(nombre, 1);
    abrir.onupgradeneeded = () => abrir.result.createObjectStore(tabla);
    abiertas.set(nombre, b = esperar(abrir).then((base) => ({
      leer: () => base.transaction(tabla).objectStore(tabla),
      escribir() {
        const t = base.transaction(tabla, 'readwrite');
        return { tabla: t.objectStore(tabla), fin: escrito(t), ya: () => t.commit() };
      },
    })));
    b.catch(() => abiertas.delete(nombre)); // que se pueda volver a intentar
  }
  return b;
}
