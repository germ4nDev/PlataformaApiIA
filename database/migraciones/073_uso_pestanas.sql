/*
  PORTTOS · Migración 073 · Tablero del sistema, fase 4: uso por pestaña (propuesta aprobada por el usuario 2026-12-04).
  Cada vez que un usuario abre una pestaña de la Torre de Control (web, tableta o teléfono) la web avisa POST /api/sistema/uso-pestana;
  el API suma una apertura al día de Colombia, la pestaña, el canal y el usuario. Solo sirve para contar (aperturas y usuarios distintos);
  el código del usuario no sale del API (la vista entrega solo conteos).
  Qué hace (idempotente; no borra nada):
    1. dbo.TCL_UsoPestanas (dia, codigoPestana, canal, codigoUsuario, aperturas, ultimaApertura), única por día, pestaña, canal y usuario.
    2. dbo.PTL_WidgetsMaestro: widget PTT_SIS_TAB_USO_PESTANAS («Uso por pestaña») de TLC_ADMIN_PRINCIPAL, 12 × 3 debajo de las tablas de la
       071, canal 'web', inicial = 1, con el tipo y las imágenes de PTT_NOT_FEED.
    3. dbo.PTL_WidgetsRoles: solo ROLE_ADMINISTRADOR de Porttos.
  Requiere la 071 y el API con POST /api/sistema/uso-pestana. Con sqlcmd usar -f 65001 (si no, se dañan los acentos).
  Reversa: DELETE FROM dbo.PTL_WidgetsRoles   WHERE codigoUsuarioCreacion = N'MIGRACION_073';
           DELETE FROM dbo.PTL_WidgetsMaestro WHERE codigoUsuarioCreacion = N'MIGRACION_073';
           DROP TABLE dbo.TCL_UsoPestanas;   (se pierde el uso guardado)
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @base sysname = DB_NAME();
IF @base <> N'plataformaBD'
BEGIN
  RAISERROR('Este script debe ejecutarse sobre plataformaBD y estás en %s. Cambia la base activa (USE plataformaBD).', 16, 1, @base);
  RETURN;
END
IF NOT EXISTS (SELECT 1 FROM dbo.PTL_WidgetsMaestro WHERE codigoWidget = N'PTT_SIS_TAB_TICKETS')
BEGIN
  RAISERROR('Faltan los widgets de la pestaña TLC_ADMIN_PRINCIPAL (071). Corra la 071 antes.', 16, 1);
  RETURN;
END

-- 1. Tabla
IF OBJECT_ID(N'dbo.TCL_UsoPestanas', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.TCL_UsoPestanas (
    id             BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_TCL_UsoPestanas PRIMARY KEY,
    dia            DATE          NOT NULL,     -- día de Colombia (UTC-5)
    codigoPestana  NVARCHAR(200) NOT NULL,
    canal          NVARCHAR(20)  NOT NULL CONSTRAINT CK_TCL_UsoPestanas_canal CHECK (canal IN (N'computador', N'tableta', N'telefono')),
    codigoUsuario  NVARCHAR(200) NOT NULL,     -- del token; solo para contar usuarios distintos
    aperturas      INT           NOT NULL CONSTRAINT DF_TCL_UsoPestanas_aperturas DEFAULT (1),
    ultimaApertura DATETIME2(0)  NOT NULL CONSTRAINT DF_TCL_UsoPestanas_ultima DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT UQ_TCL_UsoPestanas UNIQUE (dia, codigoPestana, canal, codigoUsuario)
  );
  CREATE INDEX IX_TCL_UsoPestanas_Dia ON dbo.TCL_UsoPestanas (dia) INCLUDE (codigoPestana, canal, codigoUsuario, aperturas);
  PRINT N'✔ TCL_UsoPestanas';
END
ELSE PRINT N'TCL_UsoPestanas ya existe';

-- 2 y 3. Widget «Uso por pestaña»
DECLARE @ahora NVARCHAR(100) = FORMAT(SYSUTCDATETIME(), 'yyyy-MM-dd\THH:mm:ss.fff\Z');
DECLARE @porttos NVARCHAR(200) = N'3eb98a9f-cc5d-417d-95ea-a2b8abc3b5fa';
DECLARE @suite NVARCHAR(200) = (SELECT codigoSuite FROM dbo.PTL_Pestanas WHERE codigoPestana = N'TLC_ADMIN_PRINCIPAL');

BEGIN TRANSACTION;

INSERT INTO dbo.PTL_WidgetsMaestro
  (codigoWidget, codigoTipo, codigoPestana, codigoAplicacion, codigoSuite, nombreWidget, descripcionWidget,
   imagenWidget_light, imagenWidget_dark, defaultCols, defaultRows, pos_x, pos_y, layoutVersion, inicial,
   anclajeTipo, offsetY, estadoWidget, movil, canal, codigoUsuarioCreacion, fechaCreacion)
SELECT N'PTT_SIS_TAB_USO_PESTANAS', r.codigoTipo, N'TLC_ADMIN_PRINCIPAL', @porttos, @suite, N'Uso por pestaña',
       N'Cuántas veces se abrió cada pestaña de la Torre de Control en 7 y 30 días, por cuántos usuarios distintos y desde qué canal (computador, tableta o teléfono).',
       r.imagenWidget_light, r.imagenWidget_dark, 12, 3, 0, 11, 1, 1, N'RELATIVO', 0, 1, 0, N'web', N'MIGRACION_073', @ahora
FROM dbo.PTL_WidgetsMaestro r
WHERE r.codigoWidget = N'PTT_NOT_FEED'
  AND NOT EXISTS (SELECT 1 FROM dbo.PTL_WidgetsMaestro x WHERE x.codigoWidget = N'PTT_SIS_TAB_USO_PESTANAS');
DECLARE @widgets INT = @@ROWCOUNT;

INSERT INTO dbo.PTL_WidgetsRoles (codigoWidgetRole, codigoWidget, codigoRole, estadoRelacion, codigoUsuarioCreacion, fechaCreacion)
SELECT CONVERT(NVARCHAR(200), NEWID()), N'PTT_SIS_TAB_USO_PESTANAS', r.codigoRole, 1, N'MIGRACION_073', @ahora
FROM dbo.PTL_RolesAP r
WHERE r.codigoAplicacion = @porttos AND r.estadoRole = 1 AND r.nombreRole = N'ROLE_ADMINISTRADOR'
  AND EXISTS (SELECT 1 FROM dbo.PTL_WidgetsMaestro m WHERE m.codigoWidget = N'PTT_SIS_TAB_USO_PESTANAS')
  AND NOT EXISTS (SELECT 1 FROM dbo.PTL_WidgetsRoles x WHERE x.codigoWidget = N'PTT_SIS_TAB_USO_PESTANAS' AND x.codigoRole = r.codigoRole);
DECLARE @roles INT = @@ROWCOUNT;

COMMIT TRANSACTION;

PRINT CONCAT('Widgets: ', @widgets, ' · permisos por rol: ', @roles);
