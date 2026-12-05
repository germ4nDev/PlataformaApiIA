/*
    Author: German Valencia
    Repositorio de la administración de tickets (cierre del CC-337, regla 5): el único que toca PTL_TicketsAP con el modelo de la
    administración (models/ticket-ap). El servicio valida con el DTO, llama aquí y avisa por socket después del commit.
    Cada escritura va en su transacción y devuelve objetos planos; «no existe» se devuelve como null para que el servicio responda 404.
    Sin la columna IDENTITY en create/update (la quita el DTO).
*/
const { sequelize } = require('../../database/connection');
const { TicketAPModel } = require('../../models/ticket-ap');

const Ticket = TicketAPModel(sequelize);
const plano = (r) => (r ? r.get({ plain: true }) : null);

/** Lista con los filtros dados; `atributos` reduce las columnas (consumo de la IA). */
async function listar(filtros = {}, atributos = null) {
  const opciones = { where: filtros };
  if (atributos) opciones.attributes = atributos;
  return (await Ticket.findAll(opciones)).map(plano);
}

async function porCodigo(codigoTicket) {
  return plano(await Ticket.findOne({ where: { codigoTicket } }));
}

async function crear(fila) {
  return sequelize.transaction(async (t) => plano(await Ticket.create(fila, { transaction: t })));
}

/** Actualiza y devuelve la fila nueva; null si no existe. */
async function actualizar(codigoTicket, datos) {
  return sequelize.transaction(async (t) => {
    const existe = await Ticket.findOne({ where: { codigoTicket }, transaction: t });
    if (!existe) return null;
    await Ticket.update(datos, { where: { codigoTicket }, transaction: t });
    return plano(await Ticket.findOne({ where: { codigoTicket }, transaction: t }));
  });
}

/** Elimina y devuelve { nombreTicket } del ticket borrado; null si no existe. */
async function eliminar(codigoTicket) {
  return sequelize.transaction(async (t) => {
    const existe = await Ticket.findOne({ where: { codigoTicket }, transaction: t });
    if (!existe) return null;
    await Ticket.destroy({ where: { codigoTicket }, transaction: t });
    return { nombreTicket: existe.nombreTicket };
  });
}

module.exports = { listar, porCodigo, crear, actualizar, eliminar };
