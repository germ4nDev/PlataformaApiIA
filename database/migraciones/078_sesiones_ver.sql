/*
  PLATAFORMA · Migración 078 · Permiso para ver las sesiones de todos (CC-359; usuario 2026-12-05: «Permiso nuevo»).
  Hasta ahora GET /api/sesiones solo pedía token: cualquier usuario veía las sesiones activas de todos (nombre, correo, dispositivo).
  Qué hace (idempotente; no borra nada):
    1. Actividad ACT_SESIONES_VER («Ver las sesiones activas de todos los usuarios»), tipo ACCESO, en el módulo Usuarios de la Plataforma
       (aplicación, suite y módulo de ACT_USR_CREAR).
    2. La asigna al ROLE_ADMINISTRADOR de la consola (la aplicación de la suite con rutaInicio = '/starter/home'). Otros roles la reciben
       en Roles › actividades.
  Reversa: estadoActividad = 0 en ACT_SESIONES_VER (sin ella nadie ve la lista; cada usuario sigue viendo su propia sesión).
  Correr con sqlcmd -f 65001 (si no, se dañan los acentos). Va antes del API del CC-359.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @base sysname = DB_NAME();
IF @base <> N'plataformaBD'
BEGIN
  RAISERROR('Este script debe ejecutarse sobre plataformaBD y estás en %s. Cambia la base activa (USE plataformaBD).', 16, 1, @base);
  RETURN;
END
IF NOT EXISTS (SELECT 1 FROM dbo.PTL_Actividades WHERE llavePermiso = N'ACT_USR_CREAR')
BEGIN
  RAISERROR('Falta la actividad ACT_USR_CREAR (módulo Usuarios), de la que se copian aplicación, suite y módulo.', 16, 1);
  RETURN;
END

DECLARE @ahora NVARCHAR(30) = LEFT(CONVERT(NVARCHAR(30), SYSUTCDATETIME(), 126), 23) + N'Z';
DECLARE @tipoAcceso NVARCHAR(200) = (SELECT TOP 1 codigoTipoActividad FROM dbo.PTL_TiposActividad WHERE nombreTipoActividad = N'ACCESO');
DECLARE @consola NVARCHAR(200) = (SELECT TOP 1 codigoAplicacion FROM dbo.PTL_SuitesAP WHERE rutaInicio = N'/starter/home' ORDER BY estadoSuite DESC);

IF @tipoAcceso IS NULL OR @consola IS NULL
BEGIN
  RAISERROR('Falta el tipo de actividad ACCESO o la suite de la consola (rutaInicio = /starter/home).', 16, 1);
  RETURN;
END

BEGIN TRANSACTION;

-- 1. Actividad
INSERT INTO dbo.PTL_Actividades (codigoActividad, codigoAplicacion, codigoSuite, codigoModulo, codigoTipoActividad, llavePermiso, actividad,
                                 descripcion, estadoActividad, codigoUsuarioCreacion, fechaCreacion, codigoUsuarioModificacion, fechaModificacion)
SELECT TOP (1) LOWER(CONVERT(NVARCHAR(36), NEWID())), t.codigoAplicacion, t.codigoSuite, t.codigoModulo, @tipoAcceso,
       N'ACT_SESIONES_VER', N'Ver las sesiones activas de todos los usuarios', N'078 · Plataforma · Sesiones', 1,
       N'MIGRACION_078', @ahora, N'MIGRACION_078', @ahora
FROM dbo.PTL_Actividades t
WHERE t.llavePermiso = N'ACT_USR_CREAR'
  AND NOT EXISTS (SELECT 1 FROM dbo.PTL_Actividades a WHERE a.llavePermiso = N'ACT_SESIONES_VER')
ORDER BY t.estadoActividad DESC;
PRINT CONCAT(N'✔ Actividad ACT_SESIONES_VER creada: ', @@ROWCOUNT);

-- 2. Solo el administrador de la consola
INSERT INTO dbo.PTL_ActividadesRoles (codigoActividadRole, codigoActividad, codigoRole, permiso,
                                      codigoUsuarioCreacion, fechaCreacion, codigoUsuarioModificacion, fechaModificacion)
SELECT LOWER(CONVERT(NVARCHAR(36), NEWID())), a.codigoActividad, r.codigoRole, 1, N'MIGRACION_078', @ahora, N'MIGRACION_078', @ahora
FROM dbo.PTL_Actividades a
JOIN dbo.PTL_RolesAP r ON r.codigoAplicacion = @consola AND r.nombreRole = N'ROLE_ADMINISTRADOR' AND ISNULL(r.estadoRole, 1) = 1
WHERE a.llavePermiso = N'ACT_SESIONES_VER' AND a.estadoActividad = 1
  AND NOT EXISTS (SELECT 1 FROM dbo.PTL_ActividadesRoles ar WHERE ar.codigoActividad = a.codigoActividad AND ar.codigoRole = r.codigoRole);
PRINT CONCAT(N'✔ Asignada al administrador de la consola: ', @@ROWCOUNT);

COMMIT TRANSACTION;
