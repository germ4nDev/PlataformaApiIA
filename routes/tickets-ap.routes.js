/*
    Author: German Valencia
    Actualización: John Castañeda
    Ruta: /api/tickets
*/
const { Router } = require("express");
const { validarJWT } = require("../middlewares/validar-jwt");
const { validarSesion } = require("../middlewares/validar-sesion");

const {
    getTickets,
    getTicketById,
    createTicket,
    updateTicket,
    deleteTicket
} = require("../controllers/tickets-ap.controller");
const { validarPermiso } = require('../middlewares/validar-permiso');
const TicketsSoporte = require('../controllers/tickets-soporte.controller'); // CC-337

const router = Router();

// Cierre del CC-337 (2026-12-03): la lectura deja de ser pública; pide token y sesión como Países (la web manda el token en cada
// petición). Sin llave de actividad: quien entra a la administración de Tickets ya la ve por el menú.
router.get("/", [validarJWT, validarSesion], getTickets);

router.get("/:id", [validarJWT, validarSesion], getTicketById);

router.post("/", [validarJWT, validarSesion, validarPermiso('ACT_TICKETS_CREAR')], createTicket);

// CC-337: ticket de soporte que envía cualquier usuario desde el menú del perfil (web, tableta y teléfono)
router.post("/soporte", [validarJWT, validarSesion, validarPermiso('ACT_SOPORTE_TICKET_CREAR')], TicketsSoporte.crear);

router.put("/:id", [validarJWT, validarSesion, validarPermiso('ACT_TICKETS_MODIFICAR')], updateTicket);

router.delete("/:id", [validarJWT, validarSesion, validarPermiso('ACT_TICKETS_ELIMINAR')], deleteTicket);

module.exports = router;