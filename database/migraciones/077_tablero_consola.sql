/*
  PLATAFORMA · Migración 077 · Tablero de administración de la consola (CC-351, 2026-12-04; usuario: «construir el tablero de
  administración de la plataforma con los módulos que ves en la captura, es muy importante construirlo»). Pantalla /starter/home.
  Qué hace (idempotente; no borra nada):
    1. dbo.PTL_Pestanas: TAB_PLAT_PRINCIPAL («Principal») y TAB_PLAT_SISTEMA («Sistema») de la consola (aplicación Plataforma), en la
       suite Administración (la de /starter/home, buscada por su rutaInicio).
    2. dbo.PTL_WidgetsMaestro: 18 widgets PLT_ADM_* (11 en «Principal», 7 en «Sistema»), canal 'web', inicial = 1, con el tipo y las
       imágenes de los widgets viejos de la consola. Datos: GET /api/tablero-consola/principal y /sistema.
    3. dbo.PTL_WidgetsRoles: ROLE_ADMINISTRADOR de la consola (el mismo que veía los widgets viejos).
    4. Los 10 widgets viejos WDG_PLAT_* (pestaña «PLATAFORMA», que no existe; leían /api/dashboard) quedan inactivos: los reemplazan
       los PLT_ADM_*. Se activan de nuevo en Utilidades › Widgets.
  Los widgets permitidos llegan en la sesión: se ven al volver a iniciar sesión. Con sqlcmd usar -f 65001.
  Reversa: DELETE FROM dbo.PTL_WidgetsRoles   WHERE codigoUsuarioCreacion = N'MIGRACION_077';
           DELETE FROM dbo.PTL_WidgetsMaestro WHERE codigoUsuarioCreacion = N'MIGRACION_077';
           UPDATE dbo.PTL_Pestanas SET estado = 0 WHERE codigoUsuarioCreacion = N'MIGRACION_077';
           UPDATE dbo.PTL_WidgetsMaestro SET estadoWidget = 1 WHERE codigoUsuarioModificacion = N'MIGRACION_077' AND codigoWidget LIKE N'WDG[_]PLAT[_]%';
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @base sysname = DB_NAME();
IF @base <> N'plataformaBD'
BEGIN
  RAISERROR('Este script debe ejecutarse sobre plataformaBD y estás en %s. Cambia la base activa (USE plataformaBD).', 16, 1, @base);
  RETURN;
END

DECLARE @ahora NVARCHAR(100) = FORMAT(SYSUTCDATETIME(), 'yyyy-MM-dd\THH:mm:ss.fff\Z');
DECLARE @suite NVARCHAR(200), @consola NVARCHAR(200);
SELECT TOP 1 @suite = codigoSuite, @consola = codigoAplicacion FROM dbo.PTL_SuitesAP WHERE rutaInicio = N'/starter/home' ORDER BY estadoSuite DESC;
IF @suite IS NULL
BEGIN
  RAISERROR('No se encontró la suite de la consola (rutaInicio = /starter/home).', 16, 1);
  RETURN;
END
IF NOT EXISTS (SELECT 1 FROM dbo.PTL_WidgetsMaestro
               WHERE codigoWidget IN (N'WDG_PLAT_KPI_USUARIOS', N'WDG_PLAT_FACTURACION_AREA', N'WDG_PLAT_TICKETS', N'WDG_PLAT_USUARIOS') HAVING COUNT(*) = 4)
BEGIN
  RAISERROR('Faltan los widgets de referencia de la consola (WDG_PLAT_KPI_USUARIOS, _FACTURACION_AREA, _TICKETS y _USUARIOS).', 16, 1);
  RETURN;
END

BEGIN TRANSACTION;

-- 1. Pestañas
DECLARE @p TABLE (codigo NVARCHAR(200) COLLATE DATABASE_DEFAULT NOT NULL PRIMARY KEY, nombre NVARCHAR(150) COLLATE DATABASE_DEFAULT NOT NULL,
                  orden INT NOT NULL, descripcion NVARCHAR(4000) COLLATE DATABASE_DEFAULT NOT NULL, icono NVARCHAR(50) COLLATE DATABASE_DEFAULT NOT NULL,
                  color NVARCHAR(20) COLLATE DATABASE_DEFAULT NOT NULL);
INSERT INTO @p VALUES
  (N'TAB_PLAT_PRINCIPAL', N'Principal', 1, N'Consola de la Plataforma: suscriptores, usuarios, sesiones, licencias, tickets y los módulos de administración', N'principal', N'#2F63A8'),
  (N'TAB_PLAT_SISTEMA', N'Sistema', 2, N'Consola de la Plataforma: base de datos, rapidez de las rutas, memoria del API, registros y volumen de datos', N'sistema', N'#F08A24');

INSERT INTO dbo.PTL_Pestanas (codigoPestana, codigoTipoPestana, codigoAplicacion, codigoSuite, nombrePestana, orden, descripcion, estado,
                              codigoUsuarioCreacion, fechaCreacion, codigoUsuarioModificacion, fechaModificacion, icono, color)
SELECT p.codigo, r.codigoTipoPestana, @consola, @suite, p.nombre, p.orden, p.descripcion, 1,
       N'MIGRACION_077', @ahora, N'MIGRACION_077', @ahora, p.icono, p.color
FROM @p p
CROSS JOIN (SELECT TOP 1 codigoTipoPestana FROM dbo.PTL_Pestanas WHERE codigoPestana = N'TLC_ADMIN_PRINCIPAL') r
WHERE NOT EXISTS (SELECT 1 FROM dbo.PTL_Pestanas x WHERE x.codigoPestana = p.codigo);
DECLARE @pestanas INT = @@ROWCOUNT;

-- 2. Widgets (rejilla de 12 columnas; fila = 120 px)
DECLARE @w TABLE (codigo NVARCHAR(200) COLLATE DATABASE_DEFAULT NOT NULL PRIMARY KEY, pestana NVARCHAR(200) COLLATE DATABASE_DEFAULT NOT NULL,
                  referencia NVARCHAR(200) COLLATE DATABASE_DEFAULT NOT NULL, nombre NVARCHAR(150) COLLATE DATABASE_DEFAULT NOT NULL,
                  descripcion NVARCHAR(4000) COLLATE DATABASE_DEFAULT NOT NULL, cols INT NOT NULL, filas INT NOT NULL, x INT NOT NULL, y INT NOT NULL);
INSERT INTO @w VALUES
  -- «Principal»
  (N'PLT_ADM_KPI_SUSCRIPTORES', N'TAB_PLAT_PRINCIPAL', N'WDG_PLAT_KPI_USUARIOS', N'Suscriptores activos',
   N'Suscriptores activos de la Plataforma frente al total.', 2, 2, 0, 0),
  (N'PLT_ADM_KPI_USUARIOS', N'TAB_PLAT_PRINCIPAL', N'WDG_PLAT_KPI_USUARIOS', N'Usuarios activos',
   N'Usuarios activos y cuántos están en línea ahora.', 2, 2, 2, 0),
  (N'PLT_ADM_KPI_SESIONES', N'TAB_PLAT_PRINCIPAL', N'WDG_PLAT_KPI_USUARIOS', N'Sesiones activas',
   N'Sesiones abiertas en este momento e inicios de sesión de hoy.', 2, 2, 4, 0),
  (N'PLT_ADM_KPI_LICENCIAS', N'TAB_PLAT_PRINCIPAL', N'WDG_PLAT_KPI_USUARIOS', N'Licencias activas',
   N'Licencias activas y suscriptores con pago vencido o en los próximos 30 días.', 2, 2, 6, 0),
  (N'PLT_ADM_KPI_TICKETS', N'TAB_PLAT_PRINCIPAL', N'WDG_PLAT_KPI_USUARIOS', N'Tickets abiertos',
   N'Tickets de soporte sin cerrar frente al total.', 2, 2, 8, 0),
  (N'PLT_ADM_KPI_APLICACIONES', N'TAB_PLAT_PRINCIPAL', N'WDG_PLAT_KPI_USUARIOS', N'Aplicaciones activas',
   N'Aplicaciones activas del ecosistema y sus módulos activos.', 2, 2, 10, 0),
  (N'PLT_ADM_MODULOS', N'TAB_PLAT_PRINCIPAL', N'WDG_PLAT_USUARIOS', N'Módulos de la consola',
   N'Cada módulo del menú de la consola con su cifra clave y el acceso a sus pantallas.', 12, 4, 0, 2),
  (N'PLT_ADM_CHRT_SESIONES', N'TAB_PLAT_PRINCIPAL', N'WDG_PLAT_FACTURACION_AREA', N'Sesiones por día',
   N'Inicios de sesión por día en los últimos 30 días, por canal (computador, tableta, teléfono).', 7, 3, 0, 6),
  (N'PLT_ADM_CHRT_TICKETS', N'TAB_PLAT_PRINCIPAL', N'WDG_PLAT_FACTURACION_AREA', N'Tickets por estado',
   N'Tickets de soporte por estado.', 5, 3, 7, 6),
  (N'PLT_ADM_CHRT_PAGOS', N'TAB_PLAT_PRINCIPAL', N'WDG_PLAT_FACTURACION_AREA', N'Pagos por mes',
   N'Pagos recibidos por mes en los últimos 12 meses (historial de facturación).', 6, 3, 0, 9),
  (N'PLT_ADM_TAB_SUSCRIPTORES', N'TAB_PLAT_PRINCIPAL', N'WDG_PLAT_TICKETS', N'Suscriptores',
   N'Cada suscriptor con sus usuarios, licencias activas y su próximo pago (lo más cercano primero).', 6, 3, 6, 9),
  -- «Sistema»
  (N'PLT_ADM_KPI_BD', N'TAB_PLAT_SISTEMA', N'WDG_PLAT_KPI_USUARIOS', N'Base de datos',
   N'¿Responde la base de datos? Milisegundos del latido (verde < 200 ms, ámbar < 1 s, rojo sin respuesta o ≥ 1 s).', 3, 2, 0, 0),
  (N'PLT_ADM_KPI_RAPIDEZ', N'TAB_PLAT_SISTEMA', N'WDG_PLAT_KPI_USUARIOS', N'Rutas lentas',
   N'Rutas del API con p95 de 1 s o más desde que arrancó (regla de datos estables y consultas rápidas).', 3, 2, 3, 0),
  (N'PLT_ADM_KPI_MEMORIA', N'TAB_PLAT_SISTEMA', N'WDG_PLAT_KPI_USUARIOS', N'Memoria del API',
   N'Memoria que usa el proceso del API y cuánto lleva activo.', 3, 2, 6, 0),
  (N'PLT_ADM_KPI_LOGS', N'TAB_PLAT_SISTEMA', N'WDG_PLAT_KPI_USUARIOS', N'Registros en 7 días',
   N'Registros de actividad de las aplicaciones en los últimos 7 días.', 3, 2, 9, 0),
  (N'PLT_ADM_TAB_TIEMPOS', N'TAB_PLAT_SISTEMA', N'WDG_PLAT_TICKETS', N'Rapidez de las rutas',
   N'Cada ruta del API con sus llamadas, p50, p95 y máximo en milisegundos, lo más lento primero.', 12, 4, 0, 2),
  (N'PLT_ADM_CHRT_LOGS', N'TAB_PLAT_SISTEMA', N'WDG_PLAT_FACTURACION_AREA', N'Registros por día',
   N'Registros de actividad por día en los últimos 7 días.', 6, 3, 0, 6),
  (N'PLT_ADM_TAB_VOLUMEN', N'TAB_PLAT_SISTEMA', N'WDG_PLAT_TICKETS', N'Volumen de datos',
   N'Filas de las tablas de la Plataforma.', 6, 3, 6, 6);

INSERT INTO dbo.PTL_WidgetsMaestro
  (codigoWidget, codigoTipo, codigoPestana, codigoAplicacion, codigoSuite, nombreWidget, descripcionWidget,
   imagenWidget_light, imagenWidget_dark, defaultCols, defaultRows, pos_x, pos_y, layoutVersion, inicial,
   anclajeTipo, offsetY, estadoWidget, movil, canal, codigoUsuarioCreacion, fechaCreacion)
SELECT w.codigo, r.codigoTipo, w.pestana, @consola, @suite, w.nombre, w.descripcion,
       r.imagenWidget_light, r.imagenWidget_dark, w.cols, w.filas, w.x, w.y, 1, 1, N'RELATIVO', 0, 1, 0, N'web', N'MIGRACION_077', @ahora
FROM @w w
JOIN dbo.PTL_WidgetsMaestro r ON r.codigoWidget = w.referencia
WHERE NOT EXISTS (SELECT 1 FROM dbo.PTL_WidgetsMaestro x WHERE x.codigoWidget = w.codigo);
DECLARE @widgets INT = @@ROWCOUNT;

-- Tamaño, posición y textos: al volver a correrla se ajustan los suyos
UPDATE m SET m.defaultCols = w.cols, m.defaultRows = w.filas, m.pos_x = w.x, m.pos_y = w.y, m.nombreWidget = w.nombre,
             m.descripcionWidget = w.descripcion, m.codigoPestana = w.pestana
FROM dbo.PTL_WidgetsMaestro m JOIN @w w ON w.codigo = m.codigoWidget
WHERE m.codigoUsuarioCreacion = N'MIGRACION_077'
  AND (m.defaultCols <> w.cols OR m.defaultRows <> w.filas OR m.pos_x <> w.x OR m.pos_y <> w.y OR m.codigoPestana <> w.pestana
       OR m.nombreWidget <> w.nombre COLLATE Latin1_General_BIN OR m.descripcionWidget <> w.descripcion COLLATE Latin1_General_BIN);
UPDATE x SET x.nombrePestana = p.nombre, x.descripcion = p.descripcion
FROM dbo.PTL_Pestanas x JOIN @p p ON p.codigo = x.codigoPestana
WHERE x.codigoUsuarioCreacion = N'MIGRACION_077' AND (x.descripcion <> p.descripcion COLLATE Latin1_General_BIN OR x.nombrePestana <> p.nombre COLLATE Latin1_General_BIN);

-- 3. Roles: el administrador de la consola
INSERT INTO dbo.PTL_WidgetsRoles (codigoWidgetRole, codigoWidget, codigoRole, estadoRelacion, codigoUsuarioCreacion, fechaCreacion)
SELECT CONVERT(NVARCHAR(200), NEWID()), w.codigo, r.codigoRole, 1, N'MIGRACION_077', @ahora
FROM @w w
JOIN dbo.PTL_RolesAP r ON r.codigoAplicacion = @consola AND r.estadoRole = 1 AND r.nombreRole = N'ROLE_ADMINISTRADOR'
WHERE NOT EXISTS (SELECT 1 FROM dbo.PTL_WidgetsRoles x WHERE x.codigoWidget = w.codigo AND x.codigoRole = r.codigoRole);
DECLARE @roles INT = @@ROWCOUNT;

-- 4. Widgets viejos de la consola, inactivos
UPDATE dbo.PTL_WidgetsMaestro SET estadoWidget = 0, codigoUsuarioModificacion = N'MIGRACION_077', fechaModificacion = @ahora
WHERE codigoWidget LIKE N'WDG[_]PLAT[_]%' AND estadoWidget = 1;
DECLARE @viejos INT = @@ROWCOUNT;

COMMIT TRANSACTION;

PRINT CONCAT('Pestañas creadas: ', @pestanas, ' · widgets: ', @widgets, ' · permisos por rol: ', @roles, ' · widgets viejos inactivos: ', @viejos);
