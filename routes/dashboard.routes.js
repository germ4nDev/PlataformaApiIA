// dashboard.routes.js
const { Router } = require('express');
const dashboardController = require('./../controllers/dashboard.controller');
const { validarSesion } = require("../middlewares/validar-sesion");
const { validarJWT } = require('../middlewares/validar-jwt'); // Opcional si proteges las rutas con auth

const router = Router();
// router.use(validarSesion);

// Endpoints del Dashboard
router.get('/usuarios-conectados', validarJWT, dashboardController.obtenerUsuariosConectados);
router.get('/paquetes-suscriptor', validarJWT, dashboardController.obtenerPaquetesPorSuscriptor);
router.get('/resumen-tickets', validarJWT, dashboardController.obtenerResumenTickets);
router.get('/kpi-totales', validarJWT, dashboardController.obtenerKpiTotales);

router.get('/grafica-paquetes', validarJWT, dashboardController.obtenerPaquetesPorSuscriptor);
router.get('/grafica-tickets', validarJWT, dashboardController.obtenerResumenTickets);
router.get('/grafica-facturacion', validarJWT, dashboardController.obtenerFacturacionMRR);

module.exports = router;