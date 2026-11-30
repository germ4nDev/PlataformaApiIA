/*
  PORTTOS · Migración 068 · Informe de impacto en PDF (fase 3; usuario 2026-11-28: el informe se descarga en un PDF).
  Qué hace (idempotente; no borra nada):
    1. dbo.TCL_ImpactoInformes.contenido (NVARCHAR(MAX) NULL): los datos del informe tal como se firmaron (JSON canónico). El PDF se
       vuelve a armar desde aquí, así que el mismo enlace da siempre el mismo documento y la huella se puede comprobar.
    2. Actividad ACT_IMPACTO_INFORME («Emitir el informe de impacto en PDF», módulo Administración IA) para ROLE_ADMINISTRADOR y
       ROLE_MINISTERIO de Porttos: emitir escribe en TCL_ImpactoInformes (regla 20).
  Requiere la 066.
  Reversa: la columna no estorba al API anterior; para quitar el permiso, estadoActividad = 0 en ACT_IMPACTO_INFORME.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @base sysname = DB_NAME();
IF @base <> N'plataformaBD'
BEGIN
  RAISERROR('Este script debe ejecutarse sobre plataformaBD y estás en %s. Cambia la base activa (USE plataformaBD).', 16, 1, @base);
  RETURN;
END
IF OBJECT_ID(N'dbo.TCL_ImpactoInformes', N'U') IS NULL
BEGIN
  RAISERROR('Falta TCL_ImpactoInformes (066). Corra la 066 antes.', 16, 1);
  RETURN;
END

DECLARE @ahora NVARCHAR(30) = LEFT(CONVERT(NVARCHAR(30), SYSUTCDATETIME(), 126), 23) + N'Z';
DECLARE @porttos NVARCHAR(200) = N'3eb98a9f-cc5d-417d-95ea-a2b8abc3b5fa';   -- codigoAplicacion de Porttos (app.manifest.json)

-- 1. Contenido firmado
IF COL_LENGTH(N'dbo.TCL_ImpactoInformes', N'contenido') IS NULL
BEGIN
  ALTER TABLE dbo.TCL_ImpactoInformes ADD contenido NVARCHAR(MAX) NULL;
  PRINT N'✔ TCL_ImpactoInformes.contenido';
END
ELSE PRINT N'TCL_ImpactoInformes.contenido ya existe';

-- 2. Actividad y roles
DECLARE @moduloIA NVARCHAR(200) = (SELECT TOP (1) codigoModulo FROM dbo.PTL_ModulosAP
                                   WHERE rutaModulo = N'/porttos/ia-admin-panel' AND codigoAplicacion = @porttos ORDER BY estadoModulo DESC);
DECLARE @tipoCrud NVARCHAR(200) = N'e1a8fa99-15db-479b-a0a4-9c2be72272n8';
IF @moduloIA IS NULL
BEGIN
  RAISERROR('Falta el módulo Administración IA (060).', 16, 1);
  RETURN;
END

BEGIN TRANSACTION;

INSERT INTO dbo.PTL_Actividades (codigoActividad, codigoAplicacion, codigoSuite, codigoModulo, codigoTipoActividad, llavePermiso, actividad,
                                 descripcion, estadoActividad, codigoUsuarioCreacion, fechaCreacion, codigoUsuarioModificacion, fechaModificacion)
SELECT LOWER(CONVERT(NVARCHAR(36), NEWID())), m.codigoAplicacion, m.codigoSuite, @moduloIA, @tipoCrud, N'ACT_IMPACTO_INFORME',
       N'Emitir el informe de impacto en PDF', N'068 · Porttos · Informe de impacto', 1, NULL, @ahora, NULL, @ahora
FROM dbo.PTL_ModulosAP m
WHERE m.codigoModulo = @moduloIA
  AND NOT EXISTS (SELECT 1 FROM dbo.PTL_Actividades a WHERE a.llavePermiso = N'ACT_IMPACTO_INFORME');
DECLARE @creadas INT = @@ROWCOUNT;

INSERT INTO dbo.PTL_ActividadesRoles (codigoActividadRole, codigoActividad, codigoRole, permiso,
                                      codigoUsuarioCreacion, fechaCreacion, codigoUsuarioModificacion, fechaModificacion)
SELECT LOWER(CONVERT(NVARCHAR(36), NEWID())), a.codigoActividad, r.codigoRole, 1, NULL, @ahora, NULL, @ahora
FROM dbo.PTL_Actividades a
INNER JOIN dbo.PTL_RolesAP r ON r.codigoAplicacion = a.codigoAplicacion AND r.nombreRole IN (N'ROLE_ADMINISTRADOR', N'ROLE_MINISTERIO')
WHERE a.llavePermiso = N'ACT_IMPACTO_INFORME' AND a.estadoActividad = 1
  AND NOT EXISTS (SELECT 1 FROM dbo.PTL_ActividadesRoles ar WHERE ar.codigoActividad = a.codigoActividad AND ar.codigoRole = r.codigoRole);
DECLARE @asignadas INT = @@ROWCOUNT;

COMMIT TRANSACTION;

PRINT CONCAT('Actividad creada: ', @creadas, ' · asignada a roles: ', @asignadas);
