/*
    Author: German Valencia
    Rutas: tablero de administración de la consola (CC-351). Solo lectura, con JWT y sesión. Ver el controlador para el contrato.
*/
const express = require('express');
const { validarJWT } = require('../../middlewares/validar-jwt');
const { validarSesion } = require('../../middlewares/validar-sesion');
const T = require('../../controllers/tablero-consola/tablero-consola.controller');

const router = express.Router();
router.get('/principal', [validarJWT, validarSesion], T.principal);
router.get('/sistema', [validarJWT, validarSesion], T.sistema);

module.exports = router;
