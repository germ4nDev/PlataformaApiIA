/*
    Author: German Valencia
    Repositorio de sesiones (PTL_Sesiones por el modelo models/sesion; CC-357). Las escrituras van en su propia transacción y devuelven,
    junto con el resultado, cuántas sesiones activas quedan (contadas dentro de ella): el servicio avisa por socket después del commit.
      listar({ soloActivas })                         sesiones, la más reciente primero (instancias del modelo, como antes)
      obtener(codigoSesion, dueno)                    la sesión o null
      registrar(dto)                                  desactiva las activas del mismo usuario, crea la nueva → { sesion, total }
      actualizarContexto(codigoSesion, campos, dueno) solo si está activa → { sesion, total } o null si no existe
                                                      (sesion = la fila leída antes de actualizar: sirve para nombreUsuario, no para el contexto nuevo)
      cerrar(codigoSesion, dueno)                     → { sesion, total } o null si no existe
    dueno (opcional, CC-358): codigoUsuario que sale del token; una sesión de otro usuario se trata como inexistente.
*/
const { sequelize } = require('../../database/connection');
const { SesionModel } = require('../../models/sesion');

const Sesion = SesionModel(sequelize);
const ahora = () => new Date().toISOString();

/** Filtro por código de sesión y, si se da, por dueño. */
const donde = (codigoSesion, dueno, extra = {}) => ({ codigoSesion, ...extra, ...(dueno ? { codigoUsuario: dueno } : {}) });

/** Cuántas sesiones activas hay (para el aviso; regla 31: se cuenta, no se carga la lista). */
const activas = (t) => Sesion.count({ where: { activa: true }, transaction: t });

const listar = ({ soloActivas = false } = {}) =>
  Sesion.findAll({ ...(soloActivas ? { where: { activa: true } } : {}), order: [['fechaLogin', 'DESC']] });

const obtener = (codigoSesion, dueno) => Sesion.findOne({ where: donde(codigoSesion, dueno) });

function registrar(dto) {
  return sequelize.transaction(async (t) => {
    await Sesion.update(
      { activa: false, fechaLogout: ahora() },
      { where: { codigoUsuario: dto.codigoUsuario, activa: true }, transaction: t }
    );
    const sesion = await Sesion.create(dto, { transaction: t });
    return { sesion, total: await activas(t) };
  });
}

function actualizarContexto(codigoSesion, campos, dueno) {
  return sequelize.transaction(async (t) => {
    const sesion = await Sesion.findOne({ where: donde(codigoSesion, dueno, { activa: true }), transaction: t });
    if (!sesion) return null;
    await Sesion.update(campos, { where: { codigoSesion }, transaction: t });
    return { sesion, total: await activas(t) };
  });
}

function cerrar(codigoSesion, dueno) {
  return sequelize.transaction(async (t) => {
    const sesion = await Sesion.findOne({ where: donde(codigoSesion, dueno), transaction: t });
    if (!sesion) return null;
    await Sesion.update({ activa: false, fechaLogout: ahora() }, { where: { codigoSesion }, transaction: t });
    return { sesion, total: await activas(t) };
  });
}

module.exports = { listar, obtener, registrar, actualizarContexto, cerrar };
