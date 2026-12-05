/*
    Author: German Valencia
    Actualización: Integración TCL, Motor Multi-Agente, Cron y Socket Helper (2026)
*/
require("dotenv").config();
const path = require("path");
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const fileUpload = require('express-fileupload');
const cors = require("cors");
const Dominios = require('./services/dominios/dominios.service');
const { validarDominio } = require('./middlewares/validar-dominio');
const cron = require('node-cron');

// === Base de Datos y Modelos ===
const { db, sequelize } = require("./database/connection");
const { UsuarioModel } = require('./models/usuario');
const PTL_Usuarios = UsuarioModel(sequelize);

// === Helpers y Servicios ===
const { setIO } = require('./helpers/socket.helper');
const { socketAuth, esModoEstricto } = require('./middlewares/socket-auth');
const { registrarSalas } = require('./sockets/salas.socket');
// Aplicaciones (regla 26 y 27, OT-032 fase 3a): se montan desde su manifiesto; el núcleo no las nombra
const Apps = require('./helpers/cargador-apps');
const SuscripcionCronService = require('./services/cron.service');

// ================================================
// === CONFIGURACIÓN BASE DEL SERVIDOR ===
// ================================================
const app = express();
const server = http.createServer(app);

// Orígenes permitidos (HTTP y Socket.IO). Extra: CORS_ORIGINS=https://a.com,https://b.com
// Se declara antes de Socket.IO: con `const` usarla antes de su línea rompe el arranque (corregido 2026-10-29).
const normalizarOrigen = (url) => (url || '').trim().replace(/\/+$/, '');
const whitelist = [...new Set([
  'https://porttos.co',           // Web producción
  'https://www.porttos.co',       // Web producción (con www)
  'https://plataforma.dymsites.co', // Consola de la plataforma (OT-012); los demás dominios salen de PTL_DominiosAP
  'capacitor://localhost',        // App móvil (iOS Capacitor)
  'https://localhost',            // App móvil (Android Capacitor, androidScheme: 'https')
  'http://localhost',             // App móvil (Android Capacitor con androidScheme: 'http')
  'http://localhost:4200',        // Desarrollo local Angular
  'http://localhost:4202',        // Desarrollo local: compilación aislada de Sistemas (OT-034, npm run start:sistemas)
  'http://localhost:4203',        // Desarrollo local: compilación aislada de Porttos (OT-034, npm run start:porttos)
  'http://localhost:3000',
  process.env.ANGULAR_URL_LOCAL,
  process.env.ANGULAR_URL_LOCL, // nombre usado hoy en .env
  process.env.ANGULAR_URL_PRUE,
  process.env.ANGULAR_URL_PROD,
  ...(process.env.CORS_ORIGINS || '').split(','),
].map(normalizarOrigen).filter(Boolean))];

const io = new Server(server, {
  cors: {
    origin: whitelist,
    methods: ["GET", "POST", "PUT", "DELETE"],
  },
  transports: ['polling', 'websocket']
});

// Autenticación JWT en el handshake + salas por puerto/módulo
io.use(socketAuth);
registrarSalas(io);
console.log(`🔐 [SOCKET] Autenticación en modo ${esModoEstricto() ? 'ESTRICTO' : 'TRANSICIÓN (SOCKET_AUTH_STRICT != true)'}.`);

// 🟢 Instanciamos el Socket globalmente en el helper
setIO(io);

// Compatibilidad: varios servicios hacen `const { io } = require('../../index')`.
// Debe exportarse ANTES de requerir las rutas, que cargan esos servicios.
// (Lo correcto a futuro es usar getIO() de helpers/socket.helper en todos.)
module.exports.io = io;

// ================================================
// === CORS Y SEGURIDAD ===
// ================================================
// La lista blanca (`whitelist`) está arriba, junto a Socket.IO, que la usa al crearse.
const corsOptions = {
  origin: function (origin, callback) {
    // Permitimos peticiones sin origen (como las de herramientas REST o de servidor a servidor)
    // y las que coincidan exactamente con la lista blanca.
    // y los dominios activos de PTL_DominiosAP (OT-012: agregar un dominio = una fila, sin tocar el .env).
    if (!origin || whitelist.includes(normalizarOrigen(origin)) || Dominios.origenPermitido(origin)) {
      callback(null, true);
    } else {
      // Rechazo limpio: sin encabezados CORS el navegador bloquea; antes un Error respondía 500
      console.warn(`⚠️ [CORS] Origen sin permiso: ${origin}. Agréguelo a CORS_ORIGINS en .env si corresponde.`);
      callback(null, false);
    }
  }
};

// CC-351 (regla 31): tiempo de cada respuesta por ruta, en memoria; lo muestra el tablero de la consola («Rapidez de las rutas»)
app.use(require('./middlewares/medir-tiempos').medirTiempos);
app.use(cors(corsOptions));
// Traducciones de Porttos, fase 4: idioma de la petición (x-idioma / Accept-Language) para los textos que arma el API
app.use(require('./helpers/idioma.helper').middleware);
app.use(require('./helpers/idioma.helper').traducirRespuesta);

// ================================================
// === MIDDLEWARES ===
// ================================================
// OT-027: sembrar un idioma manda el JSON completo (más de los 100 KB por defecto); solo en /api/traducciones
app.use('/api/traducciones', express.json({ limit: '5mb' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(fileUpload({ useTempFiles: false }));
// Multidominio (OT-012): desde el dominio de una aplicación, solo entra quien tiene rol en ella
app.use(validarDominio);

// ================================================
// === RUTAS DE LA API ===
// ================================================
// PLATAFORMA
app.use('/', require('./routes/bienvenida.routes')); // usuario 2026-11-29: bienvenida (GET /) con el estilo del portal: el API está arriba
app.use('/api/salud', require('./routes/salud.routes')); // CC-279: latido de la web (sin sesión): API viva y base de datos
app.use('/api/dashboard', require("./routes/dashboard.routes"));
app.use('/api/tablero-consola', require('./routes/tablero-consola/tablero-consola.routes')); // CC-351: tablero de administración de la consola
app.use("/api/actividades", require("./routes/actividades.routes"));
app.use("/api/actividades-roles", require("./routes/actividades-roles.routes"));
app.use("/api/tipos-actividad", require("./routes/tipos-actividad.routes"));
app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/upload", require("./routes/uploads.routes"));
app.use("/api/sliders", require("./routes/sliders-inicio.routes"));
app.use("/api/colores", require("./routes/colores-settings.routes"));
app.use("/api/tipos-item", require("./routes/tipos-item.routes"));
app.use("/api/items", require("./routes/items.routes"));
app.use("/api/db-setup", require("./routes/db-setup.routes"));
app.use("/api/bibliotecas", require("./routes/bibliotecas.routes"));
app.use("/api/galerias", require("./routes/galerias.routes"));
app.use("/api/tipos-galeria", require("./routes/tipos-galeria.routes"));
app.use("/api/formatos-galeria", require("./routes/formatos-galeria.routes"));
app.use('/api/tipos-scripts', require('./routes/tipos-scripts.routes'));
app.use('/api/scripts', require('./routes/scripts.routes'));
app.use("/api/roles", require("./routes/roles.routes"));
app.use("/api/usuarios", require("./routes/usuarios.routes"));
app.use("/api/usuarios-roles", require("./routes/usuarios-roles.routes"));
app.use("/api/ia", require("./routes/ia.routes"));
// Capa de análisis con IA de Porttos (fase 1: fotos de KPI, señales y foto operativa; IA_ENABLED en el .env)
app.use('/api/dominios', require('./routes/dominios/dominios.routes')); // Dominio → aplicación (OT-012, migración 026)
app.use('/api/layout-telefono', require('./routes/layout-telefono/layout-telefono.routes')); // Layout de la web embebida en el teléfono (OT-017, migración 031)
app.use("/api/historial-facturacion", require("./routes/historial-facturacion.routes"));
app.use('/api/tipos-pago', require('./routes/tipos-pago.routes'));
app.use('/api/tipos-paquete', require('./routes/tipos-paquete.routes'));
app.use('/api/tipos-roles', require('./routes/tipos-roles.routes'));
app.use('/api/tipos-items', require('./routes/tipos-item.routes'));
app.use('/api/email', require('./routes/email.routes'));
app.use('/api/widgets', require('./routes/widgets.routes'));
app.use('/api/widgets-roles', require('./routes/widget-roles.routes'));
app.use('/api/layout', require('./routes/layout.routes'));
app.use('/api/usuarios-widgets', require('./routes/usuarios-widgets.routes'));
app.use('/api/sesiones', require('./routes/sesiones.routes'));
app.use('/api/lista-precios', require('./routes/lista-precios.routes'));
app.use('/api/aprovisionamientos', require('./routes/aprovisionamientos.routes')); // OT-030
app.use('/api/paises', require('./routes/paises.routes')); // Utilidades › Países
app.use('/api/parametros', require('./routes/parametros-sistema.routes'));
app.use('/api/pestanas', require('./routes/pestanas.routes'));
app.use('/api/tipos-widget', require('./routes/tipos-widget.routes'));
app.use('/api/tipos-pestana', require('./routes/tipos-pestana.routes'));

// APLICACIONES
app.use("/api/aplicaciones", require("./routes/aplicaciones.routes"));
app.use("/api/versiones", require("./routes/versiones-ap.routes"));
app.use("/api/paquetes", require("./routes/paquetes.routes"));
app.use("/api/items-paquete", require("./routes/items-paquete.routes"));
app.use("/api/modulos-paquete", require("./routes/modulos-paquete.routes"));
app.use("/api/modulos", require("./routes/modulos-ap.routes"));
app.use("/api/suites", require("./routes/suites-ap.routes"));

// CONEXIONES BD
app.use("/api/conexiones-bd", require("./routes/conexiones-bd.routes"));
app.use("/api/servidores", require("./routes/servidores.routes"));

// SUSCRIPTORES
app.use("/api/suscriptores", require("./routes/suscriptores.routes"));
app.use("/api/empresas-sc", require("./routes/empresas-sc.routes"));
app.use("/api/usuarios-sc", require("./routes/usuarios-sc.routes"));
app.use("/api/usuarios-empresas-sc", require("./routes/usuarios-empresas-sc.routes"));
app.use("/api/paquetes-sc", require("./routes/paquetes-sc.routes"));

// TICKETS
app.use("/api/tipos-estados", require("./routes/tipos-estados.routes"));
app.use("/api/estados", require("./routes/estados.routes"));
app.use("/api/tickets-ap", require("./routes/tickets-ap.routes"));
app.use("/api/requerimientos-tk", require("./routes/requerimientos-tk.routes"));
app.use("/api/seguimientos-tk", require("./routes/seguimientos-rq.routes"));
app.use("/api/clases-ticket", require("./routes/clases-ticket.routes"));

// SITIOS
app.use("/api/sitios-ap", require("./routes/sitios-ap.routes"));
app.use("/api/contenidos-el", require("./routes/contenidos-el.routes"));
app.use("/api/enlaces-st", require("./routes/enlaces-st.routes"));

// IDIOMAS
app.use("/api/idiomas", require("./routes/idiomas.routes"));
app.use("/api/textos-id", require("./routes/textos-id.routes"));
// OT-027: llaves de traducción (Utilidades › Traducciones)
app.use("/api/traducciones", require("./routes/traducciones.routes"));

// LOGS
app.use("/api/tios-logs", require("./routes/tipos-logs.routes"));
// OT-021: la web llama /api/tipos-logs; /api/tios-logs (errata) queda por compatibilidad
app.use("/api/tipos-logs", require("./routes/tipos-logs.routes"));
app.use("/api/logs-actividades", require("./routes/logs-actividades.routes"));
app.use("/api/logs-actualizaciones", require("./routes/logs-actualizaciones.routes"));
app.use("/api/logs-transacciones", require("./routes/logs-transacciones.routes"));

// TCLP
// Rutas de cada aplicación (Porttos: apps/porttos/index.js), en el mismo punto y orden que antes
Apps.montarRutas(app);

// Manejador central de errores: siempre después de la última ruta (JSON mal formado, next(error), etc.)
app.use(require('./middlewares/manejador-errores'));

// Lo que cada aplicación corre al cargar (Porttos: simulador GNL)
Apps.alCargar({ io });

// =======================================================
// === EVENTOS SOCKET.IO ===
// =======================================================
io.on("connection", async (socket) => {
  console.log("Cliente conectado:", socket.id);

  // La identidad sale del JWT verificado; el codigoUsuario enviado por el cliente solo se acepta en modo transición
  const codigoUsuario = socket.data.usuario?.codigoUsuario
    || (esModoEstricto() ? null : (socket.handshake.auth?.codigoUsuario || socket.handshake.query?.codigoUsuario));

  if (codigoUsuario) {
    socket.codigoUsuario = codigoUsuario;
    socket.join(codigoUsuario);
    console.log(`🏠 Socket ${socket.id} unido a la sala [Room: ${codigoUsuario}]`);

    try {
      await PTL_Usuarios.update(
        {
          isOnline: true,
          ultimaConexion: new Date().toISOString()
        },
        { where: { codigoUsuario } }
      );
      io.emit("usuarios-actualizados");
      console.log(`🟢 Usuario ${codigoUsuario} marcado como Online.`);
    } catch (error) {
      console.error("Error al actualizar usuario a Online:", error);
    }
  } else {
    console.warn(`⚠️ El socket ${socket.id} se conectó de forma anónima.`);
  }

  socket.on("disconnect", async () => {
    console.log("Cliente desconectado:", socket.id);
    const usuarioDesconectado = socket.codigoUsuario;

    if (usuarioDesconectado) {
      try {
        await PTL_Usuarios.update(
          {
            isOnline: false,
            ultimaConexion: new Date().toISOString()
          },
          { where: { codigoUsuario: usuarioDesconectado } }
        );
        io.emit("usuarios-actualizados");
        console.log(`🔴 Usuario ${usuarioDesconectado} marcado como Offline.`);
      } catch (error) {
        console.error("Error al actualizar usuario a Offline:", error);
      }
    }
  });
});

// =======================================================
// === INICIALIZACIÓN DEL ECOSISTEMA (DB & SERVER) ===
// =======================================================
console.log('Servidor inicializando procesos...');

sequelize
  .authenticate()
  .then(async () => {
    // El esquema se gestiona con migraciones (database/migraciones). sync() solo si se pide explícitamente:
    // con tablas renombradas + sinónimos, sync() intentaría recrear nombres viejos y tumbaría el arranque.
    if (process.env.DB_SYNC === 'true') {
      await sequelize.sync();
    }

    // 🟢 Limpieza de estados de socket (Movido aquí para asegurar conexión a DB)
    try {
      await PTL_Usuarios.update({ isOnline: false }, { where: { isOnline: true } });
      console.log('🧹 Estados de conexión de usuarios reiniciados a offline.');
    } catch (e) {
      console.error('Error al limpiar estados de socket:', e);
    }

    const puerto = process.env.PORT || 3000;

    server.listen(puerto, async () => {
      // Dominios de la plataforma (OT-012): carga al arrancar y cada 5 minutos (CORS y validarDominio)
      Dominios.refrescar().then((i) => console.log(`🌐 [Dominios] ${i.size} dominio(s) registrados.`));
      setInterval(() => Dominios.refrescar(), 5 * 60 * 1000).unref();
      console.log(`🚀 Ecosistema QPLUS escuchando en puerto ${puerto}`);

      // === SERVICIOS EN SEGUNDO PLANO ===
      const cronService = new SuscripcionCronService();
      cronService.iniciarTareasProgramadas();


      // OT-030: retoma las bases de suscriptor pendientes o atascadas (se crean al asignar un paquete)
      require('./services/plataforma/aprovisionamiento.service').iniciar();

      // Aplicaciones: sus cron y motores en segundo plano (Porttos: cron de la Torre de Control y motor AIS)
      Apps.alArrancar({ io });

      setTimeout(async () => {
        try {
          // await SitmarEtlService.sincronizarTodasLasNaves();
          // aisRadar.iniciarRadarGlobal(io);
          console.log('✅ [COLD START] Secuencia inicial completada.');
        } catch (syncError) {
          console.error('❌ [COLD START ERROR] Fallo inicial de Sitmar:', syncError.message);
        }
      }, 1000);
    });
  })
  .catch((err) => {
    console.error("❌ Error catastrófico en la inicialización del ecosistema QPLUS:", err.message);
    process.exit(1);
  });

// =======================================================
// === APAGADO ORDENADO ===
// =======================================================
let apagando = false;
const apagar = async (senal) => {
  if (apagando) return;
  apagando = true;
  console.log(`🛑 ${senal} recibido. Cerrando servicios...`);
  await Apps.alApagar(); // Porttos: persiste el buffer AIS pendiente
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
};
process.on('SIGINT', () => apagar('SIGINT'));
process.on('SIGTERM', () => apagar('SIGTERM'));
