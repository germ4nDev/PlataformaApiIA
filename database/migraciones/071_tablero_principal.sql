/*
  PORTTOS · Migración 071 · Tablero del sistema, fase 3: pestaña «Principal» (uso y operación) de la pantalla de inicio de la
  administración de Porttos (propuesta aprobada por el usuario 2026-12-03: https://claude.ai/artifact/GNTxJJwydy5CcFJpyJU1mk).
  Qué hace (idempotente; no borra nada):
    1. dbo.PTL_WidgetsMaestro: 11 widgets PTT_SIS_* de la pestaña TLC_ADMIN_PRINCIPAL (070), canal 'web', inicial = 1 (6 KPI de 2 × 2 y
       5 gráficas o tablas), con el tipo y las imágenes de los widgets de Noticias. Al volver a correrla ajusta tamaños y textos de los suyos.
    2. dbo.PTL_WidgetsRoles: solo ROLE_ADMINISTRADOR de Porttos.
  Requiere la 070 y el API con GET /api/sistema/principal. Con sqlcmd usar -f 65001 (si no, se dañan los acentos).
  Reversa: DELETE FROM dbo.PTL_WidgetsRoles   WHERE codigoUsuarioCreacion = N'MIGRACION_071';
           DELETE FROM dbo.PTL_WidgetsMaestro WHERE codigoUsuarioCreacion = N'MIGRACION_071';
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @base sysname = DB_NAME();
IF @base <> N'plataformaBD'
BEGIN
  RAISERROR('Este script debe ejecutarse sobre plataformaBD y estás en %s. Cambia la base activa (USE plataformaBD).', 16, 1, @base);
  RETURN;
END
IF NOT EXISTS (SELECT 1 FROM dbo.PTL_Pestanas WHERE codigoPestana = N'TLC_ADMIN_PRINCIPAL')
BEGIN
  RAISERROR('Falta la pestaña TLC_ADMIN_PRINCIPAL (070). Corra la 070 antes.', 16, 1);
  RETURN;
END

DECLARE @ahora NVARCHAR(100) = FORMAT(SYSUTCDATETIME(), 'yyyy-MM-dd\THH:mm:ss.fff\Z');
DECLARE @porttos NVARCHAR(200) = N'3eb98a9f-cc5d-417d-95ea-a2b8abc3b5fa';
DECLARE @suite NVARCHAR(200) = (SELECT codigoSuite FROM dbo.PTL_Pestanas WHERE codigoPestana = N'TLC_ADMIN_PRINCIPAL');

BEGIN TRANSACTION;

DECLARE @w TABLE (codigo NVARCHAR(200) COLLATE DATABASE_DEFAULT NOT NULL PRIMARY KEY, referencia NVARCHAR(200) COLLATE DATABASE_DEFAULT NOT NULL,
                  nombre NVARCHAR(150) COLLATE DATABASE_DEFAULT NOT NULL, descripcion NVARCHAR(4000) COLLATE DATABASE_DEFAULT NOT NULL,
                  cols INT NOT NULL, filas INT NOT NULL, x INT NOT NULL, y INT NOT NULL);
INSERT INTO @w VALUES
  (N'PTT_SIS_KPI_USUARIOS_ACTIVOS', N'PTT_NOT_KPI_TRM', N'Usuarios activos',
   N'Usuarios distintos que entraron a la plataforma en los últimos 7 días.', 2, 2, 0, 0),
  (N'PTT_SIS_KPI_SESIONES', N'PTT_NOT_KPI_TRM', N'Sesiones hoy',
   N'Sesiones iniciadas hoy (día de Colombia), por canal: computador, tableta o teléfono.', 2, 2, 2, 0),
  (N'PTT_SIS_KPI_PUERTOS', N'PTT_NOT_KPI_TRM', N'Puertos con datos al día',
   N'Puertos con fotos de sus indicadores en la última hora, frente a los que tuvieron fotos en 7 días.', 2, 2, 4, 0),
  (N'PTT_SIS_KPI_TICKETS', N'PTT_NOT_KPI_TRM', N'Tickets abiertos',
   N'Tickets de soporte de Porttos sin cerrar, los nuevos de hoy y los que aún no tienen responsable.', 2, 2, 6, 0),
  (N'PTT_SIS_KPI_DECISIONES', N'PTT_NOT_KPI_TRM', N'Decisiones de prevención',
   N'Acciones de prevención aprobadas en los últimos 30 días y en cuántas se evitó el riesgo.', 2, 2, 8, 0),
  (N'PTT_SIS_KPI_HALLAZGOS', N'PTT_NOT_KPI_TRM', N'Hallazgos del Analista IA',
   N'Hallazgos del Analista IA de las últimas 24 horas, con cuántos son críticos.', 2, 2, 10, 0),
  (N'PTT_SIS_CHRT_SESIONES', N'PTT_NOT_FEED', N'Sesiones por día',
   N'Sesiones de los últimos 30 días, una línea por canal.', 7, 3, 0, 2),
  (N'PTT_SIS_CHRT_PRECISION', N'PTT_NOT_FEED', N'Precisión de los pronósticos',
   N'Aciertos y falsas alarmas de los pronósticos juzgados, por semana (12 semanas), con su porcentaje de aciertos.', 5, 3, 7, 2),
  (N'PTT_SIS_CHRT_ALERTAS', N'PTT_NOT_FEED', N'Alertas por puerto',
   N'Alertas sin cerrar de cada puerto, por estado del Centro de alertas.', 12, 3, 0, 5),
  (N'PTT_SIS_TAB_TICKETS', N'PTT_NOT_FEED', N'Tickets recientes',
   N'Los tickets de soporte de Porttos más recientes: asunto, prioridad, estado y fecha.', 6, 3, 0, 8),
  (N'PTT_SIS_TAB_HALLAZGOS', N'PTT_NOT_FEED', N'Hallazgos recientes',
   N'Los hallazgos más recientes del Analista IA: puerto, hallazgo, severidad, confianza y hora.', 6, 3, 6, 8);

INSERT INTO dbo.PTL_WidgetsMaestro
  (codigoWidget, codigoTipo, codigoPestana, codigoAplicacion, codigoSuite, nombreWidget, descripcionWidget,
   imagenWidget_light, imagenWidget_dark, defaultCols, defaultRows, pos_x, pos_y, layoutVersion, inicial,
   anclajeTipo, offsetY, estadoWidget, movil, canal, codigoUsuarioCreacion, fechaCreacion)
SELECT w.codigo, r.codigoTipo, N'TLC_ADMIN_PRINCIPAL', @porttos, @suite, w.nombre, w.descripcion,
       r.imagenWidget_light, r.imagenWidget_dark, w.cols, w.filas, w.x, w.y, 1, 1, N'RELATIVO', 0, 1, 0, N'web', N'MIGRACION_071', @ahora
FROM @w w
JOIN dbo.PTL_WidgetsMaestro r ON r.codigoWidget = w.referencia
WHERE NOT EXISTS (SELECT 1 FROM dbo.PTL_WidgetsMaestro x WHERE x.codigoWidget = w.codigo);
DECLARE @widgets INT = @@ROWCOUNT;

UPDATE m SET m.defaultCols = w.cols, m.defaultRows = w.filas, m.pos_x = w.x, m.pos_y = w.y, m.nombreWidget = w.nombre, m.descripcionWidget = w.descripcion
FROM dbo.PTL_WidgetsMaestro m JOIN @w w ON w.codigo = m.codigoWidget
WHERE m.codigoUsuarioCreacion = N'MIGRACION_071'
  AND (m.defaultCols <> w.cols OR m.defaultRows <> w.filas OR m.pos_x <> w.x OR m.pos_y <> w.y
       OR m.nombreWidget <> w.nombre COLLATE Latin1_General_BIN OR m.descripcionWidget <> w.descripcion COLLATE Latin1_General_BIN);

INSERT INTO dbo.PTL_WidgetsRoles (codigoWidgetRole, codigoWidget, codigoRole, estadoRelacion, codigoUsuarioCreacion, fechaCreacion)
SELECT CONVERT(NVARCHAR(200), NEWID()), w.codigo, r.codigoRole, 1, N'MIGRACION_071', @ahora
FROM @w w
JOIN dbo.PTL_RolesAP r ON r.codigoAplicacion = @porttos AND r.estadoRole = 1 AND r.nombreRole = N'ROLE_ADMINISTRADOR'
WHERE NOT EXISTS (SELECT 1 FROM dbo.PTL_WidgetsRoles x WHERE x.codigoWidget = w.codigo AND x.codigoRole = r.codigoRole);
DECLARE @roles INT = @@ROWCOUNT;

COMMIT TRANSACTION;

PRINT CONCAT('Widgets: ', @widgets, ' · permisos por rol: ', @roles);
