/*
  PORTTOS · Migración 070 · Tablero del sistema, fase 2 (propuesta aprobada por el usuario 2026-12-03:
  https://claude.ai/artifact/GNTxJJwydy5CcFJpyJU1mk). Pantalla de inicio de la administración de Porttos (/porttos/dahboard-panel).
  Qué hace (idempotente; no borra nada):
    1. dbo.PTL_Pestanas: TLC_ADMIN_PRINCIPAL («Principal») y TLC_ADMIN_SISTEMA («Sistema») de Porttos, en la suite Administración (la de
       Monitor Cron, buscada por su ruta). Códigos propios de Porttos: los TAB_PLAT_* son de la Plataforma. La Torre de Control no las
       muestra (filtra por su suite, Tablero Control).
    2. dbo.PTL_WidgetsMaestro: 11 widgets PTT_SIS_* de la pestaña «Sistema», canal 'web', inicial = 1 (6 KPI de 2 × 2 y 5 gráficas o
       tablas), con el tipo y las imágenes de los widgets de Noticias. Los de «Principal» los agrega la fase 3.
    3. dbo.PTL_WidgetsRoles: solo ROLE_ADMINISTRADOR de Porttos (decisión del usuario: solo el administrador lo ve).
  Requiere la 038 (PTL_*) y el API con GET /api/sistema/estado (CC-340).
  Reversa: DELETE FROM dbo.PTL_WidgetsRoles   WHERE codigoUsuarioCreacion = N'MIGRACION_070';
           DELETE FROM dbo.PTL_WidgetsMaestro WHERE codigoUsuarioCreacion = N'MIGRACION_070';
           UPDATE dbo.PTL_Pestanas SET estado = 0 WHERE codigoUsuarioCreacion = N'MIGRACION_070';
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
DECLARE @porttos NVARCHAR(200) = N'3eb98a9f-cc5d-417d-95ea-a2b8abc3b5fa';
DECLARE @suite NVARCHAR(200) = (SELECT TOP 1 codigoSuite FROM dbo.PTL_ModulosAP
                                WHERE rutaModulo = N'/porttos/cron-monitor' AND codigoAplicacion = @porttos ORDER BY estadoModulo DESC);
IF @suite IS NULL
BEGIN
  RAISERROR('No se encontró la suite Administración de Porttos (módulo /porttos/cron-monitor).', 16, 1);
  RETURN;
END
IF NOT EXISTS (SELECT 1 FROM dbo.PTL_WidgetsMaestro WHERE codigoWidget IN (N'PTT_NOT_KPI_TRM', N'PTT_NOT_FEED') HAVING COUNT(*) = 2)
BEGIN
  RAISERROR('Faltan los widgets de referencia de Noticias (PTT_NOT_KPI_TRM y PTT_NOT_FEED).', 16, 1);
  RETURN;
END

BEGIN TRANSACTION;

-- 1. Pestañas de la pantalla de inicio de la administración
DECLARE @p TABLE (codigo NVARCHAR(200) COLLATE DATABASE_DEFAULT NOT NULL PRIMARY KEY, nombre NVARCHAR(150) COLLATE DATABASE_DEFAULT NOT NULL,
                  orden INT NOT NULL, descripcion NVARCHAR(4000) COLLATE DATABASE_DEFAULT NOT NULL, icono NVARCHAR(50) COLLATE DATABASE_DEFAULT NOT NULL,
                  color NVARCHAR(20) COLLATE DATABASE_DEFAULT NOT NULL);
INSERT INTO @p VALUES
  (N'TLC_ADMIN_PRINCIPAL', N'Principal', 1, N'Administración de Porttos: uso y operación (usuarios, sesiones, tickets, alertas, IA)', N'principal', N'#2F63A8'),
  (N'TLC_ADMIN_SISTEMA', N'Sistema', 2, N'Administración de Porttos: salud técnica (base, servicios, tareas, fuentes, IA, volumen de datos)', N'sistema', N'#F08A24');

INSERT INTO dbo.PTL_Pestanas (codigoPestana, codigoTipoPestana, codigoAplicacion, codigoSuite, nombrePestana, orden, descripcion, estado,
                              codigoUsuarioCreacion, fechaCreacion, codigoUsuarioModificacion, fechaModificacion, icono, color)
SELECT p.codigo, r.codigoTipoPestana, @porttos, @suite, p.nombre, p.orden, p.descripcion, 1,
       N'MIGRACION_070', @ahora, N'MIGRACION_070', @ahora, p.icono, p.color
FROM @p p
CROSS JOIN (SELECT TOP 1 codigoTipoPestana FROM dbo.PTL_Pestanas WHERE codigoPestana = N'TLC_NOTICIAS') r
WHERE NOT EXISTS (SELECT 1 FROM dbo.PTL_Pestanas x WHERE x.codigoPestana = p.codigo);
DECLARE @pestanas INT = @@ROWCOUNT;

-- 2. Widgets de la pestaña «Sistema» (rejilla de 12 columnas; fila = 120 px)
DECLARE @w TABLE (codigo NVARCHAR(200) COLLATE DATABASE_DEFAULT NOT NULL PRIMARY KEY, referencia NVARCHAR(200) COLLATE DATABASE_DEFAULT NOT NULL,
                  nombre NVARCHAR(150) COLLATE DATABASE_DEFAULT NOT NULL, descripcion NVARCHAR(4000) COLLATE DATABASE_DEFAULT NOT NULL,
                  cols INT NOT NULL, filas INT NOT NULL, x INT NOT NULL, y INT NOT NULL);
INSERT INTO @w VALUES
  (N'PTT_SIS_KPI_ESTADO', N'PTT_NOT_KPI_TRM', N'Estado general',
   N'Semáforo único de la plataforma: base de datos, servicios (AIS, IA, procesos), tareas programadas y fuentes, con el motivo de lo que no está bien.', 2, 2, 0, 0),
  (N'PTT_SIS_KPI_TAREAS', N'PTT_NOT_KPI_TRM', N'Tareas en 24 h',
   N'Corridas de los procesos programados en las últimas 24 horas y su porcentaje de éxito (verde ≥ 98 %, ámbar 90–98 %, rojo < 90 %).', 2, 2, 2, 0),
  (N'PTT_SIS_KPI_FUENTES', N'PTT_NOT_KPI_TRM', N'Fuentes al día',
   N'Procesos y fuentes con dato nuevo dentro de su propio ciclo (verde ≤ 2 ciclos, ámbar 2–6, rojo > 6 o sin éxito).', 2, 2, 4, 0),
  (N'PTT_SIS_KPI_USUARIOS', N'PTT_NOT_KPI_TRM', N'Usuarios conectados',
   N'Sesiones activas en este momento, por dispositivo.', 2, 2, 6, 0),
  (N'PTT_SIS_KPI_ALERTAS', N'PTT_NOT_KPI_TRM', N'Alertas sin atender',
   N'Alertas del Centro de alertas nuevas o escaladas, sin cerrar.', 2, 2, 8, 0),
  (N'PTT_SIS_KPI_IA', N'PTT_NOT_KPI_TRM', N'IA hoy',
   N'Llamadas, tokens y costo (dólares y pesos con la TRM) del Cerebro de IA hoy, frente al tope diario por puerto.', 2, 2, 10, 0),
  (N'PTT_SIS_CHRT_TAREAS', N'PTT_NOT_FEED', N'Tareas por hora',
   N'Corridas de los procesos programados por hora en las últimas 24 horas, éxito y fallo.', 7, 3, 0, 2),
  (N'PTT_SIS_TAB_FUENTES', N'PTT_NOT_FEED', N'Frescura de las fuentes',
   N'Cada proceso y fuente: último dato, cuántos ciclos lleva sin dato nuevo y su semáforo.', 5, 3, 7, 2),
  (N'PTT_SIS_TAB_PROCESOS', N'PTT_NOT_FEED', N'Tareas programadas',
   N'Cada proceso programado: ciclo, corridas y fallos en 24 h, fallos en 7 días, duración media, última corrida y último error.', 12, 3, 0, 5),
  (N'PTT_SIS_CHRT_IA', N'PTT_NOT_FEED', N'IA por tarea',
   N'Ejecuciones, errores y latencia media del Cerebro de IA por tarea en los últimos 7 días.', 6, 3, 0, 8),
  (N'PTT_SIS_TAB_VOLUMEN', N'PTT_NOT_FEED', N'Volumen de datos',
   N'Filas de las tablas más grandes de Porttos.', 6, 3, 6, 8);

INSERT INTO dbo.PTL_WidgetsMaestro
  (codigoWidget, codigoTipo, codigoPestana, codigoAplicacion, codigoSuite, nombreWidget, descripcionWidget,
   imagenWidget_light, imagenWidget_dark, defaultCols, defaultRows, pos_x, pos_y, layoutVersion, inicial,
   anclajeTipo, offsetY, estadoWidget, movil, canal, codigoUsuarioCreacion, fechaCreacion)
SELECT w.codigo, r.codigoTipo, N'TLC_ADMIN_SISTEMA', @porttos, @suite, w.nombre, w.descripcion,
       r.imagenWidget_light, r.imagenWidget_dark, w.cols, w.filas, w.x, w.y, 1, 1, N'RELATIVO', 0, 1, 0, N'web', N'MIGRACION_070', @ahora
FROM @w w
JOIN dbo.PTL_WidgetsMaestro r ON r.codigoWidget = w.referencia
WHERE NOT EXISTS (SELECT 1 FROM dbo.PTL_WidgetsMaestro x WHERE x.codigoWidget = w.codigo);
DECLARE @widgets INT = @@ROWCOUNT;

-- Tamaño, posición y textos: al volver a correrla se ajustan los suyos (también repara acentos si se corrió con otra codificación;
-- con sqlcmd usar -f 65001)
UPDATE m SET m.defaultCols = w.cols, m.defaultRows = w.filas, m.pos_x = w.x, m.pos_y = w.y, m.nombreWidget = w.nombre, m.descripcionWidget = w.descripcion
FROM dbo.PTL_WidgetsMaestro m JOIN @w w ON w.codigo = m.codigoWidget
WHERE m.codigoUsuarioCreacion = N'MIGRACION_070'
  AND (m.defaultCols <> w.cols OR m.defaultRows <> w.filas OR m.pos_x <> w.x OR m.pos_y <> w.y
       OR m.nombreWidget <> w.nombre COLLATE Latin1_General_BIN OR m.descripcionWidget <> w.descripcion COLLATE Latin1_General_BIN);
UPDATE x SET x.nombrePestana = p.nombre, x.descripcion = p.descripcion
FROM dbo.PTL_Pestanas x JOIN @p p ON p.codigo = x.codigoPestana
WHERE x.codigoUsuarioCreacion = N'MIGRACION_070' AND (x.descripcion <> p.descripcion COLLATE Latin1_General_BIN OR x.nombrePestana <> p.nombre COLLATE Latin1_General_BIN);

-- 3. Roles: solo el administrador de Porttos
INSERT INTO dbo.PTL_WidgetsRoles (codigoWidgetRole, codigoWidget, codigoRole, estadoRelacion, codigoUsuarioCreacion, fechaCreacion)
SELECT CONVERT(NVARCHAR(200), NEWID()), w.codigo, r.codigoRole, 1, N'MIGRACION_070', @ahora
FROM @w w
JOIN dbo.PTL_RolesAP r ON r.codigoAplicacion = @porttos AND r.estadoRole = 1 AND r.nombreRole = N'ROLE_ADMINISTRADOR'
WHERE NOT EXISTS (SELECT 1 FROM dbo.PTL_WidgetsRoles x WHERE x.codigoWidget = w.codigo AND x.codigoRole = r.codigoRole);
DECLARE @roles INT = @@ROWCOUNT;

COMMIT TRANSACTION;

PRINT CONCAT('Pestañas creadas: ', @pestanas, ' · widgets: ', @widgets, ' · permisos por rol: ', @roles);
