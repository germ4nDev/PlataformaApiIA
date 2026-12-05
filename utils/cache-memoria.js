/*
    Núcleo puro: caché en memoria con vencimiento (regla 31, «datos estables y consultas rápidas»; CC-351, 2026-12-04).
    Para lecturas caras cuyo dato cambia poco o solo cuando lo cambia un proceso conocido (una carga, un cron): ese proceso
    llama vaciar() al terminar. Reglas:
      - obtener(clave, cargar): devuelve lo guardado si no venció; si no, llama cargar() una sola vez aunque lleguen varias
        peticiones a la vez (las demás esperan la misma promesa).
      - Un error no se guarda: la siguiente petición vuelve a intentar.
      - Con max, al llenarse sale la entrada más vieja.
    Sin dependencias: la prueba es _pruebas/cache-memoria.test.js.
*/

/**
 * @param {{ ttlMs?: number, max?: number, ahora?: () => number }} [opciones]
 */
function crearCacheMemoria({ ttlMs = 5 * 60 * 1000, max = 500, ahora = () => Date.now() } = {}) {
  const guardado = new Map(); // clave → { valor, vence }
  const enCurso = new Map(); // clave → Promise
  let generacion = 0;

  const vigente = (clave) => {
    const e = guardado.get(clave);
    if (!e) return undefined;
    if (e.vence <= ahora()) {
      guardado.delete(clave);
      return undefined;
    }
    return e;
  };

  async function obtener(clave, cargar) {
    const e = vigente(clave);
    if (e) return e.valor;
    if (enCurso.has(clave)) return enCurso.get(clave);
    const gen = generacion;
    const promesa = (async () => {
      try {
        const valor = await cargar();
        // Si alguien vació mientras se cargaba, el valor puede ser viejo: se entrega pero no se guarda
        if (gen === generacion) {
          if (guardado.size >= max && !guardado.has(clave)) guardado.delete(guardado.keys().next().value);
          guardado.set(clave, { valor, vence: ahora() + ttlMs });
        }
        return valor;
      } finally {
        enCurso.delete(clave);
      }
    })();
    enCurso.set(clave, promesa);
    return promesa;
  }

  function vaciar() {
    generacion += 1;
    guardado.clear();
    enCurso.clear();
  }

  return { obtener, vaciar, tamano: () => guardado.size, tiene: (clave) => Boolean(vigente(clave)) };
}

module.exports = { crearCacheMemoria };
