/*
    Middleware: soloDatosPropios
    Para las rutas que escriben datos de un usuario (su tablero, sus pestañas): todo codigoUsuario que venga en la ruta o en el cuerpo
    (objeto o arreglo) debe ser el del token (req.codigoUsuario, que pone validarJWT). Si no, 403 NO_ES_PROPIO.
    CC-351 (revisión previa al despliegue; regla 31): antes cualquiera con sesión podía borrar o sobrescribir el tablero de otro usuario.
    Va después de validarJWT.
*/
const { responderError, crearError } = require('../helpers/errores.helper');

/** Núcleo puro: los códigos de usuario de una petición (ruta y cuerpo), sin repetir. */
const codigosDeUsuario = (params = {}, cuerpo) => {
  const lista = [];
  if (params.codigoUsuario) lista.push(params.codigoUsuario);
  const filas = Array.isArray(cuerpo) ? cuerpo : cuerpo && typeof cuerpo === 'object' ? [cuerpo] : [];
  for (const f of filas) if (f && f.codigoUsuario) lista.push(f.codigoUsuario);
  return [...new Set(lista.map((c) => String(c).trim()))];
};

const soloDatosPropios = (req, res, next) => {
  const propio = String(req.codigoUsuario || '').trim();
  if (!propio) return responderError(res, crearError(401, 'Sesión sin usuario', 'SIN_USUARIO'));
  const ajenos = codigosDeUsuario(req.params, req.body).filter((c) => c !== propio);
  if (ajenos.length) return responderError(res, crearError(403, 'Solo puede cambiar sus propios datos', 'NO_ES_PROPIO'));
  next();
};

module.exports = { soloDatosPropios, codigosDeUsuario };
