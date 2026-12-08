/*
    Author: John Castañeda
    Ruta: /api/servidores
*/
const { Router } = require("express");
const { validarJWT } = require("../middlewares/validar-jwt");
const { validarSesion } = require("../middlewares/validar-sesion");

const {
    getServidores,
    getServidorById,
    createServidor,
    updateServidor,
    deleteServidor
} = require("../controllers/servidores.controller");
const { validarPermiso } = require('../middlewares/validar-permiso');

const router = Router();

// Token antes que sesión en cada ruta: así validarSesion compara el usuario de la sesión con el del token (CC-361)
router.get("/", [validarJWT, validarSesion], getServidores);

router.get("/:id", [validarJWT, validarSesion], getServidorById);

router.post("/", [validarJWT, validarSesion, validarPermiso('ACT_SERVIDORES_CREAR')], createServidor);

router.put("/:id", [validarJWT, validarSesion, validarPermiso('ACT_SERVIDORES_MODIFICAR')], updateServidor);

router.delete("/:id", [validarJWT, validarSesion, validarPermiso('ACT_SERVIDORES_ELIMINAR')], deleteServidor);

module.exports = router;