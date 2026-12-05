/*
    Author: German Valencia
    Ruta: /api/actividades
*/
const { Router } = require("express");
const { check } = require("express-validator");
const { validarCampos } = require("../middlewares/validar-campos");
const { validarSesion } = require("../middlewares/validar-sesion");
const { validarJWT } = require("../middlewares/validar-jwt");
const {
  getActividades,
  getActividadById,
  getActividadByCodeApp,
  getActividadByCodeSuite,
  getActividadByCodeModulo,
  createActividad,
  updateActividad,
  deleteActividad,
} = require("../controllers/actividades.controller");
const { validarPermiso } = require('../middlewares/validar-permiso');

const router = Router();
//router.use(validarJWT);
// router.use(validarSesion);

router.get("/", validarJWT, getActividades);

router.get("/:id", validarJWT, getActividadById);

router.get("/app/:id", validarJWT, getActividadByCodeApp);

router.get("/suite/:id", validarJWT, getActividadByCodeSuite);

router.get("/modulo/:id", validarJWT, getActividadByCodeModulo);

router.post("/", [validarJWT, validarSesion, validarPermiso('ACT_ACT_CREAR')], createActividad);

router.put("/:id", [validarJWT, validarSesion, validarPermiso('ACT_ACT_MODIFICAR')], updateActividad)

router.delete("/:id", [validarJWT, validarSesion, validarPermiso('ACT_ACT_ELIMINAR')], deleteActividad);

module.exports = router;
