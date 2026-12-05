/*
    Author: German Valencia
    Pattern: PLATAFORMA Controller - Tablero de administración de la consola (CC-351), router /api/tablero-consola:
      GET /principal  JWT + sesión → { ok, principal: { generado, kpis{ suscriptoresActivos, usuariosActivos, usuariosEnLinea,
          sesionesActivas, sesionesHoy, licenciasActivas, licenciasPorVencer, ticketsAbiertos, aplicacionesActivas, modulosActivos… },
          modulos{ <translateKey del módulo raíz>: n }, sesionesPorDia{ dias[30], series{ computador, tableta, telefono, otro } },
          ticketsPorEstado[{ estado, n }], pagosPorMes{ meses[12], montos[], pagos[] }, suscriptores[], parcial[] } }
      GET /sistema    JWT + sesión → { ok, sistema: { generado, kpis{ baseDatos{ ok, ms }, rutasLentas, rutasMedidas, muestras, peorP95,
          memoriaMb, activoHoras, logs7d }, tiempos[{ ruta, n, p50, p95, max, ultima, semaforo }], logsPorDia{ dias[7], n[] },
          tablas[{ tabla, filas }], infraestructura{ servidores, conexiones }, parcial[] } }
    Solo lectura y solo conteos (sin datos personales). Vistas guardadas 60 s y 15 s.
*/
const S = require('../../services/tablero-consola/tablero-consola.service');
const { manejar } = require('../../helpers/controlador.helper');

const principal = manejar('TableroConsola.principal', async (req, res) => res.json({ ok: true, principal: await S.principal() }));
const sistema = manejar('TableroConsola.sistema', async (req, res) => res.json({ ok: true, sistema: await S.sistema() }));

module.exports = { principal, sistema };
