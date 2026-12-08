/*
    Author: German Valencia
    Servicio de sesiones (núcleo, identidad). Reglas: el DTO valida antes de escribir, las escrituras las hace el repositorio en su
    transacción y los avisos de socket salen después del commit con emitir() (regla 31, AD-09; CC-357). Sesión inexistente → 404.
    Dependencias por constructor (AD-15): new SesionesService({ repo }).
*/
const { SesionDTO } = require('../models/sesion');
const { v4: uuidv4 } = require('uuid');
const { emitir } = require('../helpers/socket.helper');
const RepoSesiones = require('../repositories/plataforma/sesiones.repository');

/** Campos del contexto de navegación que la web puede actualizar. */
const CAMPOS_CONTEXTO = ['codigoSuscriptor', 'codigoSuite', 'codigoEmpresaSC', 'codigoAplicacion', 'codigoModulo'];

class SesionesService {
  constructor({ repo = RepoSesiones } = {}) {
    this.repo = repo;
  }

  /**
   * Aviso al monitor de sesiones; nunca rompe la operación ya guardada. Va a todos los clientes, así que solo lleva el total:
   * la lista (nombre, correo, dispositivo) se pide por GET /api/sesiones, que exige ACT_SESIONES_VER (CC-359).
   */
  avisar(action, total, msg) {
    emitir('sesiones-actualizadas', { action, total, msg });
  }

  getSesiones() {
    return this.repo.listar();
  }

  getSesionesActivas() {
    return this.repo.listar({ soloActivas: true });
  }

  /** dueno (opcional): solo la sesión de ese usuario; la de otro responde 404 (CC-359). */
  async getSesionById(codigoSesion, { dueno } = {}) {
    const sesion = await this.repo.obtener(codigoSesion, dueno);
    if (!sesion) throw { statusCode: 404, msg: 'No existe la sesión solicitada.' };
    return sesion;
  }

  async registrarSesion(rawData) {
    const dto = SesionDTO({
      ...rawData,
      codigoSesion: rawData.codigoSesion || uuidv4(),
      fechaLogin: rawData.fechaLogin || new Date().toISOString(),
    });

    const { sesion, total } = await this.repo.registrar(dto);

    this.avisar('create', total, 'Nueva sesión iniciada');
    // Expulsa la sesión anterior del mismo usuario en los navegadores que la tengan abierta
    emitir('sesion-reemplazada', { codigoUsuario: dto.codigoUsuario, nuevaSesionId: dto.codigoSesion });

    return sesion;
  }

  /** dueno (opcional): el usuario del token; la sesión de otro usuario responde 404, como una que no existe (CC-358). */
  async actualizarContextoNavegacion(codigoSesion, datosContexto = {}, { dueno } = {}) {
    const campos = { ultimaActividad: new Date().toISOString() };
    for (const c of CAMPOS_CONTEXTO) if (datosContexto[c] !== undefined) campos[c] = datosContexto[c];

    const r = await this.repo.actualizarContexto(codigoSesion, campos, dueno);
    if (!r) throw { statusCode: 404, msg: 'No se encontró una sesión activa con ese identificador.' };

    this.avisar('update', r.total, 'Contexto de sesión actualizado');
    return { success: true, ...campos };
  }

  async cerrarSesion(codigoSesion, { dueno } = {}) {
    const r = await this.repo.cerrar(codigoSesion, dueno);
    if (!r) throw { statusCode: 404, msg: 'No existe la sesión a cerrar.' };

    this.avisar('delete', r.total, 'Sesión finalizada');
    return { success: true, msg: 'Sesión cerrada correctamente.' };
  }
}

module.exports = SesionesService;
