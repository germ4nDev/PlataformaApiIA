/*
    Author: German Valencia
    Refactored for: QPLUS Architecture & Strict Validations
    Ruta base recomendada: /api/layout
*/
const { Router } = require("express");
const { validarJWT } = require("../middlewares/validar-jwt");
const { validarPermiso } = require('../middlewares/validar-permiso');
const { validarSesion } = require("../middlewares/validar-sesion");
// CC-351: el tablero y las pestañas de un usuario solo los cambia ese usuario (excepción aprobada a la regla 7, CC-348)
const { soloDatosPropios } = require("../middlewares/validar-propio");

const {
  getLayouts,
  getLayoutByUsuario,
  saveOrUpdateLayout,
  getPestanasUsuario,
  savePestanasUsuario,
  getPlantillaMaestra,
  obtenerPlantillaPestana,
  guardarConfiguracionMaestra,
  eliminarLayoutPorPestana
} = require("../controllers/layout.controller");

const router = Router();

// Módulo Layouts (Widgets)
router.get("/", validarJWT, getLayouts);
router.get("/user/:codigoUsuario/:codigoPestana", validarJWT, getLayoutByUsuario);
router.post("/", validarJWT, validarSesion, soloDatosPropios, saveOrUpdateLayout);

// Módulo Pestañas (Tabs)
router.get("/pestanas/user/:codigoUsuario", validarJWT, getPestanasUsuario);

router.get('/plantilla/:codigoPestana', validarJWT, obtenerPlantillaPestana);

router.post("/pestanas", validarJWT, validarSesion, soloDatosPropios, savePestanasUsuario);

router.delete('/usuario/:codigoUsuario/:codigoPestana', validarJWT, validarSesion, soloDatosPropios, eliminarLayoutPorPestana);

// router.get('/plantilla/:codigoPestana', getPlantillaMaestra);

router.put('/plantilla/configurar/:codigoPestana', [
  validarJWT,
  validarSesion,
  validarPermiso('ACT_TABLERO_PLANTILLA')
], guardarConfiguracionMaestra);

module.exports = router;