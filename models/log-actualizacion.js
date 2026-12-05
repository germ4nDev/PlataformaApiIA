/*
    Author: German Valencia
    Log de actualizaciones de versión por suscriptor (PTL_LogActualizacionesAP).
    CC-350 (revisión previa al despliegue, 2026-12-04): el modelo pedía columnas que la tabla no tiene (fechaLog, descripcionLog,
    codigoUsuario) y GET /api/logs-actualizaciones respondía 500. Ahora sigue la tabla tal como está en la base:
    logId (IDENTITY), codigoAplicacion, codigoVersion, codigoSuscriptor, fecha (datetime), observaciones y la auditoría
    (fechaCreacion y fechaModificacion son datetime en esta tabla). Respaldo del modelo anterior en _respaldos/2026-12-04_menores.
*/
const Joi = require('joi');
const { DataTypes } = require('sequelize');

const LogActualizacionSchema = Joi.object({
  codigoAplicacion: Joi.string().max(200).required()
    .messages({ 'any.required': 'El código de la aplicación es obligatorio.' }),
  codigoVersion: Joi.string().max(200).required()
    .messages({ 'any.required': 'El código de la versión es obligatorio.' }),
  codigoSuscriptor: Joi.string().max(200).required()
    .messages({ 'any.required': 'El código del suscriptor es obligatorio.' }),
  fecha: Joi.date().iso().optional(),
  observaciones: Joi.string().max(4000).allow('', null).optional(),
  codigoUsuarioCreacion: Joi.string().max(200).allow('', null).optional(),
  codigoUsuarioModificacion: Joi.string().max(200).allow('', null).optional(),
});

const LogActualizacionDTO = (rawData) => {
  const { error, value } = LogActualizacionSchema.validate(rawData, { abortEarly: false, stripUnknown: true });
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
    codigoVersion: value.codigoVersion.trim(),
    codigoSuscriptor: value.codigoSuscriptor.trim(),
    fecha: value.fecha || ahora,
    observaciones: value.observaciones || null,
    codigoUsuarioCreacion: value.codigoUsuarioCreacion || null,
    fechaCreacion: ahora,
    codigoUsuarioModificacion: value.codigoUsuarioModificacion || value.codigoUsuarioCreacion || null,
    fechaModificacion: ahora,
  };
};

const LogActualizacionModel = (sequelize) =>
  sequelize.define('PTL_LogActualizacionesAP', {
    logId: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    codigoAplicacion: { type: DataTypes.STRING(200), allowNull: false },
    codigoVersion: { type: DataTypes.STRING(200), allowNull: false },
    codigoSuscriptor: { type: DataTypes.STRING(200), allowNull: false },
    fecha: { type: DataTypes.DATE, allowNull: false },
    observaciones: { type: DataTypes.STRING(4000), allowNull: true },
    codigoUsuarioCreacion: { type: DataTypes.STRING(200), allowNull: true },
    fechaCreacion: { type: DataTypes.DATE, allowNull: true },
    codigoUsuarioModificacion: { type: DataTypes.STRING(200), allowNull: true },
    fechaModificacion: { type: DataTypes.DATE, allowNull: true },
  }, { tableName: 'PTL_LogActualizacionesAP', timestamps: false });

module.exports = { LogActualizacionModel, LogActualizacionDTO, LogActualizacionSchema };
