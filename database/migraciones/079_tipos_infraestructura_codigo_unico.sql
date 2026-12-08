/*
  PORTTOS · Migración 079 · Código único en los tipos de infraestructura (CC-362; usuario 2026-12-05: «Sí, corrígelo»).
  El recorrido de escrituras del 2026-12-05 creó dos tipos con el mismo codigo_tipo: ni el servicio ni la tabla lo impedían.
  El servicio ya responde 409 (CC-362); este índice lo garantiza también ante dos altas simultáneas (el API traduce la violación a 409).
  Qué hace (idempotente; no borra nada):
    1. Si hay códigos repetidos, se detiene y los lista (hay que resolverlos a mano: renombrar o retirar uno).
    2. Crea el índice único UX_TCL_TiposInfraestructura_codigo_tipo sobre codigo_tipo (la collation de la base no distingue mayúsculas).
  Reversa: DROP INDEX UX_TCL_TiposInfraestructura_codigo_tipo ON dbo.TCL_TiposInfraestructura.
  Correr con sqlcmd -f 65001 (si no, se dañan los acentos). Puede ir antes o después del API del CC-362.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @base sysname = DB_NAME();
IF @base <> N'plataformaBD'
BEGIN
  RAISERROR('Este script debe ejecutarse sobre plataformaBD y estás en %s. Cambia la base activa (USE plataformaBD).', 16, 1, @base);
  RETURN;
END
IF OBJECT_ID(N'dbo.TCL_TiposInfraestructura', N'U') IS NULL
BEGIN
  RAISERROR('No existe la tabla dbo.TCL_TiposInfraestructura.', 16, 1);
  RETURN;
END

IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.TCL_TiposInfraestructura') AND name = N'UX_TCL_TiposInfraestructura_codigo_tipo')
BEGIN
  PRINT N'079: el índice único ya existe; nada que hacer.';
  RETURN;
END

-- 1. Repetidos: se listan y se detiene (no se decide por el usuario cuál queda)
IF EXISTS (SELECT codigo_tipo FROM dbo.TCL_TiposInfraestructura GROUP BY codigo_tipo HAVING COUNT(*) > 1)
BEGIN
  SELECT codigo_tipo, COUNT(*) AS veces, STRING_AGG(CAST(id_tipo AS NVARCHAR(20)), N', ') AS ids
  FROM dbo.TCL_TiposInfraestructura GROUP BY codigo_tipo HAVING COUNT(*) > 1;
  RAISERROR('Hay códigos de tipo de infraestructura repetidos (arriba). Resuélvalos y vuelva a correr la 079.', 16, 1);
  RETURN;
END

-- 2. Índice único
CREATE UNIQUE NONCLUSTERED INDEX UX_TCL_TiposInfraestructura_codigo_tipo
  ON dbo.TCL_TiposInfraestructura (codigo_tipo);

PRINT N'079: índice único UX_TCL_TiposInfraestructura_codigo_tipo creado.';
