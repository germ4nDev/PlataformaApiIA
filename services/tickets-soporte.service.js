/*
    Author: German Valencia
    Servicio del ticket de soporte desde el menú del perfil (CC-337). Valida lo que manda el navegador (Joi), arma la fila con el núcleo
    puro (utils/soporte/ticket-soporte), la guarda por el repositorio y, después del commit, avisa por socket a la administración de
    tickets ('tickets-actualizados', el mismo evento que escucha su lista). No toca la base directo (regla 5).
*/
const Joi = require('joi');
const { v4: uuidv4 } = require('uuid');
const { validarCon } = require('../helpers/errores.helper');
const { emitir } = require('../helpers/socket.helper');
const { armarTicketSoporte, CANALES, PRIORIDADES } = require('../utils/soporte/ticket-soporte');
const repositorio = require('../repositories/plataforma/tickets-soporte.repository');

const ESQUEMA = Joi.object({
  codigoAplicacion: Joi.string().trim().max(50).required(),
  codigoSuite: Joi.string().trim().max(50).required(),
  codigoModulo: Joi.string().trim().max(50).required(),
  codigoClase: Joi.string().trim().max(50).required(),
  nombreTicket: Joi.string().trim().max(100).required(),
  descripcionTicket: Joi.string().trim().max(4000).required(),
  prioridad: Joi.string().trim().uppercase().valid(...Object.keys(PRIORIDADES)).default('MEDIA'),
  capturaTicket: Joi.string().trim().max(255).allow('', null).optional(),
  canal: Joi.string().trim().lowercase().valid(...CANALES).default('web'),
  contexto: Joi.object().unknown(true).allow(null).optional(),
});

const deSesion = (sesion, campo) => sesion?.[campo] ?? sesion?.dataValues?.[campo] ?? null;

/**
 * @param {object} cuerpo   req.body
 * @param {object} quien    { codigoUsuario (token), sesion (req.sesionContexto) }
 * @returns {Promise<object>} el ticket creado
 */
async function crear(cuerpo, { codigoUsuario, sesion } = {}) {
  const datos = validarCon(ESQUEMA, cuerpo || {});
  const fila = armarTicketSoporte({
    datos,
    codigoUsuario,
    codigoSuscriptor: deSesion(sesion, 'codigoSuscriptor'),
    codigoEmpresa: deSesion(sesion, 'codigoEmpresaSC'),
    codigoTicket: uuidv4(),
    ahora: new Date().toISOString(),
  });
  const ticket = await repositorio.crear(fila);
  emitir('tickets-actualizados', { action: 'create', msg: `Ticket de soporte: ${ticket.nombreTicket}` });
  return ticket;
}

module.exports = { crear, ESQUEMA };
