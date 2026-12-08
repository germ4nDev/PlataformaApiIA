/*
  PORTTOS · Migración 080 · «Operación marítima en vivo» en la fila 2 del tablero por defecto de Marítimo (CC-380;
  usuario 2026-12-07: «el widget del estado del puerto en vivo deberia salir por defecto en la fila 2 del gridster»).
  Qué hace (idempotente; no borra nada; solo el layout POR DEFECTO, no el que cada usuario ya guardó):
    1. PTL_WidgetsMaestro · PTT_MAE_VIVO_KPIS: inicial = 1, anclaje ABSOLUTO en (x 0, y 2), 12 × 2: justo debajo de la fila de KPI.
    2. PTL_CfgZonasDinamicas · ZONA_MAR_01: inicioY 2 → 4, para que las tarjetas de terminal empiecen debajo del widget en vivo.
       Lo RELATIVO (motonaves, gráficas, paneles) sigue debajo de las terminales, con sus distancias (núcleo layout-efectivo).
  Antes (base local, 2026-12-07): PTT_MAE_VIVO_KPIS inicial 0, RELATIVO, (0, 33); ZONA_MAR_01 inicioY 2.
  Reversa: UPDATE dbo.PTL_WidgetsMaestro SET inicial = 0, anclajeTipo = N'RELATIVO', pos_y = 33 WHERE codigoWidget = N'PTT_MAE_VIVO_KPIS';
           UPDATE dbo.PTL_CfgZonasDinamicas SET inicioY = 2 WHERE codigoZona = N'ZONA_MAR_01';
  Quien ya guardó su tablero de Marítimo lo ve con «Restablecer tablero por defecto». Reiniciar el API no hace falta (la plantilla
  se lee de la base en cada petición). Correr con sqlcmd -f 65001.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @base sysname = DB_NAME();
IF @base <> N'plataformaBD'
BEGIN
  RAISERROR('Este script debe ejecutarse sobre plataformaBD y estás en %s. Cambia la base activa (USE plataformaBD).', 16, 1, @base);
  RETURN;
END
IF NOT EXISTS (SELECT 1 FROM dbo.PTL_WidgetsMaestro WHERE codigoWidget = N'PTT_MAE_VIVO_KPIS')
BEGIN
  RAISERROR('No existe el widget PTT_MAE_VIVO_KPIS (migración 007).', 16, 1);
  RETURN;
END
IF NOT EXISTS (SELECT 1 FROM dbo.PTL_CfgZonasDinamicas WHERE codigoZona = N'ZONA_MAR_01')
BEGIN
  RAISERROR('No existe la zona dinámica ZONA_MAR_01 de Marítimo.', 16, 1);
  RETURN;
END

DECLARE @ahora NVARCHAR(100) = FORMAT(SYSUTCDATETIME(), 'yyyy-MM-dd\THH:mm:ss.fff\Z');
-- Fila de KPI: lo absoluto que ya está arriba (sin el widget en vivo); el widget va justo debajo
DECLARE @filaKpi INT = (SELECT ISNULL(MAX(pos_y + defaultRows), 0) FROM dbo.PTL_WidgetsMaestro
                        WHERE codigoPestana = N'TLC_MARITIMO_001' AND anclajeTipo = N'ABSOLUTO' AND inicial = 1
                          AND codigoWidget <> N'PTT_MAE_VIVO_KPIS');
DECLARE @alto INT = (SELECT defaultRows FROM dbo.PTL_WidgetsMaestro WHERE codigoWidget = N'PTT_MAE_VIVO_KPIS');

BEGIN TRANSACTION;

UPDATE dbo.PTL_WidgetsMaestro
SET inicial = 1, anclajeTipo = N'ABSOLUTO', pos_x = 0, pos_y = @filaKpi, defaultCols = 12,
    codigoUsuarioModificacion = N'MIGRACION_080', fechaModificacion = @ahora
WHERE codigoWidget = N'PTT_MAE_VIVO_KPIS'
  AND NOT (inicial = 1 AND anclajeTipo = N'ABSOLUTO' AND pos_x = 0 AND pos_y = @filaKpi AND defaultCols = 12);
PRINT CONCAT(N'080: widget en vivo ', @@ROWCOUNT, N' fila(s) → (0, ', @filaKpi, N')');

UPDATE dbo.PTL_CfgZonasDinamicas
SET inicioY = @filaKpi + @alto, codigoUsuarioModificacion = N'MIGRACION_080', fechaModificacion = @ahora
WHERE codigoZona = N'ZONA_MAR_01' AND inicioY <> @filaKpi + @alto;
PRINT CONCAT(N'080: zona de terminales ', @@ROWCOUNT, N' fila(s) → inicioY ', @filaKpi + @alto);

COMMIT TRANSACTION;

SELECT codigoWidget, inicial, anclajeTipo, pos_x, pos_y, defaultCols, defaultRows
FROM dbo.PTL_WidgetsMaestro WHERE codigoPestana = N'TLC_MARITIMO_001' AND (anclajeTipo = N'ABSOLUTO' OR codigoWidget = N'PTT_MAE_VIVO_KPIS')
ORDER BY pos_y, pos_x;
SELECT codigoZona, inicioX, inicioY, colsPorItem, rowsPorItem FROM dbo.PTL_CfgZonasDinamicas WHERE codigoZona = N'ZONA_MAR_01';
