/* Author: German Valencia */
const Joi = require('joi');
const SesionesService = require('../services/sesiones.service');
const { responderError, validarCon } = require('../helpers/errores.helper');
const { contextoUsuario } = require('../helpers/controlador.helper');
const sesionesService = new SesionesService();

/** Entrada: el código de la sesión es obligatorio; el resto es el contexto de navegación (lo filtra el servicio). */
const ContextoSesionSchema = Joi.object({
  codigoSesion: Joi.string().trim().max(200).required()
    .messages({ 'any.required': 'El código de sesión es obligatorio', 'string.empty': 'El código de sesión es obligatorio' }),
}).unknown(true);

const actualizarContextoSesion = async (req, res) => {
  try {
    const { codigoSesion, ...datosContexto } = validarCon(ContextoSesionSchema, req.body || {});

    // Solo la sesión del propio usuario (el del token); la de otro responde 404 (CC-358)
    await sesionesService.actualizarContextoNavegacion(codigoSesion, datosContexto, { dueno: contextoUsuario(req).codigoUsuario });

    return res.status(200).json({
      ok: true,
      msg: 'Contexto de sesión actualizado correctamente'
    });
  } catch (error) {
    // Regla 31: entrada mala → 400; sesión inexistente (p. ej. el código guardado de una sesión anterior) → 404; nunca 500
    return responderError(res, error, 'CONTEXTO SESION');
  }
};

module.exports = {
  actualizarContextoSesion
};
