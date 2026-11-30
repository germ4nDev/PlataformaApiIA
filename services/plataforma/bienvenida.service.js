/*
    Author: German Valencia
    Pattern: PLATAFORMA Service - Página de bienvenida del API (usuario 2026-11-29)
    Description: Reúne lo que muestra GET / (API en línea, base de datos con el mismo latido de /api/salud, hora del servidor, versión,
      tiempo activo y aplicaciones montadas por su manifiesto) y lo pasa, con los textos en el idioma de la petición
      (familia PLATAFORMA.API.BIENVENIDA.*, helpers/idioma.helper.t), al núcleo puro utils/plataforma/bienvenida. No toca la base directo:
      la revisión de la base es la de salud.service.
*/
const Salud = require('./salud.service');
const { manifiestos } = require('../../helpers/cargador-apps');
const { t, idiomaActual } = require('../../helpers/idioma.helper');
const { armarPagina } = require('../../utils/plataforma/bienvenida');
const { version } = require('../../package.json');

const L = 'PLATAFORMA.API.BIENVENIDA.';

/** Textos de la página: llave → español (lo de siempre en español; en otro idioma, el JSON de la web). */
const TEXTOS = {
  titulo: ['PLATFORM_API', 'API de la Plataforma'],
  subtitulo: ['DATA_SERVICE_FOR_PLATFORM_APPS', 'Servicio de datos de la Plataforma y sus aplicaciones en la web, la tableta y el teléfono.'],
  enLinea: ['API_IS_UP', 'El API está en línea'],
  api: ['SERVICE', 'Servicio'],
  baseDatos: ['DATABASE', 'Base de datos'],
  conectada: ['CONNECTED', 'Conectada'],
  sinConexion: ['NO_CONNECTION', 'Sin conexión'],
  horaServidor: ['SERVER_TIME_UTC', 'Hora del servidor (UTC)'],
  version: ['VERSION', 'Versión'],
  tiempoActivo: ['UPTIME', 'Tiempo activo'],
  aplicaciones: ['LOADED_APPLICATIONS', 'Aplicaciones cargadas'],
  sinAplicaciones: ['NO_APPLICATIONS_LOADED', 'Ninguna aplicación cargada'],
  latidoNota: ['STATUS_CHECKED_EVERY_30_SECONDS', 'El estado se vuelve a revisar cada 30 s en'],
  actualizado: ['LAST_CHECK', 'Última revisión:'],
  pie: ['NO_SENSITIVE_DATA_SHOWN', 'Esta página no muestra datos sensibles.'],
  ms: ['MS', 'ms'],
  d: ['DAYS_SHORT', 'd'],
  h: ['HOURS_SHORT', 'h'],
  min: ['MINUTES_SHORT', 'min'],
};

function textos() {
  const r = {};
  for (const [clave, [hoja, es]] of Object.entries(TEXTOS)) r[clave] = t(L + hoja, {}, es);
  return r;
}

function aplicaciones() {
  try {
    return manifiestos().map((a) => a.manifiesto?.nombre || a.nombre);
  } catch (_) {
    return [];
  }
}

async function pagina() {
  return armarPagina({
    idioma: idiomaActual(),
    textos: textos(),
    estado: {
      bd: await Salud.baseDeDatos(),
      hora: new Date().toISOString(),
      version,
      segundosActivo: process.uptime(),
      aplicaciones: aplicaciones(),
    },
  });
}

module.exports = { pagina, TEXTOS, LLAVE: L };
