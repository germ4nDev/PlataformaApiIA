const { Router } = require('express');
const { getLayoutByUsuario, saveOrUpdateLayout } = require('../controllers/usuarios-widgets.controller');
const { validarSesion } = require("../middlewares/validar-sesion");
const { validarJWT } = require("../middlewares/validar-jwt");
// CC-351: el tablero de la consola de un usuario solo lo guarda ese usuario
const { soloDatosPropios } = require("../middlewares/validar-propio");

const router = Router();
// router.use(validarSesion);

router.get('/:codigoUsuario', validarJWT, getLayoutByUsuario);

router.post('/', [validarJWT, validarSesion, soloDatosPropios], saveOrUpdateLayout);

module.exports = router;