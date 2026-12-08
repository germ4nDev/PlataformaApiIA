// 1. Importas la conexión a la base de datos
const { sequelize } = require('../database/connection'); // Ajusta la ruta a tu carpeta database

// 2. Importas la función creadora del modelo
const { SesionModel } = require('../models/sesion'); // Ajusta la ruta a tu carpeta models
const { sesionDelUsuario } = require('../utils/seguridad/sesion-propia');

// 🟢 3. ¡LA CLAVE! Instancias el modelo pasándole la conexión
const PTL_Sesiones = SesionModel(sequelize);

const validarSesion = async (req, res, next) => {
  try {
    const codigoSesion = req.header('x-sesion-id');

    if (!codigoSesion) {
      return res.status(401).json({
        ok: false,
        msg: 'No hay identificador de sesión en la petición.'
      });
    }

    // 🟢 Ahora PTL_Sesiones ya no es undefined, ¡es el modelo real con la función findOne!
    const sesionDB = await PTL_Sesiones.findOne({
      where: { codigoSesion, activa: true }
    });

    if (!sesionDB) {
      return res.status(401).json({
        ok: false,
        msg: 'Sesión inactiva o reemplazada desde otro dispositivo.'
      });
    }

    // La sesión solo vale para quien la abrió: x-sesion-id de otro usuario con token propio → 401 (CC-360)
    if (sesionDelUsuario(sesionDB, req.codigoUsuario) === 'ajena') {
      return res.status(401).json({ ok: false, msg: 'La sesión no corresponde al usuario.' });
    }

    req.sesionContexto = sesionDB;
    next();

  } catch (error) {
    console.error('❌ Error crítico en el middleware validarSesion:', error);
    return res.status(500).json({
      ok: false,
      msg: 'Error interno al validar el estado de la sesión.'
    });
  }
};

module.exports = {
  validarSesion
};