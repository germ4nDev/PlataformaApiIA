/*
    Author: German Valencia
    Helper: idioma de la petición y textos del API traducidos (traducciones de Porttos, fase 4; usuario 2026-11-27).
    Description:
      - middleware: toma el idioma de la petición (encabezado `x-idioma` que pone la web; si no, `Accept-Language`) y lo deja en un
        contexto de la petición (AsyncLocalStorage), así los servicios no tienen que recibirlo por parámetro.
      - idiomaActual(): 'es' fuera de una petición (tareas programadas, sockets) o si no llegó idioma.
      - t(llave, params, textoEs): el texto en el idioma de la petición desde los mismos JSON de la web (repositorio de traducciones:
        I18N_DIR, la carpeta de la web o datos/i18n). En español devuelve `textoEs` tal cual (lo de siempre); si falta la llave o el
        archivo, también `textoEs`: nunca la llave cruda. Parámetros {{nombre}} como en la web.
      Las llaves de los textos del API van en la familia PORTTOS.API.* (_pruebas/llaves-util.js). Diccionario en caché 60 s por idioma.
*/
const { AsyncLocalStorage } = require('async_hooks');
const Traducciones = require('../repositories/plataforma/traducciones.repository');

const contexto = new AsyncLocalStorage();
const CACHE_MS = 60000;
const cache = new Map();   // idioma → { hasta, plano }

function idiomaDe(req) {
  const crudo = String(req.headers['x-idioma'] || req.headers['accept-language'] || '').trim().toLowerCase();
  const sigla = crudo.slice(0, 2);
  return /^[a-z]{2}$/.test(sigla) ? sigla : 'es';
}

function middleware(req, res, next) {
  contexto.run({ idioma: idiomaDe(req) }, next);
}

const idiomaActual = () => contexto.getStore()?.idioma || 'es';

function aplanar(o, p = '', r = {}) {
  for (const [k, v] of Object.entries(o || {})) {
    const q = p ? `${p}.${k}` : k;
    if (v && typeof v === 'object') aplanar(v, q, r); else r[q] = v;
  }
  return r;
}

function diccionario(idioma, ahora = Date.now()) {
  const c = cache.get(idioma);
  if (c && c.hasta > ahora) return c.plano;
  let plano = {};
  try { plano = aplanar(Traducciones.leer(idioma) || {}); } catch (_) { plano = {}; }
  cache.set(idioma, { hasta: ahora + CACHE_MS, plano });
  return plano;
}

const interpolar = (texto, params) => String(texto).replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (params && params[k] !== undefined && params[k] !== null ? String(params[k]) : m));

/** Texto en el idioma de la petición; en español (o sin traducción) el texto de siempre. */
function t(llave, params, textoEs, idioma = idiomaActual()) {
  if (idioma === 'es') return textoEs;
  const v = diccionario(idioma)[llave];
  return typeof v === 'string' && v ? interpolar(v, params) : textoEs;
}

/** Texto de una llave en un idioma dado, también en español (lo leen documentos que no salen de una petición, como el PDF de impacto). */
function textoDe(llave, params, respaldo, idioma = idiomaActual()) {
  const v = diccionario(idioma === 'en' ? 'en' : 'es')[llave];
  return interpolar(typeof v === 'string' && v ? v : respaldo, params);
}

/* ───── Respuesta traducida: frases conocidas del API (familia PORTTOS.API.*) ─────
   El texto en español de cada llave PORTTOS.API.* es la frase tal como la arma el API; con {{nombre}} es una plantilla (la parte variable:
   cifras, nombres de terminal o de puerto). traducirRespuesta cambia, en los campos de texto de la respuesta (CAMPOS), cada frase conocida
   por su traducción; lo demás (datos, nombres propios, frases aún sin llave) queda igual. Así cada pestaña se traduce agregando sus frases
   al diccionario, sin tocar sus servicios. */
const PREFIJO_API = 'PORTTOS.API.';
// Solo campos que se muestran; nunca códigos que la web compara (estado, categoria, unidad, tipo…), que seguirían en español
const CAMPOS = new Set(['titulo', 'subtitulo', 'tendencia', 'label', 'etiqueta', 'nota', 'texto', 'descripcion', 'metricLabel', 'tituloFooter',
  'mensaje', 'detalle', 'estadoTexto', 'leyenda', 'tituloKpi',
  'title', 'subtitle', 'legend', 'descripcionTerminal',   // tarjetas de terminal (campos en inglés) — fase 5
  'ubicacion', 'subtituloContenedores', 'subtituloGranel', 'subtituloCargaSuelta', 'subtituloRoro', 'subtituloBodegas',   // Virtual Gate — fase 6
  'resumenTurno', 'explicacion',   // Analista IA — fase 6
  'name',   // nombre de cada serie de las gráficas (leyenda) — fase 6
  'categoriaNombre',   // Capacidad: nombre de la categoría del nodo — fase 6
  'valorCompleto',   // valor con su unidad en palabras (TRM) — fase 6
  'estadoCanal', 'pilotaje',   // condiciones del canal (Marítimo) — fase 6
  'fecha_evento',   // marca de cada reporte operativo (Hoy, Ayer, Pronóstico, Alerta) — fase 6
  'agenciaNaviera']);   // solo su marcador «NO REPORTADA» es frase; los nombres son datos — fase 6
// Listas de textos que se muestran (categorías de las gráficas): se traduce cada elemento conocido
const LISTAS = new Set(['labels', 'leyendas', 'categorias']);
const frasesCache = new Map();   // idioma → { hasta, exactas: Map(es → destino), plantillas: [{ re, nombres, destino }] }
const escaparRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NUMERICOS = new Set(['n', 'm', 'total', 'pct', 'umbral', 'h']);
const SEPARADOR = ' · ';

function frases(idioma, ahora = Date.now()) {
  const c = frasesCache.get(idioma);
  if (c && c.hasta > ahora) return c;
  const es = diccionario('es', ahora); const destino = diccionario(idioma, ahora);
  const exactas = new Map(); const plantillas = [];
  for (const [llave, textoEs] of Object.entries(es)) {
    if (!llave.startsWith(PREFIJO_API) || typeof textoEs !== 'string' || typeof destino[llave] !== 'string' || !destino[llave]) continue;
    if (!/\{\{\s*\w+\s*\}\}/.test(textoEs)) { exactas.set(textoEs, destino[llave]); continue; }
    const nombres = [];
    const re = new RegExp(`^${textoEs.split(/(\{\{\s*\w+\s*\}\})/).map((p) => {
      const m = p.match(/^\{\{\s*(\w+)\s*\}\}$/);
      // Fase 6: los parámetros con nombre de cifra solo aceptan cifras, para que una plantilla corta («{{n}} del puerto») no
      // atrape un texto cualquiera («Zona logística del puerto»)
      if (m) { nombres.push(m[1]); return NUMERICOS.has(m[1]) ? '(-?[\\d.,]+)' : '(.+?)'; }
      return escaparRe(p);
    }).join('')}$`);
    plantillas.push({ re, nombres, destino: destino[llave], largo: textoEs.length });
  }
  plantillas.sort((a, b) => b.largo - a.largo);   // la más específica primero
  const r = { hasta: ahora + CACHE_MS, exactas, plantillas };
  frasesCache.set(idioma, r);
  return r;
}

/** Una frase completa conocida (exacta o plantilla); si no, null. */
function frase(texto, f) {
  if (f.exactas.has(texto)) return f.exactas.get(texto);
  for (const p of f.plantillas) {
    const m = texto.match(p.re);
    if (m) return interpolar(p.destino, Object.fromEntries(p.nombres.map((n, i) => [n, m[i + 1]])));
  }
  return null;
}

/** Una frase del API en otro idioma; si no es conocida, igual. */
function traducirTexto(texto, idioma = idiomaActual()) {
  if (idioma === 'es' || typeof texto !== 'string' || !texto) return texto;
  const f = frases(idioma);
  const entera = frase(texto, f);
  if (entera !== null) return entera;
  // Fase 6: frases armadas por partes («Hoy · maíz · SIMULADO», «… · 3 sin capacidad»): se traduce cada parte conocida;
  // las demás (nombres, productos) quedan igual
  if (texto.includes(SEPARADOR)) {
    // Primero la frase entera más un rótulo final conocido («Aspiradores · grúas · cintas · SIMULADO»)
    const corte = texto.lastIndexOf(SEPARADOR);
    const inicio = frase(texto.slice(0, corte), f); const fin = frase(texto.slice(corte + SEPARADOR.length), f);
    if (inicio !== null && fin !== null) return inicio + SEPARADOR + fin;
    const partes = texto.split(SEPARADOR);
    const traducidas = partes.map((p) => frase(p, f) ?? p);
    if (traducidas.some((t, i) => t !== partes[i])) return traducidas.join(SEPARADOR);
  }
  // Fase 5: textos de la base guardados con un párrafo HTML (<p>…</p>): se traduce el contenido y se conserva la etiqueta
  const html = texto.match(/^\s*<p>([\s\S]*)<\/p>\s*$/i);
  if (html) {
    const dentro = traducirTexto(html[1], idioma);
    if (dentro !== html[1]) return `<p>${dentro}</p>`;
  }
  return texto;
}

/** Recorre la respuesta y traduce los campos de texto conocidos (copia; no toca el objeto original). */
function traducirObjeto(v, idioma = idiomaActual(), prof = 0) {
  if (idioma === 'es' || prof > 10 || v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map((x) => traducirObjeto(x, idioma, prof + 1));
  if (v instanceof Date || Buffer.isBuffer(v)) return v;
  // Registros de Sequelize y otros objetos con toJSON: se traducen sus datos planos (no su estructura interna: dataValues, _options…)
  if (typeof v.toJSON === 'function') {
    const plano = v.toJSON();
    if (plano !== v) return traducirObjeto(plano, idioma, prof);
  }
  const out = {};
  for (const [k, x] of Object.entries(v)) {
    if (typeof x === 'string' && CAMPOS.has(k)) out[k] = traducirTexto(x, idioma);
    else if (Array.isArray(x) && LISTAS.has(k)) out[k] = x.map((e) => (typeof e === 'string' ? traducirTexto(e, idioma) : traducirObjeto(e, idioma, prof + 1)));
    else out[k] = traducirObjeto(x, idioma, prof + 1);
  }
  return out;
}

/** Middleware: en otro idioma, res.json sale con las frases conocidas del API traducidas. En español no hace nada. */
function traducirRespuesta(req, res, next) {
  const idioma = idiomaActual();
  if (idioma === 'es') return next();
  const json = res.json.bind(res);
  res.json = (cuerpo) => {
    try { return json(traducirObjeto(cuerpo, idioma)); } catch (_) { return json(cuerpo); }
  };
  return next();
}

module.exports = { middleware, traducirRespuesta, idiomaActual, idiomaDe, t, textoDe, interpolar, traducirTexto, traducirObjeto, CAMPOS,
  _contexto: contexto, _cache: cache, _frases: frasesCache };
