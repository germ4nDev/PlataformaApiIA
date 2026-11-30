/*
    Author: German Valencia
    Núcleo puro del ticket de soporte que envía el usuario desde el menú del perfil (CC-337, AD-16; prueba en _pruebas/ticket-soporte.test.js).
    El navegador solo manda lo que escribe el usuario (asunto, descripción, clase, prioridad, módulo, captura) y el contexto de la pantalla;
    quién lo envía, el suscriptor y la empresa salen de la sesión, y el estado inicial lo fija este núcleo: ABIERTO, SIN_ASIGNAR y PENDIENTE,
    igual que un ticket nuevo de la administración sin asignar. Así nadie se asigna un ticket ni lo cierra desde el perfil.
*/

const CANALES = ['web', 'tableta', 'telefono'];

/** Prioridades del formulario de la Plataforma (mismos valores y colores que gestion-ticket); se guardan en mayúsculas como el DTO. */
const PRIORIDADES = {
  MEJORA: '#2738F5',
  BAJA: '#009900',
  MEDIA: '#e6e600',
  ALTA: '#ff9933',
  URGENTE: '#ff0000',
};
const PRIORIDAD_POR_DEFECTO = 'MEDIA';

/** Campos del contexto de la pantalla que se guardan (lo demás se descarta) y su largo máximo. */
const CAMPOS_CONTEXTO = { ruta: 300, pestana: 120, puerto: 120, modulo: 200, navegador: 300, idioma: 10, pantalla: 40 };
const LARGO_CONTEXTO = 2000; // PTL_TicketsAP.contextoTicket NVARCHAR(2000)

const texto = (v) => (typeof v === 'string' ? v.trim() : v === null || v === undefined ? '' : String(v).trim());

/** 'web' | 'tableta' | 'telefono'; cualquier otra cosa → 'web'. */
function canalTicket(valor) {
  const c = texto(valor).toLowerCase();
  return CANALES.includes(c) ? c : 'web';
}

/** Prioridad en mayúsculas y su color; una desconocida → MEDIA. */
function prioridadTicket(valor) {
  const p = texto(valor).toUpperCase();
  const prioridad = Object.prototype.hasOwnProperty.call(PRIORIDADES, p) ? p : PRIORIDAD_POR_DEFECTO;
  return { prioridad, colorPrioridad: PRIORIDADES[prioridad] };
}

/** JSON corto con solo los campos conocidos, cada uno recortado; null si no queda nada. Nunca pasa de LARGO_CONTEXTO. */
function contextoTicket(contexto) {
  if (!contexto || typeof contexto !== 'object') return null;
  const limpio = {};
  for (const [campo, max] of Object.entries(CAMPOS_CONTEXTO)) {
    const v = texto(contexto[campo]);
    if (v) limpio[campo] = v.slice(0, max);
  }
  if (!Object.keys(limpio).length) return null;
  let json = JSON.stringify(limpio);
  // Recorta primero lo menos útil si aún no cabe (los máximos de arriba ya lo evitan; esto es la red)
  for (const campo of ['navegador', 'ruta', 'modulo'] ) {
    if (json.length <= LARGO_CONTEXTO) break;
    delete limpio[campo];
    json = JSON.stringify(limpio);
  }
  return json.length <= LARGO_CONTEXTO ? json : null;
}

/**
 * Fila completa de PTL_TicketsAP para el ticket de soporte.
 * @param {object} p
 * @param {object} p.datos           lo que escribió el usuario, ya validado: nombreTicket, descripcionTicket, codigoAplicacion, codigoSuite,
 *                                   codigoModulo, codigoClase, prioridad?, capturaTicket?, canal?, contexto?
 * @param {string} p.codigoUsuario   del token
 * @param {string} [p.codigoSuscriptor] de la sesión
 * @param {string} [p.codigoEmpresa]    de la sesión
 * @param {string} p.codigoTicket    UUID nuevo
 * @param {string} p.ahora           ISO UTC
 */
function armarTicketSoporte({ datos = {}, codigoUsuario, codigoSuscriptor, codigoEmpresa, codigoTicket, ahora }) {
  const usuario = texto(codigoUsuario);
  if (!usuario) throw { statusCode: 401, msg: 'No hay usuario autenticado en la petición.' };
  const { prioridad, colorPrioridad } = prioridadTicket(datos.prioridad);
  return {
    codigoTicket,
    codigoAplicacion: texto(datos.codigoAplicacion),
    codigoSuite: texto(datos.codigoSuite),
    codigoModulo: texto(datos.codigoModulo),
    codigoClase: texto(datos.codigoClase),
    fechaTicket: ahora,
    nombreTicket: texto(datos.nombreTicket),
    codigoUsuarioSender: usuario,
    codigoUsuarioAsignado: 'SIN_ASIGNAR',
    fechaAsignacion: 'PENDIENTE',
    prioridad,
    colorPrioridad,
    descripcionTicket: texto(datos.descripcionTicket),
    definicionRequerimiento: '',
    capturaTicket: texto(datos.capturaTicket) || 'no-imagen.png',
    estadoTicket: 'ABIERTO',
    codigoSuscriptor: texto(codigoSuscriptor) || null,
    codigoEmpresa: texto(codigoEmpresa) || null,
    canalTicket: canalTicket(datos.canal),
    contextoTicket: contextoTicket(datos.contexto),
    codigoUsuarioCreacion: usuario,
    fechaCreacion: ahora,
    codigoUsuarioModificacion: usuario,
    fechaModificacion: ahora,
  };
}

module.exports = { CANALES, PRIORIDADES, CAMPOS_CONTEXTO, LARGO_CONTEXTO, canalTicket, prioridadTicket, contextoTicket, armarTicketSoporte };
