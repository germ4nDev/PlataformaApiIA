/*
    Author: German Valencia
    Pattern: PLATAFORMA Controller - Bienvenida del API (usuario 2026-11-29). GET / → página HTML con el estilo del portal que dice que el
    API está arriba (base de datos, hora, versión, tiempo activo, aplicaciones). Pública, sin sesión y sin datos sensibles.
*/
const Bienvenida = require('../services/plataforma/bienvenida.service');
const { manejar } = require('../helpers/controlador.helper');

const inicio = manejar('Bienvenida.inicio', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.type('html').send(await Bienvenida.pagina());
});

module.exports = { inicio };
