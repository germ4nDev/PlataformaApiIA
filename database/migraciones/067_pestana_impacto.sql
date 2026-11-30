/*
  PORTTOS · Migración 067 · Pestaña «Impacto» del teléfono (informe de impacto, fase 2; usuario 2026-11-28: el informe se ve en el
  teléfono en un grupo de widgets y se descarga en PDF).
  Qué hace (idempotente; no borra nada):
    1. dbo.PTL_Pestanas: la pestaña TLC_IMPACTO_001 de Porttos (después de las demás). La web no la muestra: sus widgets son solo de
       teléfono (la Torre de Control esconde en la web las pestañas sin widgets web).
    2. dbo.PTL_WidgetsMaestro: 7 widgets con canal 'telefono' (inicial = 1): el resumen (ancho completo) y uno por indicador
       (media fila, 2 × 2 en el teléfono), con el tipo y las imágenes de los widgets de Noticias.
    3. dbo.PTL_WidgetsRoles: solo ROLE_ADMINISTRADOR y ROLE_MINISTERIO de Porttos (066). Otros roles se suman en Utilidades → Widgets.
  Requiere la 066 (rol ROLE_MINISTERIO y el API /api/impacto).
  Reversa: DELETE FROM dbo.PTL_WidgetsRoles   WHERE codigoUsuarioCreacion = N'MIGRACION_067';
           DELETE FROM dbo.PTL_WidgetsMaestro WHERE codigoUsuarioCreacion = N'MIGRACION_067';
           UPDATE dbo.PTL_Pestanas SET estado = 0 WHERE codigoPestana = N'TLC_IMPACTO_001';
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @base sysname = DB_NAME();
IF @base <> N'plataformaBD'
BEGIN
  RAISERROR('Este script debe ejecutarse sobre plataformaBD y estás en %s. Cambia la base activa (USE plataformaBD).', 16, 1, @base);
  RETURN;
END
IF NOT EXISTS (SELECT 1 FROM dbo.PTL_RolesAP WHERE nombreRole = N'ROLE_MINISTERIO' AND codigoAplicacion = N'3eb98a9f-cc5d-417d-95ea-a2b8abc3b5fa')
BEGIN
  RAISERROR('Falta el rol ROLE_MINISTERIO (066). Corra la 066 antes.', 16, 1);
  RETURN;
END
IF NOT EXISTS (SELECT 1 FROM dbo.PTL_WidgetsMaestro WHERE codigoWidget IN (N'PTT_NOT_KPI_TRM', N'PTT_NOT_FEED') HAVING COUNT(*) = 2)
BEGIN
  RAISERROR('Faltan los widgets de referencia de Noticias (PTT_NOT_KPI_TRM y PTT_NOT_FEED).', 16, 1);
  RETURN;
END

DECLARE @ahora NVARCHAR(100) = FORMAT(SYSUTCDATETIME(), 'yyyy-MM-dd\THH:mm:ss.fff\Z');
DECLARE @porttos NVARCHAR(200) = N'3eb98a9f-cc5d-417d-95ea-a2b8abc3b5fa';
DECLARE @pestana NVARCHAR(200) = N'TLC_IMPACTO_001';

BEGIN TRANSACTION;

-- 1. Pestaña
INSERT INTO dbo.PTL_Pestanas (codigoPestana, codigoTipoPestana, codigoAplicacion, codigoSuite, nombrePestana, orden, descripcion, estado,
                              codigoUsuarioCreacion, fechaCreacion, codigoUsuarioModificacion, fechaModificacion, icono, color)
SELECT @pestana, p.codigoTipoPestana, p.codigoAplicacion, p.codigoSuite, N'Impacto',
       (SELECT ISNULL(MAX(x.orden), 0) + 1 FROM dbo.PTL_Pestanas x WHERE x.codigoAplicacion = p.codigoAplicacion),
       N'Informe de impacto: cada indicador contra su línea base congelada y su meta acordada (solo teléfono)', 1,
       N'MIGRACION_067', @ahora, N'MIGRACION_067', @ahora, N'impacto', N'#2ED8B6'
FROM dbo.PTL_Pestanas p
WHERE p.codigoPestana = N'TLC_NOTICIAS'
  AND NOT EXISTS (SELECT 1 FROM dbo.PTL_Pestanas x WHERE x.codigoPestana = @pestana);
DECLARE @pestanas INT = @@ROWCOUNT;

-- 2. Widgets (solo teléfono)
DECLARE @w TABLE (codigo NVARCHAR(200) COLLATE DATABASE_DEFAULT NOT NULL PRIMARY KEY, referencia NVARCHAR(200) COLLATE DATABASE_DEFAULT NOT NULL,
                  nombre NVARCHAR(150) COLLATE DATABASE_DEFAULT NOT NULL, descripcion NVARCHAR(4000) COLLATE DATABASE_DEFAULT NOT NULL,
                  cols INT NOT NULL, filas INT NOT NULL, x INT NOT NULL, y INT NOT NULL);
INSERT INTO @w VALUES
  (N'PTT_IMP_RESUMEN', N'PTT_NOT_FEED', N'Resumen de impacto',
   N'Cuántos indicadores mejoran, empeoran o siguen igual frente a la línea base congelada, el periodo informado y la línea base. Lo de demostración va rotulado.', 12, 8, 0, 0),
  (N'PTT_IMP_KPI_ESPERA_FONDEO', N'PTT_NOT_KPI_TRM', N'Espera en fondeo',
   N'Minutos de espera de los buques en fondeo (mediana diaria de las fotos de 15 min, promedio del periodo) contra la línea base y la meta.', 3, 4, 0, 8),
  (N'PTT_IMP_KPI_ESPERA_GATE', N'PTT_NOT_KPI_TRM', N'Espera en gate',
   N'Minutos de espera por camión en el gate (mediana diaria, promedio del periodo) contra la línea base y la meta.', 3, 4, 3, 8),
  (N'PTT_IMP_KPI_HORAS_CRITICO', N'PTT_NOT_KPI_TRM', N'Horas en crítico',
   N'Horas al día en nivel crítico de muelles, patios y bodegas (observado cada hora) contra la línea base y la meta.', 3, 4, 6, 8),
  (N'PTT_IMP_KPI_FREE_TIME', N'PTT_NOT_KPI_TRM', N'Free time vencido',
   N'Contenedores con el free time vencido (promedio diario) contra la línea base y la meta.', 3, 4, 9, 8),
  (N'PTT_IMP_KPI_RIESGOS_EVITADOS', N'PTT_NOT_KPI_TRM', N'Riesgos evitados',
   N'Riesgos pronosticados que no llegaron a crítico porque había una acción aprobada, por semana, contra la línea base y la meta.', 3, 4, 0, 12),
  (N'PTT_IMP_KPI_PRECISION', N'PTT_NOT_KPI_TRM', N'Precisión de los pronósticos',
   N'Porcentaje de aciertos de los pronósticos juzgados (aciertos sobre aciertos y falsas alarmas) contra la línea base y la meta.', 3, 4, 3, 12);

INSERT INTO dbo.PTL_WidgetsMaestro
  (codigoWidget, codigoTipo, codigoPestana, codigoAplicacion, codigoSuite, nombreWidget, descripcionWidget,
   imagenWidget_light, imagenWidget_dark, defaultCols, defaultRows, pos_x, pos_y, layoutVersion, inicial,
   anclajeTipo, offsetY, estadoWidget, movil, canal, codigoUsuarioCreacion, fechaCreacion)
SELECT w.codigo, r.codigoTipo, @pestana, r.codigoAplicacion, r.codigoSuite, w.nombre, w.descripcion,
       r.imagenWidget_light, r.imagenWidget_dark, w.cols, w.filas, w.x, w.y, 1, 1, N'RELATIVO', 0, 1, 1, N'telefono', N'MIGRACION_067', @ahora
FROM @w w
JOIN dbo.PTL_WidgetsMaestro r ON r.codigoWidget = w.referencia
WHERE NOT EXISTS (SELECT 1 FROM dbo.PTL_WidgetsMaestro x WHERE x.codigoWidget = w.codigo);
DECLARE @widgets INT = @@ROWCOUNT;

-- Alto (2026-11-29, CC-336): indicadores con 4 filas en la web = 2 en el teléfono, como las tarjetas KPI de Marítimo (mismo contenedor
-- app-kpi-shell); resumen 8 = 4 filas (el botón PDF a la vista). Antes (2026-11-28) los indicadores tenían 6 filas = 3.
UPDATE m SET m.defaultRows = w.filas, m.pos_y = w.y
FROM dbo.PTL_WidgetsMaestro m JOIN @w w ON w.codigo = m.codigoWidget
WHERE m.codigoUsuarioCreacion = N'MIGRACION_067' AND (m.defaultRows <> w.filas OR m.pos_y <> w.y);

-- 3. Roles: administrador y Ministerio de Porttos
INSERT INTO dbo.PTL_WidgetsRoles (codigoWidgetRole, codigoWidget, codigoRole, estadoRelacion, codigoUsuarioCreacion, fechaCreacion)
SELECT CONVERT(NVARCHAR(200), NEWID()), w.codigo, r.codigoRole, 1, N'MIGRACION_067', @ahora
FROM @w w
JOIN dbo.PTL_RolesAP r ON r.codigoAplicacion = @porttos AND r.estadoRole = 1 AND r.nombreRole IN (N'ROLE_ADMINISTRADOR', N'ROLE_MINISTERIO')
WHERE NOT EXISTS (SELECT 1 FROM dbo.PTL_WidgetsRoles x WHERE x.codigoWidget = w.codigo AND x.codigoRole = r.codigoRole);
DECLARE @roles INT = @@ROWCOUNT;

COMMIT TRANSACTION;

PRINT CONCAT('Pestaña creada: ', @pestanas, ' · widgets: ', @widgets, ' · permisos por rol: ', @roles);
