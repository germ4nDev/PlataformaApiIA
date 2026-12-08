/*
    Author: German Valencia
    Controlador de sesiones (/api/sesiones). Capa delgada: valida la entrada (validarCon), llama al servicio y los errores salen por
    manejar → responderError (400 / 404, nunca 500 por una entrada mala; regla 31).
    Las escrituras son sobre la sesión del propio usuario (excepción de la matriz de permisos): el usuario sale del token (validarJWT),
    nunca del cuerpo; la sesión de otro usuario responde 404 (CC-358).
*/
const Joi = require('joi');
const SesionesService = require('../services/sesiones.service');
const { validarCon } = require('../helpers/errores.helper');
const { manejar, contextoUsuario } = require('../helpers/controlador.helper');

const service = new SesionesService();

const IdSchema = Joi.object({
  id: Joi.string().trim().max(200).required(),
});

/** Usuario dueño de la sesión: el del token. */
const dueno = (req) => contextoUsuario(req).codigoUsuario;

const getSesiones = manejar('SESIONES', async (req, res) => {
  const sesiones = await service.getSesiones();
  return res.status(200).json({ ok: true, sesiones });
});

const getSesionesActivas = manejar('SESIONES', async (req, res) => {
  const sesiones = await service.getSesionesActivas();
  return res.status(200).json({ ok: true, sesiones });
});

const getSesionById = manejar('SESIONES', async (req, res) => {
  const { id } = validarCon(IdSchema, req.params);
  const sesion = await service.getSesionById(id, { dueno: dueno(req) });
  return res.status(200).json({ ok: true, sesion });
});

const registrarSesion = manejar('SESIONES', async (req, res) => {
  // El SesionDTO valida el resto; el usuario es siempre el del token
  const sesion = await service.registrarSesion({ ...req.body, codigoUsuario: dueno(req) });
  return res.status(201).json({ ok: true, sesion });
});

const actualizarContextoNavegacion = manejar('SESIONES', async (req, res) => {
  const { id } = validarCon(IdSchema, req.params);
  const resultado = await service.actualizarContextoNavegacion(id, req.body || {}, { dueno: dueno(req) });
  return res.status(200).json({ ok: true, ...resultado });
});

const cerrarSesion = manejar('SESIONES', async (req, res) => {
  const { id } = validarCon(IdSchema, req.params);
  await service.cerrarSesion(id, { dueno: dueno(req) });
  return res.status(200).json({ ok: true, msg: 'Sesión cerrada correctamente.' });
});

module.exports = {
  getSesiones,
  getSesionesActivas,
  getSesionById,
  registrarSesion,
  actualizarContextoNavegacion,
  cerrarSesion
};
