/*
    Author: German Valencia
    Refactored for: QPLUS Architecture Pattern & Strict Validations
    Ruta: /api/sesiones
*/
const { Router } = require("express");
const { validarJWT } = require("../middlewares/validar-jwt");
const { validarPermiso } = require('../middlewares/validar-permiso');
const { validarSesion } = require("../middlewares/validar-sesion");
const { actualizarContextoSesion } = require('../controllers/contexto.controller');

const {
  getSesionesActivas,
  getSesionById,
  registrarSesion,
  actualizarContextoNavegacion,
  cerrarSesion
} = require("../controllers/sesiones.controller");

const router = Router();

// Lista de sesiones activas de todos (nombre, correo, dispositivo): solo con ACT_SESIONES_VER (078; CC-359).
// «/activas» corrige el «/activaas» que nadie llamaba.
router.get("/", [validarJWT, validarSesion, validarPermiso('ACT_SESIONES_VER')], getSesionesActivas);

router.get("/activas", [validarJWT, validarSesion, validarPermiso('ACT_SESIONES_VER')], getSesionesActivas);

// Una sesión: solo la propia (la de otro usuario responde 404)
router.get("/:id", [validarJWT, validarSesion], getSesionById);

router.post("/", validarJWT, registrarSesion);

router.post('/contexto', [validarJWT], actualizarContextoSesion);

router.put("/contexto/:id", [validarJWT, validarSesion], actualizarContextoNavegacion);

router.delete("/:id", [validarJWT, validarSesion], cerrarSesion);

module.exports = router;