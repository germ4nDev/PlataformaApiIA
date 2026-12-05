// dashboard.service.js
const { sequelize } = require('../database/connection'); // 1. Importamos primero la instancia de sequelize
const dashboardRepository = require('./../repositories/plataforma/dashboard.repository');

// 2. Importamos las funciones factory de los modelos
const { PaqueteModel } = require('./../models/paquete');
const { UsuarioModel } = require('./../models/usuario');
const { AplicacionModel } = require('./../models/aplicacion'); // Ajusta según el nombre real de tu modelo
const { SuscriptorModel } = require('./../models/suscriptor');

// 3. Inicializamos los modelos pasándoles la instancia de sequelize
const PTL_Paquetes = PaqueteModel(sequelize);
const PTL_Usuarios = UsuarioModel(sequelize);
const PTL_Aplicaciones = AplicacionModel(sequelize);
const PTL_Suscriptores = SuscriptorModel(sequelize);

class DashboardService {

  async getUsuariosConectados() {
    try {
      const total = await PTL_Usuarios.count({
        where: { isOnline: true }
      });

      return { total };
    } catch (error) {
      throw new Error(`Error en servicio de usuarios: ${error.message}`);
    }
  }

  async getKpiTotales() {
    try {
      const totalUsuarios = await PTL_Usuarios.count();
      const totalPaquetes = await PTL_Paquetes.count();
      const totalAplicaciones = await PTL_Aplicaciones.count();
      const totalSuscriptores = await PTL_Suscriptores.count();

      return {
        totalUsuarios,
        totalPaquetes,
        totalAplicaciones,
        totalSuscriptores
      };
    } catch (error) {
      throw new Error(`Error al obtener KPIs totales: ${error.message}`);
    }
  }

  async getPaquetesPorSuscriptor() {
    const data = await dashboardRepository.getPaquetesPorSuscriptor();
    // Transformamos para Chart.js
    return {
      labels: data.map(d => d.label),
      values: data.map(d => Number(d.total))
    };
  }

  async getResumenTickets() {
    const data = await dashboardRepository.getResumenTickets();
    // Transformamos para Chart.js
    return {
      labels: data.map(d => d.aplicacion),
      resueltos: data.map(d => Number(d.resueltos)),
      enProgreso: data.map(d => Number(d.enProgreso)),
      abiertos: data.map(d => Number(d.abiertos))
    };
  }

  async getFacturacionMRR() {
    const data = await dashboardRepository.getFacturacionMRR();
    // Transformamos para Chart.js
    return {
      labels: data.map(d => d.mes.substring(0, 3)),
      anuales: data.map(d => Number(d.anuales)),
      intermedios: data.map(d => Number(d.intermedios)),
      mensuales: data.map(d => Number(d.mensuales))
    };
  }

}

module.exports = new DashboardService();