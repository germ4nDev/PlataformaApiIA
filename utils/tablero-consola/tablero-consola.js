/*
    Author: German Valencia
    Pattern: PLATAFORMA Núcleo puro - Tablero de administración de la consola (CC-351, AD-16)
    Description: arma las dos vistas del tablero de la consola (/starter/home) con lo que trae el repositorio, sin tocar la base:
      - principal(insumos, ahora): KPIs (suscriptores, usuarios, sesiones, licencias, tickets, aplicaciones), conteo por módulo del menú,
        sesiones por día y canal (30 días), tickets por estado, pagos por mes (12 meses) y la tabla de suscriptores con su próximo pago.
      - sistema(insumos, ahora): base de datos, rapidez de las rutas (regla 31: < 1 s), memoria y tiempo activo del API, registros de
        actividad por día (7 días), volumen de las tablas de la Plataforma e infraestructura (servidores y conexiones).
    Regla 12: lo que no llega queda en null («Sin dato» en la web); nada se inventa.
*/
const DIA = 86400000;
const UMBRAL_LENTA_MS = 1000;      // regla 31
const UMBRAL_ATENTO_MS = 500;
const DIAS_AVISO_PAGO = 30;

const num = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

/** Días (AAAA-MM-DD, UTC) desde hace n-1 días hasta hoy, en orden. */
function ultimosDias(n, ahora) {
  const hoy = Math.floor(ahora / DIA) * DIA;
  return Array.from({ length: n }, (_, i) => new Date(hoy - (n - 1 - i) * DIA).toISOString().slice(0, 10));
}

/** Meses (AAAA-MM, UTC) desde hace n-1 meses hasta este, en orden. */
function ultimosMeses(n, ahora) {
  const d = new Date(ahora);
  return Array.from({ length: n }, (_, i) => {
    const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - (n - 1 - i), 1));
    return m.toISOString().slice(0, 7);
  });
}

/** Canal de una sesión por su dispositivo: computador, tableta, telefono u otro (servicios, node, sin dato). */
function canalDeDispositivo(dispositivo) {
  const d = String(dispositivo || '').toLowerCase();
  if (!d || d === 'node') return 'otro';
  if (/ipad|tablet|pixel ta|sm-t|tab /.test(d)) return 'tableta';
  if (/iphone|android|mobile|movil|móvil/.test(d)) return 'telefono';
  if (/desktop|windows|macintosh|linux|x11|cros/.test(d)) return 'computador';
  return 'otro';
}

const CANALES = ['computador', 'tableta', 'telefono', 'otro'];

/** Filas { dia, dispositivo, n } → series por canal para los días pedidos (0 donde no hubo inicios). */
function sesionesPorDia(filas, ahora, dias = 30) {
  const etiquetas = ultimosDias(dias, ahora);
  const indice = new Map(etiquetas.map((d, i) => [d, i]));
  const series = Object.fromEntries(CANALES.map((c) => [c, new Array(dias).fill(0)]));
  for (const f of filas || []) {
    const i = indice.get(String(f.dia || '').slice(0, 10));
    if (i === undefined) continue;
    series[canalDeDispositivo(f.dispositivo)][i] += num(f.n) || 0;
  }
  return { dias: etiquetas, series };
}

/** Semáforo de un pago próximo: rojo vencido, amarillo en los próximos 30 días, verde después; null sin fecha. */
function semaforoPago(fechaIso, ahora) {
  const t = Date.parse(fechaIso || '');
  if (Number.isNaN(t)) return { dias: null, semaforo: null };
  const dias = Math.floor((t - ahora) / DIA);
  return { dias, semaforo: dias < 0 ? 'rojo' : dias <= DIAS_AVISO_PAGO ? 'amarillo' : 'verde' };
}

/** Tickets abiertos: los que no están cerrados ni resueltos (CE = cerrado en las clases de ticket). */
const ESTADOS_CERRADOS = new Set(['CE', 'CERRADO', 'RESUELTO', 'CANCELADO', 'FINALIZADO']);
const ticketAbierto = (estado) => !ESTADOS_CERRADOS.has(String(estado || '').trim().toUpperCase());

function principal(insumos = {}, ahora = Date.now()) {
  const c = insumos.conteos || null;
  const tickets = (insumos.ticketsPorEstado || []).map((t) => ({ estado: String(t.estado || '').trim() || null, n: num(t.n) || 0 }));
  const abiertos = insumos.ticketsPorEstado ? tickets.filter((t) => ticketAbierto(t.estado)).reduce((s, t) => s + t.n, 0) : null;

  const suscriptores = (insumos.suscriptores || []).map((s) => {
    const pago = semaforoPago(s.proximoPago, ahora);
    return {
      codigo: s.codigoSuscriptor,
      nombre: s.nombreSuscriptor,
      usuarios: num(s.usuarios) || 0,
      licencias: num(s.licencias) || 0,
      proximoPago: s.proximoPago || null,
      diasParaPago: pago.dias,
      semaforo: s.estado === false || s.estado === 0 ? 'gris' : pago.semaforo,
      activo: !(s.estado === false || s.estado === 0),
    };
  }).sort((a, b) => (a.diasParaPago ?? Infinity) - (b.diasParaPago ?? Infinity));

  const porVencer = insumos.suscriptores ? suscriptores.filter((s) => s.activo && s.semaforo && s.semaforo !== 'verde').length : null;

  const meses = ultimosMeses(12, ahora);
  const montoMes = new Map((insumos.pagosPorMes || []).map((p) => [String(p.mes).slice(0, 7), { monto: num(p.monto) || 0, n: num(p.n) || 0 }]));

  return {
    generado: new Date(ahora).toISOString(),
    kpis: {
      suscriptoresActivos: c ? num(c.suscriptoresActivos) : null,
      suscriptoresTotal: c ? num(c.suscriptoresTotal) : null,
      usuariosActivos: c ? num(c.usuariosActivos) : null,
      usuariosEnLinea: c ? num(c.usuariosEnLinea) : null,
      sesionesActivas: c ? num(c.sesionesActivas) : null,
      sesionesHoy: c ? num(c.sesionesHoy) : null,
      licenciasActivas: c ? num(c.licenciasActivas) : null,
      licenciasPorVencer: porVencer,
      ticketsAbiertos: abiertos,
      ticketsTotal: insumos.ticketsPorEstado ? tickets.reduce((s, t) => s + t.n, 0) : null,
      aplicacionesActivas: c ? num(c.aplicacionesActivas) : null,
      modulosActivos: c ? num(c.modulosActivos) : null,
    },
    /** Conteo por módulo raíz del menú (su translateKey): la web lo pone en la tarjeta de cada módulo. */
    modulos: c ? {
      ACTIVIDADES: num(c.actividades),
      APLICACIONES: num(c.aplicacionesActivas),
      AUTENTICACION: num(c.sesionesActivas),
      BIBLIOTECA: num(c.bibliotecas),
      LOGS: num(c.logs7d),
      PAQUETES: num(c.paquetesActivos),
      SERVIDORES: num(c.servidores),
      SITIOS: num(c.sitios),
      SUSCRIPTORES: num(c.suscriptoresActivos),
      SISTEMA: num(c.parametros),
      TICKETS: abiertos,
      USUARIOS: num(c.usuariosActivos),
      UTILIDADES: num(c.widgetsActivos),
    } : {},
    sesionesPorDia: insumos.sesionesPorDia ? sesionesPorDia(insumos.sesionesPorDia, ahora) : null,
    ticketsPorEstado: insumos.ticketsPorEstado ? tickets : null,
    pagosPorMes: insumos.pagosPorMes ? { meses, montos: meses.map((m) => montoMes.get(m)?.monto || 0), pagos: meses.map((m) => montoMes.get(m)?.n || 0) } : null,
    suscriptores: insumos.suscriptores ? suscriptores : null,
    parcial: insumos.parcial || [],
  };
}

/** Semáforo de una ruta por su p95: rojo ≥ 1 s (regla 31), amarillo ≥ 0,5 s. */
const semaforoRuta = (p95) => (p95 === null ? null : p95 >= UMBRAL_LENTA_MS ? 'rojo' : p95 >= UMBRAL_ATENTO_MS ? 'amarillo' : 'verde');

function sistema(insumos = {}, ahora = Date.now()) {
  const tiempos = (insumos.tiempos || [])
    .map((t) => ({ ...t, semaforo: semaforoRuta(num(t.p95)) }))
    .sort((a, b) => (b.p95 || 0) - (a.p95 || 0));
  const lentas = insumos.tiempos ? tiempos.filter((t) => t.semaforo === 'rojo').length : null;
  const muestras = tiempos.reduce((s, t) => s + (t.n || 0), 0);

  const dias = ultimosDias(7, ahora);
  const porDia = new Map((insumos.logsPorDia || []).map((l) => [String(l.dia).slice(0, 10), num(l.n) || 0]));
  const proceso = insumos.proceso || null;

  return {
    generado: new Date(ahora).toISOString(),
    kpis: {
      baseDatos: insumos.bd ? { ok: !!insumos.bd.ok, ms: num(insumos.bd.ms) } : null,
      rutasLentas: lentas,
      rutasMedidas: insumos.tiempos ? tiempos.length : null,
      muestras: insumos.tiempos ? muestras : null,
      peorP95: tiempos.length ? tiempos[0].p95 : null,
      memoriaMb: proceso ? num(proceso.memoriaMb) : null,
      activoHoras: proceso ? Math.round((num(proceso.activoS) || 0) / 360) / 10 : null,
      logs7d: insumos.logsPorDia ? dias.reduce((s, d) => s + (porDia.get(d) || 0), 0) : null,
    },
    tiempos: insumos.tiempos ? tiempos : null,
    logsPorDia: insumos.logsPorDia ? { dias, n: dias.map((d) => porDia.get(d) || 0) } : null,
    tablas: insumos.tablas ? insumos.tablas.map((t) => ({ tabla: t.tabla, filas: num(t.filas) || 0 })).sort((a, b) => b.filas - a.filas) : null,
    infraestructura: insumos.infraestructura || null,
    parcial: insumos.parcial || [],
  };
}

module.exports = { principal, sistema, canalDeDispositivo, sesionesPorDia, semaforoPago, semaforoRuta, ticketAbierto, ultimosDias, ultimosMeses, UMBRAL_LENTA_MS };
