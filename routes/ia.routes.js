// ia.routes.js
const express = require('express');
const router = express.Router();
const iaAssistantController = require('../controllers/ia-assistant.controller');
const { validarSesion } = require("../middlewares/validar-sesion");
const { validarJWT } = require("../middlewares/validar-jwt");

// Token antes que sesión: así validarSesion compara el usuario de la sesión con el del token (CC-361). Se mantiene activo (regla 8).
router.post('/ask', [validarJWT, validarSesion], iaAssistantController.ask.bind(iaAssistantController));

module.exports = router;
