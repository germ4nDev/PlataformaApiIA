/*
    Author: German Valencia
    Gestión de salas por puerto y módulo. Al reconectar, el cliente debe volver a unirse
    (el SocketService de Angular lo hace automáticamente).
*/
const { SALA_OPERACION, salaPuerto, esSalaValida, salaIdioma } = require('../helpers/salas.helper');
const { puedeRecibirOperacion } = require('../middlewares/socket-auth');

function registrarSalas(io) {
  io.on('connection', (socket) => {
    const autorizado = puedeRecibirOperacion(socket);
    if (autorizado) socket.join(SALA_OPERACION);

    // Compatibilidad con el dashboard GNL actual
    socket.on('join-gnl', ({ puerto } = {}) => {
      if (autorizado && puerto) socket.join(salaPuerto(puerto, 'gnl'));
    });
    socket.on('leave-gnl', ({ puerto } = {}) => {
      if (puerto) socket.leave(salaPuerto(puerto, 'gnl'));
    });

    // CC-333: idioma del cliente (handshake auth.idioma y luego 'idioma' al cambiarlo); emitir() le manda los avisos traducidos
    let salaDeIdioma = salaIdioma(socket.handshake?.auth?.idioma);
    socket.join(salaDeIdioma);
    socket.on('idioma', (valor) => {
      const nueva = salaIdioma(valor);
      if (nueva === salaDeIdioma) return;
      socket.leave(salaDeIdioma);
      salaDeIdioma = nueva;
      socket.join(nueva);
    });

    // API genérica: socket.emit('unirse-sala', 'puerto:BUENAVENTURA:gate')
    socket.on('unirse-sala', (sala) => {
      if (autorizado && esSalaValida(sala)) socket.join(sala);
    });
    socket.on('salir-sala', (sala) => {
      if (esSalaValida(sala)) socket.leave(sala);
    });
  });
}

module.exports = { registrarSalas };
