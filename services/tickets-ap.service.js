/*
    Author: German Valencia
    Refactored for: QPLUS Architecture, Service Layer Sanitization & Transactional Integrity
    Cierre del CC-337 (2026-12-03, revisión): el servicio ya no toca la base (regla 5): valida con el DTO y usa
    repositories/plataforma/tickets-ap.repository (cada escritura en su transacción). El aviso 'tickets-actualizados' (el que
    escuchan la lista y el tablero de la web) sale con emitir() después del commit (AD-09), nunca dentro de la transacción.
    Dependencias por constructor (AD-15) para las pruebas.
*/
const { TicketAPDTO } = require('../models/ticket-ap');
const RepoTickets = require('../repositories/plataforma/tickets-ap.repository');
const { emitir } = require('../helpers/socket.helper');

const EVENTO = 'tickets-actualizados';
const ATRIBUTOS_IA = ['fechaTicket', 'nombreTicket', 'descripcionTicket', 'estadoTicket'];

class TicketAPService {
  constructor({ repo = RepoTickets, emitir: emitirFn = emitir } = {}) {
    this.repo = repo;
    this.emitir = emitirFn;
  }

  async getTickets(filtros = {}, esParaIA = false) {
    return this.repo.listar(filtros, esParaIA ? ATRIBUTOS_IA : null);
  }

  async getTicketById(codigoTicket) {
    const registro = await this.repo.porCodigo(codigoTicket);
    if (!registro) throw { statusCode: 404, msg: 'No existe el ticket solicitado.' };
    return registro;
  }

  /** Crea un ticket de la administración. */
  async createTicket(rawData) {
    const nuevo = await this.repo.crear(TicketAPDTO(rawData));
    this.emitir(EVENTO, { action: 'create', msg: `Ticket creado: ${nuevo.nombreTicket}` });
    return nuevo;
  }

  /** Actualiza un ticket (el controlador pone codigoUsuarioModificacion del token). */
  async updateTicket(codigoTicket, rawData) {
    const actualizado = await this.repo.actualizar(codigoTicket, TicketAPDTO(rawData));
    if (!actualizado) throw { statusCode: 404, msg: 'No existe el ticket para actualizar.' };
    this.emitir(EVENTO, { action: 'update', msg: `Ticket actualizado: ${actualizado.nombreTicket}` });
    return actualizado;
  }

  async deleteTicket(codigoTicket) {
    const borrado = await this.repo.eliminar(codigoTicket);
    if (!borrado) throw { statusCode: 404, msg: 'No existe el ticket con ese ID para eliminar.' };
    this.emitir(EVENTO, { action: 'delete', msg: `Ticket eliminado: ${borrado.nombreTicket}` });
    return true;
  }
}

module.exports = TicketAPService;
