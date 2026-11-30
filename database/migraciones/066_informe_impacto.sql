/*
  PORTTOS · Migración 066 · Informe de impacto (usuario 2026-11-28: «ese será el elemento más importante y de más valor en la relación
  con el ministerio»; propuesta aprobada con «Adelante»). Fase 1: datos.
  Porttos demuestra la mejora del proceso comparando cada indicador contra una línea base congelada y una meta acordada.
  Qué hace (idempotente; no borra nada):
    1. TCL_ImpactoDiario: un resumen por puerto, indicador y día (las fotos de 15 min se borran a los 90 días; esto no).
       Guarda el valor sin datos simulados ni de respaldo (valor, n) y, aparte, el que los incluye (valor_demo, n_demo) para el modo
       demostración rotulado (IMPACTO_DEMO=true). Nunca se mezclan.
    2. TCL_ImpactoLineasBase: la línea base congelada (VIGENTE | REEMPLAZADA), con su ventana, método, quién y cuándo.
    3. TCL_ImpactoMetas: la meta acordada por indicador (VIGENTE | REEMPLAZADA), con quién se acordó.
    4. TCL_ImpactoInformes: cada informe PDF emitido con su huella SHA-256 (para verificar después que no fue alterado).
    5. Actividades ACT_IMPACTO_LINEA_BASE y ACT_IMPACTO_METAS en el módulo Administración IA (hasta que exista su pantalla) y
       asignadas al ROLE_ADMINISTRADOR de Porttos; rol nuevo ROLE_MINISTERIO de Porttos (solo consulta: sin actividades).
  Requiere la 060 (módulo Administración IA). Va antes del API con /api/impacto y la tarea «impacto-diario».
  Reversa: las tablas no estorban al API anterior; para quitar el rol, estadoRole = 0.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @base sysname = DB_NAME();
IF @base <> N'plataformaBD'
BEGIN
  RAISERROR('Este script debe ejecutarse sobre plataformaBD y estás en %s. Cambia la base activa (USE plataformaBD).', 16, 1, @base);
  RETURN;
END
IF OBJECT_ID(N'dbo.PTL_ModulosAP', N'U') IS NULL OR OBJECT_ID(N'dbo.PTL_RolesAP', N'U') IS NULL
BEGIN
  RAISERROR('Faltan las tablas PTL_ (038). Revise la base.', 16, 1);
  RETURN;
END

DECLARE @ahora NVARCHAR(30) = LEFT(CONVERT(NVARCHAR(30), SYSUTCDATETIME(), 126), 23) + N'Z';
DECLARE @porttos NVARCHAR(200) = N'3eb98a9f-cc5d-417d-95ea-a2b8abc3b5fa';   -- codigoAplicacion de Porttos (app.manifest.json)

-- 1. Resumen diario
IF OBJECT_ID(N'dbo.TCL_ImpactoDiario', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.TCL_ImpactoDiario (
    id          INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_TCL_ImpactoDiario PRIMARY KEY,
    id_puerto   NVARCHAR(50)  NOT NULL,
    indicador   NVARCHAR(40)  NOT NULL,     -- catálogo en apps/porttos/utils/impacto/impacto.js
    dia         DATE          NOT NULL,     -- día de Colombia (UTC-5)
    valor       FLOAT         NULL,         -- sin simulados ni respaldo; NULL = sin dato suficiente
    n           INT           NOT NULL CONSTRAINT DF_TCL_ImpactoDiario_n DEFAULT (0),
    valor_demo  FLOAT         NULL,         -- con simulados (solo el modo demostración, rotulado)
    n_demo      INT           NOT NULL CONSTRAINT DF_TCL_ImpactoDiario_nDemo DEFAULT (0),
    calculado_en NVARCHAR(30) NOT NULL,     -- ISO UTC
    CONSTRAINT UQ_TCL_ImpactoDiario UNIQUE (id_puerto, indicador, dia)
  );
  PRINT N'✔ TCL_ImpactoDiario';
END
ELSE PRINT N'TCL_ImpactoDiario ya existe';

-- 2. Líneas base congeladas
IF OBJECT_ID(N'dbo.TCL_ImpactoLineasBase', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.TCL_ImpactoLineasBase (
    id            INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_TCL_ImpactoLineasBase PRIMARY KEY,
    id_puerto     NVARCHAR(50)   NOT NULL,
    indicador     NVARCHAR(40)   NOT NULL,
    desde         DATE           NOT NULL,
    hasta         DATE           NOT NULL,
    valor         FLOAT          NULL,       -- NULL = la ventana no tuvo dato suficiente
    dias          INT            NOT NULL,   -- días con dato en la ventana
    metodo        NVARCHAR(200)  NOT NULL,   -- cómo se calculó (texto del catálogo)
    demo          BIT            NOT NULL CONSTRAINT DF_TCL_ImpactoLineasBase_demo DEFAULT (0),
    estado        NVARCHAR(12)   NOT NULL,   -- VIGENTE | REEMPLAZADA
    congelada_por NVARCHAR(200)  NOT NULL,
    congelada_en  NVARCHAR(30)   NOT NULL,
    nota          NVARCHAR(500)  NULL
  );
  CREATE INDEX IX_TCL_ImpactoLineasBase_Puerto ON dbo.TCL_ImpactoLineasBase (id_puerto, estado) INCLUDE (indicador, valor, desde, hasta, demo);
  PRINT N'✔ TCL_ImpactoLineasBase';
END
ELSE PRINT N'TCL_ImpactoLineasBase ya existe';

-- 3. Metas acordadas
IF OBJECT_ID(N'dbo.TCL_ImpactoMetas', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.TCL_ImpactoMetas (
    id            INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_TCL_ImpactoMetas PRIMARY KEY,
    id_puerto     NVARCHAR(50)   NOT NULL,
    indicador     NVARCHAR(40)   NOT NULL,
    meta          FLOAT          NOT NULL,
    acordada_con  NVARCHAR(200)  NULL,       -- p. ej. «Ministerio de Transporte»
    vigente_desde DATE           NOT NULL,
    estado        NVARCHAR(12)   NOT NULL,   -- VIGENTE | REEMPLAZADA
    creada_por    NVARCHAR(200)  NOT NULL,
    creada_en     NVARCHAR(30)   NOT NULL,
    nota          NVARCHAR(500)  NULL
  );
  CREATE INDEX IX_TCL_ImpactoMetas_Puerto ON dbo.TCL_ImpactoMetas (id_puerto, estado) INCLUDE (indicador, meta);
  PRINT N'✔ TCL_ImpactoMetas';
END
ELSE PRINT N'TCL_ImpactoMetas ya existe';

-- 4. Informes emitidos (huella de verificación)
IF OBJECT_ID(N'dbo.TCL_ImpactoInformes', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.TCL_ImpactoInformes (
    id           INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_TCL_ImpactoInformes PRIMARY KEY,
    huella       CHAR(64)       NOT NULL,   -- SHA-256 de los datos del informe (hex)
    id_puerto    NVARCHAR(50)   NOT NULL,
    desde        DATE           NOT NULL,
    hasta        DATE           NOT NULL,
    idioma       NVARCHAR(5)    NOT NULL,
    demo         BIT            NOT NULL CONSTRAINT DF_TCL_ImpactoInformes_demo DEFAULT (0),
    generado_por NVARCHAR(200)  NOT NULL,
    generado_en  NVARCHAR(30)   NOT NULL,
    CONSTRAINT UQ_TCL_ImpactoInformes_Huella UNIQUE (huella)
  );
  PRINT N'✔ TCL_ImpactoInformes';
END
ELSE PRINT N'TCL_ImpactoInformes ya existe';

-- 5. Actividades y rol
DECLARE @moduloIA NVARCHAR(200) = (SELECT TOP (1) codigoModulo FROM dbo.PTL_ModulosAP
                                   WHERE rutaModulo = N'/porttos/ia-admin-panel' AND codigoAplicacion = @porttos ORDER BY estadoModulo DESC);
DECLARE @tipoCrud NVARCHAR(200) = N'e1a8fa99-15db-479b-a0a4-9c2be72272n8';
IF @moduloIA IS NULL
BEGIN
  RAISERROR('Se hicieron las tablas, pero falta el módulo Administración IA (060). Corra la 060 y vuelva a correr esta.', 16, 1);
  RETURN;
END

BEGIN TRANSACTION;

DECLARE @nuevas TABLE (llavePermiso NVARCHAR(100) COLLATE DATABASE_DEFAULT NOT NULL PRIMARY KEY, actividad NVARCHAR(500) COLLATE DATABASE_DEFAULT NOT NULL);
INSERT INTO @nuevas VALUES (N'ACT_IMPACTO_LINEA_BASE', N'Congelar la línea base del informe de impacto y recalcular su resumen diario'),
                           (N'ACT_IMPACTO_METAS', N'Registrar las metas acordadas del informe de impacto');

INSERT INTO dbo.PTL_Actividades (codigoActividad, codigoAplicacion, codigoSuite, codigoModulo, codigoTipoActividad, llavePermiso, actividad,
                                 descripcion, estadoActividad, codigoUsuarioCreacion, fechaCreacion, codigoUsuarioModificacion, fechaModificacion)
SELECT LOWER(CONVERT(NVARCHAR(36), NEWID())), m.codigoAplicacion, m.codigoSuite, @moduloIA, @tipoCrud, n.llavePermiso, n.actividad,
       N'066 · Porttos · Informe de impacto', 1, NULL, @ahora, NULL, @ahora
FROM @nuevas n
CROSS JOIN (SELECT codigoAplicacion, codigoSuite FROM dbo.PTL_ModulosAP WHERE codigoModulo = @moduloIA) m
WHERE NOT EXISTS (SELECT 1 FROM dbo.PTL_Actividades a WHERE a.llavePermiso = n.llavePermiso);
DECLARE @creadas INT = @@ROWCOUNT;

INSERT INTO dbo.PTL_ActividadesRoles (codigoActividadRole, codigoActividad, codigoRole, permiso,
                                      codigoUsuarioCreacion, fechaCreacion, codigoUsuarioModificacion, fechaModificacion)
SELECT LOWER(CONVERT(NVARCHAR(36), NEWID())), a.codigoActividad, r.codigoRole, 1, NULL, @ahora, NULL, @ahora
FROM dbo.PTL_Actividades a
INNER JOIN dbo.PTL_RolesAP r ON r.codigoAplicacion = a.codigoAplicacion AND r.nombreRole = N'ROLE_ADMINISTRADOR'
WHERE a.llavePermiso IN (SELECT llavePermiso FROM @nuevas) AND a.estadoActividad = 1
  AND NOT EXISTS (SELECT 1 FROM dbo.PTL_ActividadesRoles ar WHERE ar.codigoActividad = a.codigoActividad AND ar.codigoRole = r.codigoRole);
DECLARE @asignadas INT = @@ROWCOUNT;

-- Rol de consulta para el Ministerio: mismo tipo y suite que el ADMINISTRADOR de Porttos; sin actividades (solo ve lo que su rol permita)
INSERT INTO dbo.PTL_RolesAP (codigoRole, codigoTipoRole, codigoAplicacion, codigoSuite, nombreRole, descripcionRole, estadoRole,
                             codigoUsuarioCreacion, fechaCreacion, codigoUsuarioModificacion, fechaModificacion)
SELECT TOP (1) N'6f2c9e14-8b3a-4d57-9e21-0c7a5b3d8f46', r.codigoTipoRole, r.codigoAplicacion, r.codigoSuite, N'ROLE_MINISTERIO',
       N'066 · Consulta del informe de impacto de Porttos (Ministerio)', 1, NULL, @ahora, NULL, @ahora
FROM dbo.PTL_RolesAP r
WHERE r.codigoAplicacion = @porttos AND r.nombreRole = N'ROLE_ADMINISTRADOR'
  AND NOT EXISTS (SELECT 1 FROM dbo.PTL_RolesAP x WHERE x.codigoAplicacion = @porttos AND x.nombreRole = N'ROLE_MINISTERIO');
DECLARE @roles INT = @@ROWCOUNT;

COMMIT TRANSACTION;

PRINT CONCAT('Actividades creadas: ', @creadas, ' · asignadas al ADMINISTRADOR de Porttos: ', @asignadas, ' · rol ROLE_MINISTERIO creado: ', @roles);
