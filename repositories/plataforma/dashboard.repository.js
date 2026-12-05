/*
    Tablero de la consola (/api/dashboard): consultas de solo lectura sobre las tablas PTL_ vigentes.
    Revisión 2026-12-04: las consultas anteriores usaban tablas y columnas que no existen (PTLTickets, PTLFacturacion,
    suscriptorId, paqueteId); respaldo en _respaldos/2026-12-04_revision-seguridad.
*/
const { QueryTypes } = require('sequelize');
const { sequelize } = require('../../database/connection');

// Estados de ticket: siglas de PTL_Estados (PE, PR, AS, CE, EL) y los nombres largos que guardan los tickets viejos.
const TICKET_ABIERTO = "'PE','ABIERTO','PENDIENTE'";
const TICKET_EN_PROGRESO = "'PR','AS','PROCESO','ASIGNADO','EN_PROGRESO'";
const TICKET_RESUELTO = "'CE','CERRADO','RESUELTO'";

class DashboardRepository {

  /** Suscripciones vigentes por paquete activo. */
  async getPaquetesPorSuscriptor() {
    return sequelize.query(`
            SELECT p.nombrePaquete AS label, COUNT(sc.paqueteSCId) AS total
            FROM dbo.PTL_Paquetes p
            LEFT JOIN dbo.PTL_PaquetesSC sc ON sc.codigoPaquete = p.codigoPaquete AND sc.estadoLicencia = 1
            WHERE p.estadoPaquete = 1
            GROUP BY p.nombrePaquete
            ORDER BY p.nombrePaquete
        `, { type: QueryTypes.SELECT });
  }

  /** Tickets por aplicación activa y estado (los eliminados no cuentan). */
  async getResumenTickets() {
    return sequelize.query(`
            SELECT a.nombreAplicacion AS aplicacion,
                SUM(CASE WHEN UPPER(t.estadoTicket) IN (${TICKET_RESUELTO}) THEN 1 ELSE 0 END) AS resueltos,
                SUM(CASE WHEN UPPER(t.estadoTicket) IN (${TICKET_EN_PROGRESO}) THEN 1 ELSE 0 END) AS enProgreso,
                SUM(CASE WHEN UPPER(t.estadoTicket) IN (${TICKET_ABIERTO}) THEN 1 ELSE 0 END) AS abiertos
            FROM dbo.PTL_Aplicaciones a
            LEFT JOIN dbo.PTL_TicketsAP t ON t.codigoAplicacion = a.codigoAplicacion
            WHERE a.estadoAplicacion = 1
            GROUP BY a.nombreAplicacion
            ORDER BY a.nombreAplicacion
        `, { type: QueryTypes.SELECT });
  }

  /**
   * Pagos del año en curso por mes (en miles), separados por la periodicidad de la suscripción pagada.
   * Sin periodicidad registrada se cuenta como mensual (la venta usa 'MENSUAL' cuando no es anual).
   */
  async getFacturacionMRR() {
    return sequelize.query(`
            WITH pagos AS (
                SELECT TRY_CONVERT(datetime2, LEFT(h.fechaPago, 19)) AS fecha, h.montoPagado AS monto,
                       UPPER(ISNULL(sc.periodicidad, 'MENSUAL')) AS periodo
                FROM dbo.PTL_HistorialFacturacion h
                OUTER APPLY (SELECT TOP 1 x.periodicidad FROM dbo.PTL_PaquetesSC x
                             WHERE x.codigoLicencia = h.codigoLicencia ORDER BY x.paqueteSCId DESC) sc
                WHERE h.estadoPago = 1
            )
            SELECT DATENAME(month, fecha) AS mes, MONTH(fecha) AS numMes,
                SUM(CASE WHEN periodo = 'ANUAL' THEN monto ELSE 0 END) / 1000.0 AS anuales,
                SUM(CASE WHEN periodo IN ('SEMESTRAL', 'TRIMESTRAL') THEN monto ELSE 0 END) / 1000.0 AS intermedios,
                SUM(CASE WHEN periodo NOT IN ('ANUAL', 'SEMESTRAL', 'TRIMESTRAL') THEN monto ELSE 0 END) / 1000.0 AS mensuales
            FROM pagos
            WHERE fecha IS NOT NULL AND YEAR(fecha) = YEAR(GETDATE())
            GROUP BY DATENAME(month, fecha), MONTH(fecha)
            ORDER BY numMes ASC
        `, { type: QueryTypes.SELECT });
  }
}

module.exports = new DashboardRepository();
