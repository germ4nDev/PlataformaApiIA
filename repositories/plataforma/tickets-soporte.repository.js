/*
    Author: German Valencia
    Repositorio del ticket de soporte (CC-337): inserta en PTL_TicketsAP la fila que arma utils/soporte/ticket-soporte, con las columnas
    de origen de la migración 069 (codigoSuscriptor, codigoEmpresa, canalTicket, contextoTicket).
    Usa su propio modelo (nombre distinto, misma tabla) para que el modelo de la administración (models/ticket-ap) no lea esas columnas:
    así la lista de tickets sigue funcionando aunque la 069 aún no se haya corrido; sin ella, crear responde MIGRACION_PENDIENTE (503).
    Sin la columna IDENTITY (ticketId) en el create.
*/
const { DataTypes } = require('sequelize');
const { sequelize } = require('../../database/connection');
const { esColumnaInexistente, migracionPendiente } = require('../../helpers/errores.helper');

const texto = (n, nulo = false) => ({ type: DataTypes.STRING(n), allowNull: nulo });

const TicketSoporte = sequelize.define('PTL_TicketsAPSoporte', {
  codigoTicket: { type: DataTypes.STRING(50), primaryKey: true, allowNull: false },
  codigoAplicacion: texto(50),
  codigoSuite: texto(50),
  codigoModulo: texto(50),
  codigoClase: texto(50),
  fechaTicket: texto(50),
  nombreTicket: texto(100),
  codigoUsuarioSender: texto(50),
  codigoUsuarioAsignado: texto(50),
  fechaAsignacion: texto(50),
  prioridad: texto(50),
  colorPrioridad: texto(50),
  descripcionTicket: texto(4000),
  definicionRequerimiento: texto(4000),
  capturaTicket: texto(255),
  estadoTicket: texto(50),
  codigoSuscriptor: texto(200, true),
  codigoEmpresa: texto(200, true),
  canalTicket: texto(20, true),
  contextoTicket: texto(2000, true),
  codigoUsuarioCreacion: texto(200),
  fechaCreacion: texto(100),
  codigoUsuarioModificacion: texto(200),
  fechaModificacion: texto(100),
}, { tableName: 'PTL_TicketsAP', timestamps: false });

/** Inserta el ticket en una transacción; devuelve la fila creada (objeto plano). */
async function crear(fila) {
  try {
    return await sequelize.transaction(async (t) => {
      const creado = await TicketSoporte.create(fila, { transaction: t });
      return creado.get({ plain: true });
    });
  } catch (error) {
    if (esColumnaInexistente(error)) throw migracionPendiente('069_ticket_soporte.sql');
    throw error;
  }
}

module.exports = { crear };
