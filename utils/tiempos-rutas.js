/*
    Author: German Valencia
    Pattern: PLATAFORMA Núcleo puro - Medidor de tiempos por ruta (CC-351, regla 31)
    Description: guarda las últimas `tamano` duraciones (ms) de cada ruta en un anillo y da p50, p95, máximo y número de muestras.
      Lo alimenta middlewares/medir-tiempos (al terminar cada respuesta) y lo lee el tablero de la consola («Rapidez de las rutas»).
      Tope de rutas (`maxRutas`) para que una ruta con parámetros mal declarada no llene la memoria.
*/
function percentil(ordenados, p) {
  if (!ordenados.length) return null;
  const i = Math.min(ordenados.length - 1, Math.max(0, Math.ceil((p / 100) * ordenados.length) - 1));
  return ordenados[i];
}

function crearMedidor({ tamano = 200, maxRutas = 400, ahora = () => Date.now() } = {}) {
  const rutas = new Map();

  function registrar(ruta, ms) {
    if (!ruta || !Number.isFinite(ms) || ms < 0) return;
    let r = rutas.get(ruta);
    if (!r) {
      if (rutas.size >= maxRutas) return;
      r = { muestras: [], i: 0, total: 0, ultima: null };
      rutas.set(ruta, r);
    }
    if (r.muestras.length < tamano) r.muestras.push(ms);
    else r.muestras[r.i] = ms;
    r.i = (r.i + 1) % tamano;
    r.total++;
    r.ultima = new Date(ahora()).toISOString();
  }

  function resumen() {
    return [...rutas.entries()].map(([ruta, r]) => {
      const ord = [...r.muestras].sort((a, b) => a - b);
      return {
        ruta,
        n: r.total,
        p50: Math.round(percentil(ord, 50)),
        p95: Math.round(percentil(ord, 95)),
        max: Math.round(ord[ord.length - 1]),
        ultima: r.ultima,
      };
    });
  }

  return { registrar, resumen, tamano: () => rutas.size };
}

module.exports = { crearMedidor, percentil };
