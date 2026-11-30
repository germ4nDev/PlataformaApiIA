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

// router.use(validarSesion);
// router.use(validarJWT);

router.get("/", getTickets);

router.get("/:id", getTicketById);

router.post("/", [validarJWT, validarSesion, validarPermiso('ACT_TICKETS_CREAR')], createTicket);

// CC-337: ticket de soporte que envía cualquier usuario desde el menú del perfil (web, tableta y teléfono)
router.post("/soporte", [validarJWT, validarSesion, validarPermiso('ACT_SOPORTE_TICKET_CREAR')], TicketsSoporte.crear);

router.put("/:id", [validarJWT, validarSesion, validarPermiso('ACT_TICKETS_MODIFICAR')], updateTicket);

router.delete("/:id", [validarJWT, validarSesion, validarPermiso('ACT_TICKETS_ELIMINAR')], deleteTicket);

module.exports = router;