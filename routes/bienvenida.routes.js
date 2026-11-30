/*
    Author: German Valencia
    Rutas: página de bienvenida del API (usuario 2026-11-29). Pública y de solo lectura (como /api/salud): no escribe, no lleva sesión.
      GET / → HTML «El API está en línea» con el estilo del portal
*/
const express = require('express');
const { inicio } = require('../controllers/bienvenida.controller');

const router = express.Router();
router.get('/', inicio);

module.exports = router;
