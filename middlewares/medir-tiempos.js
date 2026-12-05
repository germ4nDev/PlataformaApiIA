/*
    Middleware: medirTiempos (CC-351, regla 31: toda ruta que pinta una pantalla responde en menos de 1 s)
    Mide cada respuesta del API y la anota en el medidor común (utils/tiempos-rutas) por «MÉTODO /api/ruta/:param» (la ruta declarada,
    no la URL: así /usuarios/1 y /usuarios/2 cuentan juntas). Lo que no llegó a una ruta (404) no se anota. Solo memoria del proceso:
    nada va a la base. El tablero de la consola lo muestra en «Rapidez de las rutas».
*/
const { crearMedidor } = require('../utils/tiempos-rutas');

const medidor = crearMedidor();

const medirTiempos = (req, res, next) => {
  const inicio = process.hrtime.bigint();
  res.on('finish', () => {
    if (!req.route) return;
    const ms = Number(process.hrtime.bigint() - inicio) / 1e6;
    const ruta = `${req.method} ${req.baseUrl || ''}${req.route.path === '/' ? '' : req.route.path}`;
    medidor.registrar(ruta, ms);
  });
  next();
};

module.exports = { medirTiempos, medidor };
