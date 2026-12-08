/*
    Author: German Valencia
    Núcleo puro de validarSesion (AD-16, prueba en _pruebas/sesion-propia.test.js). CC-360.
    Una sesión solo vale para el usuario que la abrió: el x-sesion-id de otro usuario con un token propio responde 401.
    Sin usuario del token (rutas que ponen validarSesion antes de validarJWT) no se compara: lo decide la ruta.
*/

const limpio = (valor) => (typeof valor === 'string' && valor.trim() ? valor.trim().toLowerCase() : null);

/**
 * Dice si la sesión pertenece al usuario del token.
 * @param {object} sesion fila de PTL_Sesiones (modelo Sequelize u objeto plano)
 * @param {string} codigoUsuario usuario del token (req.codigoUsuario)
 * @returns {'propia'|'ajena'|'sin-token'}
 */
function sesionDelUsuario(sesion, codigoUsuario) {
  const delToken = limpio(codigoUsuario);
  if (!delToken) return 'sin-token';
  const deSesion = limpio(sesion?.codigoUsuario ?? sesion?.dataValues?.codigoUsuario);
  return deSesion && deSesion === delToken ? 'propia' : 'ajena';
}

module.exports = { sesionDelUsuario };
