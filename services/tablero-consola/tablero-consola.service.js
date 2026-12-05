/*
    Author: German Valencia
    Pattern: PLATAFORMA Service - Tablero de administración de la consola (CC-351)
    Description: junta los insumos (repositorio, latido de la base, medidor de tiempos, proceso del API) y arma las vistas con el núcleo
      puro utils/tablero-consola. Cada vista queda 60 s en utils/cache-memoria (regla 31: los widgets de cada administrador la piden cada
      minuto y no deben cargar la base). Un insumo que falla no tumba la vista: queda en null y se anota en «parcial» (regla 12).
      Dependencias por constructor (AD-15).
*/
const N = require('../../utils/tablero-consola/tablero-consola');
const Repo = require('../../repositories/tablero-consola/tablero-consola.repository');
const Salud = require('../plataforma/salud.service');
const { medidor: Medidor } = require('../../middlewares/medir-tiempos');
const { crearCacheMemoria } = require('../../utils/cache-memoria');

const DIA = 86400000;
const CACHE_MS = 60000;
const CACHE_SISTEMA_MS = 15000;
const isoDias = (ahora, dias) => new Date(Math.floor(ahora / DIA) * DIA - dias * DIA).toISOString();

const procesoActual = () => ({
  memoriaMb: Math.round(process.memoryUsage().rss / 1048576),
  activoS: Math.round(process.uptime()),
});

class TableroConsolaService {
  constructor({ repo = Repo, salud = Salud, medidor = Medidor, proceso = procesoActual, ahora = () => Date.now(), cacheMs = CACHE_MS, cacheSistemaMs = CACHE_SISTEMA_MS } = {}) {
    Object.assign(this, { repo, salud, medidor, proceso, ahora });
    this.cache = crearCacheMemoria({ ttlMs: cacheMs, max: 2, ahora });
    this.cacheSistema = crearCacheMemoria({ ttlMs: cacheSistemaMs, max: 2, ahora });
  }

  async _insumo(nombre, fn, parcial) {
    try {
      return await fn();
    } catch (error) {
      console.error(`TableroConsola.${nombre}:`, error?.message || error);
      parcial.push(nombre);
      return null;
    }
  }

  principal() {
    return this.cache.obtener('principal', async () => {
      const ahora = this.ahora();
      const parcial = [];
      const [conteos, sesionesPorDia, ticketsPorEstado, pagosPorMes, suscriptores] = await Promise.all([
        this._insumo('conteos', () => this.repo.conteos({ hoyIso: isoDias(ahora, 0), hace7Iso: isoDias(ahora, 6) }), parcial),
        this._insumo('sesiones', () => this.repo.sesionesPorDia(isoDias(ahora, 29)), parcial),
        this._insumo('tickets', () => this.repo.ticketsPorEstado(), parcial),
        this._insumo('pagos', () => this.repo.pagosPorMes(N.ultimosMeses(12, ahora)[0]), parcial),
        this._insumo('suscriptores', () => this.repo.suscriptores(), parcial),
      ]);
      return N.principal({ conteos, sesionesPorDia, ticketsPorEstado, pagosPorMes, suscriptores, parcial }, ahora);
    });
  }

  /** La rapidez de las rutas cambia con cada petición: la vista «Sistema» se guarda menos (15 s). */
  sistema() {
    return this.cacheSistema.obtener('sistema', async () => {
      const ahora = this.ahora();
      const parcial = [];
      const [bd, logsPorDia, tablas, infraestructura] = await Promise.all([
        this._insumo('bd', () => this.salud.baseDeDatos(), parcial),
        this._insumo('logs', () => this.repo.logsPorDia(isoDias(ahora, 6)), parcial),
        this._insumo('tablas', () => this.repo.tablas(), parcial),
        this._insumo('infraestructura', () => this.repo.infraestructura(), parcial),
      ]);
      const tiempos = this.medidor.resumen();
      return N.sistema({ bd, logsPorDia, tablas, infraestructura, tiempos, proceso: this.proceso(), parcial }, ahora);
    });
  }
}

module.exports = new TableroConsolaService();
module.exports.TableroConsolaService = TableroConsolaService;
