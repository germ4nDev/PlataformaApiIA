/*
    Middleware: validarIdEntero(param = 'id')
    Para las rutas cuyo :id es una llave IDENTITY (entero). Sin él, un id como «abc» llegaba a SQL Server y respondía 500
    («Conversion failed … to data type int»). Ahora responde 400 ID_INVALIDO antes de consultar (CC-350, revisión previa al despliegue).
*/
const { responderError, crearError } = require('../helpers/errores.helper');

const validarIdEntero = (param = 'id') => (req, res, next) => {
  const valor = String(req.params[param] ?? '');
  if (!/^\d{1,10}$/.test(valor) || Number(valor) > 2147483647) {
    return responderError(res, crearError(400, `El identificador «${param}» debe ser un número entero`, 'ID_INVALIDO'));
  }
  next();
};

module.exports = { validarIdEntero };
