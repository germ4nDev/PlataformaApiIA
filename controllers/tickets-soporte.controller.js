/*
    Author: German Valencia
    Controlador del ticket de soporte (CC-337), router /api/tickets-ap:
      POST /api/tickets-ap/soporte   JWT + sesión + ACT_SOPORTE_TICKET_CREAR
        { nombreTicket, descripcionTicket, codigoAplicacion, codigoSuite, codigoModulo, codigoClase, prioridad?, capturaTicket?,
          canal?: 'web'|'tableta'|'telefono', contexto?: { ruta, pestana, puerto, modulo, navegador, idioma, pantalla } }
        → 201 { ok, ticket }
    El remitente sale del token y el suscriptor y la empresa de la sesión (nunca del cuerpo).
*/
const S = require('../services/tickets-soporte.service');
const { manejar, contextoUsuario } = require('../helpers/controlador.helper');

const crear = manejar('TicketsSoporte.crear', async (req, res) =>
  res.status(201).json({
    ok: true,
    ticket: await S.crear(req.body, { codigoUsuario: contextoUsuario(req).codigoUsuario, sesion: req.sesionContexto }),
  }));

module.exports = { crear };
