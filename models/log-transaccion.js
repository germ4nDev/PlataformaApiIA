/*
    Author: German Valencia
    Log de transacciones de las aplicaciones (PTL_LogTransaccionesAP).
    CC-350 (revisión previa al despliegue, 2026-12-04): el modelo pedía columnas que la tabla no tiene (codigoSuite, codigoModulo,
    usuarioId, fechaLog) y GET /api/logs-transacciones respondía 500. Ahora sigue la tabla tal como está en la base:
    logId (IDENTITY), codigoAplicacion, fecha (datetime), descripcionLog, codigoError, mensajeError, usuarioGenerador y la auditoría
    (fechaCreacion y fechaModificacion son datetime en esta tabla). Respaldo del modelo anterior en _respaldos/2026-12-04_menores.
*/
const Joi = require('joi');
const { DataTypes } = require('sequelize');

const LogTransaccionSchema = Joi.object({
  codigoAplicacion: Joi.string().max(200).required()
    .messages({ 'any.required': 'El código de la aplicación es obligatorio.' }),
  fecha: Joi.date().iso().optional(),
  descripcionLog: Joi.string().max(500).required()
    .messages({ 'any.required': 'La descripción de la transacción es obligatoria.' }),
  codigoError: Joi.string().max(50).allow('', null).optional(),
  mensajeError: Joi.string().max(500).allow('', null).optional(),
  usuarioGenerador: Joi.string().max(100).required()
    .messages({ 'any.required': 'El usuario que generó la transacción es obligatorio.' }),
  codigoUsuarioCreacion: Joi.string().max(200).allow('', null).optional(),
  codigoUsuarioModificacion: Joi.string().max(200).allow('', null).optional(),
});

const LogTransaccionDTO = (rawData) => {
  const { error, value } = LogTransaccionSchema.validate(rawData, { abortEarly: false, stripUnknown: true });
  if (error) {
    throw {
      statusCode: 400,
      type: 'ValidationError',
      msg: error.details.map((d) => d.message).join(' | '),
      details: error.details.map((d) => ({ campo: d.context.key, mensaje: d.message })),
    };
  }
  const ahora = new Date();
  return {
    codigoAplicacion: value.codigoAplicacion.trim(),
    fecha: value.fecha || ahora,
    descripcionLog: value.descripcionLog.trim(),
    codigoError: value.codigoError || null,
    mensajeError: value.mensajeError || null,
    usuarioGenerador: value.usuarioGenerador.trim(),
    codigoUsuarioCreacion: value.codigoUsuarioCreacion || value.usuarioGenerador.trim(),
    fechaCreacion: ahora,
    codigoUsuarioModificacion: value.codigoUsuarioModificacion || value.codigoUsuarioCreacion || value.usuarioGenerador.trim(),
    fechaModificacion: ahora,
  };
};

const LogTransaccionModel = (sequelize) =>
  sequelize.define('PTL_LogTransaccionesAP', {
    logId: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    codigoAplicacion: { type: DataTypes.STRING(200), allowNull: false },
    fecha: { type: DataTypes.DATE, allowNull: false },
    descripcionLog: { type: DataTypes.STRING(500), allowNull: false },
    codigoError: { type: DataTypes.STRING(50), allowNull: true },
    mensajeError: { type: DataTypes.STRING(500), allowNull: true },
    usuarioGenerador: { type: DataTypes.STRING(100), allowNull: false },
    codigoUsuarioCreacion: { type: DataTypes.STRING(200), allowNull: true },
    fechaCreacion: { type: DataTypes.DATE, allowNull: true },
    codigoUsuarioModificacion: { type: DataTypes.STRING(200), allowNull: true },
    fechaModificacion: { type: DataTypes.DATE, allowNull: true },
  }, { tableName: 'PTL_LogTransaccionesAP', timestamps: false });

module.exports = { LogTransaccionModel, LogTransaccionDTO, LogTransaccionSchema };
