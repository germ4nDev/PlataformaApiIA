/*
    Author: German Valencia
    Pattern: PLATAFORMA Repository - Tablero de administración de la consola (CC-351)
    Description: único acceso a la base del tablero de la consola. Solo lectura, solo tablas de la Plataforma (PTL_*), sin respaldos.
      Regla 31: los filtros comparan la columna tal cual (texto ISO contra texto ISO, bit contra bit); nada de funciones sobre la columna
      en el WHERE. Las fechas de sesiones, pagos y registros son texto ISO UTC.
*/
const { QueryTypes } = require('sequelize');
const { db } = require('../../database/connection');

const q = (sql, replacements = {}) => db.sequelize.query(sql, { replacements, type: QueryTypes.SELECT });

/** Un conteo por módulo del menú y los totales de los KPIs, en una sola ida a la base. */
async function conteos({ hoyIso, hace7Iso }) {
  const [fila] = await q(`
    SELECT
      (SELECT COUNT(*) FROM dbo.PTL_Suscriptores WITH (NOLOCK) WHERE estadoSuscriptor = 1) AS suscriptoresActivos,
      (SELECT COUNT(*) FROM dbo.PTL_Suscriptores WITH (NOLOCK)) AS suscriptoresTotal,
      (SELECT COUNT(*) FROM dbo.PTL_Usuarios WITH (NOLOCK) WHERE estadoUsuario = 1) AS usuariosActivos,
      (SELECT COUNT(*) FROM dbo.PTL_Usuarios WITH (NOLOCK) WHERE isOnline = 1) AS usuariosEnLinea,
      (SELECT COUNT(*) FROM dbo.PTL_Sesiones WITH (NOLOCK) WHERE activa = 1) AS sesionesActivas,
      (SELECT COUNT(*) FROM dbo.PTL_Sesiones WITH (NOLOCK) WHERE fechaLogin >= :hoy) AS sesionesHoy,
      (SELECT COUNT(*) FROM dbo.PTL_PaquetesSC WITH (NOLOCK) WHERE estadoLicencia = 1) AS licenciasActivas,
      (SELECT COUNT(*) FROM dbo.PTL_Aplicaciones WITH (NOLOCK) WHERE estadoAplicacion = 1) AS aplicacionesActivas,
      (SELECT COUNT(*) FROM dbo.PTL_ModulosAP WITH (NOLOCK) WHERE estadoModulo = 1) AS modulosActivos,
      (SELECT COUNT(*) FROM dbo.PTL_Actividades WITH (NOLOCK) WHERE estadoActividad = 1) AS actividades,
      (SELECT COUNT(*) FROM dbo.PTL_Bibliotecas WITH (NOLOCK) WHERE estadoBiblioteca = 1) AS bibliotecas,
      (SELECT COUNT(*) FROM dbo.PTL_LogActividadesAP WITH (NOLOCK) WHERE fechaLog >= :hace7) AS logs7d,
      (SELECT COUNT(*) FROM dbo.PTL_Paquetes WITH (NOLOCK) WHERE estadoPaquete = 1) AS paquetesActivos,
      (SELECT COUNT(*) FROM dbo.PTL_Servidor WITH (NOLOCK) WHERE estadoServidor = 1) AS servidores,
      (SELECT COUNT(*) FROM dbo.PTL_SitiosAP WITH (NOLOCK) WHERE estadoSitio = 1) AS sitios,
      (SELECT COUNT(*) FROM dbo.PTL_ParametrosSistema WITH (NOLOCK) WHERE estadoParametro = 1) AS parametros,
      (SELECT COUNT(*) FROM dbo.PTL_WidgetsMaestro WITH (NOLOCK) WHERE estadoWidget = 1) AS widgetsActivos`,
  { hoy: hoyIso, hace7: hace7Iso });
  return fila || null;
}

/** Inicios de sesión desde una fecha ISO, por día y dispositivo (el canal lo decide el núcleo). */
const sesionesPorDia = (desdeIso) => q(`
  SELECT LEFT(fechaLogin, 10) AS dia, dispositivo, COUNT(*) AS n
  FROM dbo.PTL_Sesiones WITH (NOLOCK)
  WHERE fechaLogin >= :desde
  GROUP BY LEFT(fechaLogin, 10), dispositivo`, { desde: desdeIso });

/** Tickets por estado. */
const ticketsPorEstado = () => q(`
  SELECT estadoTicket AS estado, COUNT(*) AS n FROM dbo.PTL_TicketsAP WITH (NOLOCK) GROUP BY estadoTicket`);

/** Pagos recibidos desde una fecha ISO, por mes. */
const pagosPorMes = (desdeIso) => q(`
  SELECT LEFT(fechaPago, 7) AS mes, SUM(CAST(montoPagado AS BIGINT)) AS monto, COUNT(*) AS n
  FROM dbo.PTL_HistorialFacturacion WITH (NOLOCK)
  WHERE fechaPago >= :desde AND estadoPago = 1
  GROUP BY LEFT(fechaPago, 7)`, { desde: desdeIso });

/** Cada suscriptor con sus usuarios activos, licencias activas y el próximo pago más cercano. */
const suscriptores = () => q(`
  SELECT s.codigoSuscriptor, s.nombreSuscriptor, s.estadoSuscriptor AS estado,
    (SELECT COUNT(*) FROM dbo.PTL_UsuariosSC u WITH (NOLOCK) WHERE u.codigoSuscriptor = s.codigoSuscriptor AND u.estadoUsuarioSC = 1) AS usuarios,
    (SELECT COUNT(*) FROM dbo.PTL_PaquetesSC p WITH (NOLOCK) WHERE p.codigoSuscriptor = s.codigoSuscriptor AND p.estadoLicencia = 1) AS licencias,
    (SELECT MIN(p.fechaProximoPago) FROM dbo.PTL_PaquetesSC p WITH (NOLOCK) WHERE p.codigoSuscriptor = s.codigoSuscriptor AND p.estadoLicencia = 1) AS proximoPago
  FROM dbo.PTL_Suscriptores s WITH (NOLOCK)`);

/** Registros de actividad desde una fecha ISO, por día. */
const logsPorDia = (desdeIso) => q(`
  SELECT LEFT(fechaLog, 10) AS dia, COUNT(*) AS n FROM dbo.PTL_LogActividadesAP WITH (NOLOCK)
  WHERE fechaLog >= :desde GROUP BY LEFT(fechaLog, 10)`, { desde: desdeIso });

/** Filas de las tablas de la Plataforma (sin respaldos *_bk* ni *respaldo*). */
const tablas = () => q(`
  SELECT t.name AS tabla, SUM(p.rows) AS filas
  FROM sys.tables t JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
  WHERE t.name LIKE 'PTL[_]%' AND t.name NOT LIKE '%[_]bk%' AND t.name NOT LIKE '%respaldo%'
  GROUP BY t.name`);

/** Servidores de bases y conexiones de suscriptor (solo conteos: nada de nombres, usuarios ni claves). */
async function infraestructura() {
  const [fila] = await q(`
    SELECT
      (SELECT COUNT(*) FROM dbo.PTL_Servidor WITH (NOLOCK) WHERE estadoServidor = 1) AS servidores,
      (SELECT COUNT(*) FROM dbo.PTL_ConexionesBD WITH (NOLOCK) WHERE estadoConexion = 1) AS conexiones`);
  return fila || null;
}

module.exports = { conteos, sesionesPorDia, ticketsPorEstado, pagosPorMes, suscriptores, logsPorDia, tablas, infraestructura };
