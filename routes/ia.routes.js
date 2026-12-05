// ia.routes.js
const express = require('express');
const router = express.Router();
const iaAssistantController = require('../controllers/ia-assistant.controller');
const { validarSesion } = require("../middlewares/validar-sesion");
const { validarJWT } = require("../middlewares/validar-jwt");
router.use(validarSesion);

router.post('/ask', validarJWT, iaAssistantController.ask.bind(iaAssistantController));

module.exports = router;