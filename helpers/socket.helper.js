/*
    Author: German Valencia
    Helper: instancia de Socket.IO y emisión de eventos.
      - emitir(evento, datos, sala): a todos o a una sala, sin fallar si el socket aún no existe.
      - Avisos en el idioma de cada cliente (CC-333, traducciones de Porttos): el cliente avisa su idioma ('idioma') y queda en la sala
        idioma:{sigla} (sockets/salas.socket). Si en el destino hay clientes en otro idioma, a ellos les llegan los datos con las frases
        conocidas del API traducidas (idioma.helper.traducirObjeto, el mismo de las respuestas HTTP); a los demás, los datos tal cual.
        Sin clientes en otro idioma no cambia nada (ni copia ni costo).
      repartoPorIdioma es puro (prueba: _pruebas/avisos-socket-idioma.test.js).
*/
const { PREFIJO_IDIOMA } = require('./salas.helper');

let ioInstance;

/**
 * Qué clientes del destino están en un idioma distinto del español.
 * @param {Map<string, Set<string>>} salas  salas del adaptador (nombre → ids de socket; cada id también es una sala)
 * @param {string} [sala]  destino; sin él, todos los clientes
 * @returns {{ idiomas: Map<string, string[]>, salasOtros: string[] }} ids por idioma y las salas idioma:* que tienen alguno
 */
function repartoPorIdioma(salas, sala) {
  const idiomas = new Map(); const salasOtros = [];
  if (!salas || typeof salas.get !== 'function') return { idiomas, salasOtros };
  const destino = sala ? salas.get(sala) : null;
  if (sala && (!destino || !destino.size)) return { idiomas, salasOtros };
  for (const [nombre, ids] of salas) {
    if (!nombre.startsWith(PREFIJO_IDIOMA)) continue;
    const sigla = nombre.slice(PREFIJO_IDIOMA.length);
    if (sigla === 'es' || !ids || !ids.size) continue;
    const enDestino = [...ids].filter((id) => !destino || destino.has(id));
    if (!enDestino.length) continue;
    idiomas.set(sigla, enDestino);
    salasOtros.push(nombre);
  }
  return { idiomas, salasOtros };
}

/** idioma.helper se pide al emitir (require diferido: lee el repositorio de traducciones y evita ciclos al cargar). */
const traductor = () => require('./idioma.helper');

module.exports = {
  setIO: (io) => {
    ioInstance = io;
  },
  getIO: () => {
    if (!ioInstance) {
      throw new Error("⚠️ Socket.io no ha sido inicializado.");
    }
    return ioInstance;
  },
  /**
   * Emite un evento a todos los clientes (o a una sala) sin fallar si el socket aún no existe
   * (pruebas, procesos que arrancan antes del servidor). Los servicios usan esto, nunca require('index').
   */
  emitir: (evento, datos, sala) => {
    if (!ioInstance) return false;
    let reparto = { idiomas: new Map(), salasOtros: [] };
    try { reparto = repartoPorIdioma(ioInstance.of('/').adapter.rooms, sala); } catch (_) { /* sin adaptador: como siempre */ }
    const base = sala ? ioInstance.to(sala) : ioInstance;
    if (!reparto.salasOtros.length) { base.emit(evento, datos); return true; }
    base.except(reparto.salasOtros).emit(evento, datos);
    for (const [sigla, ids] of reparto.idiomas) {
      let traducidos = datos;
      try { traducidos = traductor().traducirObjeto(datos, sigla); } catch (_) { traducidos = datos; }
      ioInstance.to(ids).emit(evento, traducidos);
    }
    return true;
  },
  repartoPorIdioma
};
