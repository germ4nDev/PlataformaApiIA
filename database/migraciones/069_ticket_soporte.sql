/*
  PLATAFORMA · Migración 069 · Ticket de soporte desde el menú del perfil (CC-337; usuario 2026-11-29: «el usuario debe poder enviar un
  ticket de soporte desde la web, tableta y teléfono»).
  Qué hace (idempotente; no borra nada):
    1. dbo.PTL_TicketsAP: columnas opcionales con el origen del ticket, que llena el API (nunca el navegador):
       codigoSuscriptor y codigoEmpresa (de la sesión), canalTicket ('web' | 'tableta' | 'telefono') y contextoTicket
       (JSON corto: ruta, pestaña, puerto, navegador, idioma). Los tickets que crea la administración las dejan en NULL.
    2. Actividad ACT_SOPORTE_TICKET_CREAR («Enviar un ticket de soporte desde el perfil», módulo Tickets de la Plataforma, con la
       aplicación, suite, módulo y tipo de ACT_TICKETS_CREAR) asignada a TODOS los roles activos de todas las aplicaciones: cualquier
       usuario con un rol puede pedir soporte. Los roles que se creen después la reciben en Roles › actividades.
  Reversa: las columnas no estorban al API anterior; para quitar el permiso, estadoActividad = 0 en ACT_SOPORTE_TICKET_CREAR.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @base sysname = DB_NAME();
IF @base <> N'plataformaBD'
BEGIN
  RAISERROR('Este script debe ejecutarse sobre plataformaBD y estás en %s. Cambia la base activa (USE plataformaBD).', 16, 1, @base);
  RETURN;
END
IF OBJECT_ID(N'dbo.PTL_TicketsAP', N'U') IS NULL
BEGIN
  RAISERROR('Falta PTL_TicketsAP (038 la renombró desde PTLTicketsAP).', 16, 1);
  RETURN;
END

DECLARE @ahora NVARCHAR(30) = LEFT(CONVERT(NVARCHAR(30), SYSUTCDATETIME(), 126), 23) + N'Z';

-- 1. Origen del ticket
IF COL_LENGTH(N'dbo.PTL_TicketsAP', N'codigoSuscriptor') IS NULL
BEGIN
  ALTER TABLE dbo.PTL_TicketsAP ADD codigoSuscriptor NVARCHAR(200) NULL;
  PRINT N'✔ PTL_TicketsAP.codigoSuscriptor';
END
ELSE PRINT N'PTL_TicketsAP.codigoSuscriptor ya existe';

IF COL_LENGTH(N'dbo.PTL_TicketsAP', N'codigoEmpresa') IS NULL
BEGIN
  ALTER TABLE dbo.PTL_TicketsAP ADD codigoEmpresa NVARCHAR(200) NULL;
  PRINT N'✔ PTL_TicketsAP.codigoEmpresa';
END
ELSE PRINT N'PTL_TicketsAP.codigoEmpresa ya existe';

IF COL_LENGTH(N'dbo.PTL_TicketsAP', N'canalTicket') IS NULL
BEGIN
  ALTER TABLE dbo.PTL_TicketsAP ADD canalTicket NVARCHAR(20) NULL;
  PRINT N'✔ PTL_TicketsAP.canalTicket';
END
ELSE PRINT N'PTL_TicketsAP.canalTicket ya existe';

IF COL_LENGTH(N'dbo.PTL_TicketsAP', N'contextoTicket') IS NULL
BEGIN
  ALTER TABLE dbo.PTL_TicketsAP ADD contextoTicket NVARCHAR(2000) NULL;
  PRINT N'✔ PTL_TicketsAP.contextoTicket';
END
ELSE PRINT N'PTL_TicketsAP.contextoTicket ya existe';

-- 2. Actividad y roles
IF NOT EXISTS (SELECT 1 FROM dbo.PTL_Actividades WHERE llavePermiso = N'ACT_TICKETS_CREAR')
BEGIN
  RAISERROR('Falta la actividad ACT_TICKETS_CREAR (módulo Tickets), de la que se copian aplicación, suite, módulo y tipo.', 16, 1);
  RETURN;
END

BEGIN TRANSACTION;

INSERT INTO dbo.PTL_Actividades (codigoActividad, codigoAplicacion, codigoSuite, codigoModulo, codigoTipoActividad, llavePermiso, actividad,
                                 descripcion, estadoActividad, codigoUsuarioCreacion, fechaCreacion, codigoUsuarioModificacion, fechaModificacion)
SELECT TOP (1) LOWER(CONVERT(NVARCHAR(36), NEWID())), t.codigoAplicacion, t.codigoSuite, t.codigoModulo, t.codigoTipoActividad,
       N'ACT_SOPORTE_TICKET_CREAR', N'Enviar un ticket de soporte desde el perfil', N'069 · Plataforma · Ticket de soporte', 1,
       NULL, @ahora, NULL, @ahora
FROM dbo.PTL_Actividades t
WHERE t.llavePermiso = N'ACT_TICKETS_CREAR'
  AND NOT EXISTS (SELECT 1 FROM dbo.PTL_Actividades a WHERE a.llavePermiso = N'ACT_SOPORTE_TICKET_CREAR')
ORDER BY t.estadoActividad DESC;
DECLARE @creadas INT = @@ROWCOUNT;

INSERT INTO dbo.PTL_ActividadesRoles (codigoActividadRole, codigoActividad, codigoRole, permiso,
                                      codigoUsuarioCreacion, fechaCreacion, codigoUsuarioModificacion, fechaModificacion)
SELECT LOWER(CONVERT(NVARCHAR(36), NEWID())), a.codigoActividad, r.codigoRole, 1, NULL, @ahora, NULL, @ahora
FROM dbo.PTL_Actividades a
CROSS JOIN dbo.PTL_RolesAP r
WHERE a.llavePermiso = N'ACT_SOPORTE_TICKET_CREAR' AND a.estadoActividad = 1
  AND ISNULL(r.estadoRole, 1) = 1
  AND NOT EXISTS (SELECT 1 FROM dbo.PTL_ActividadesRoles ar WHERE ar.codigoActividad = a.codigoActividad AND ar.codigoRole = r.codigoRole);
DECLARE @asignadas INT = @@ROWCOUNT;

COMMIT TRANSACTION;

PRINT CONCAT('Actividad creada: ', @creadas, ' · asignada a roles: ', @asignadas);
