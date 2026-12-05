/*
  PORTTOS · Migración 072 · Tablero del sistema, fase 4: historia de los 12 KPI (regla 30, KPI ampliado completo).
  Los KPI del tablero del sistema son de todo Porttos, no de un puerto: no caben en TCL_SnapshotsKpi (fotos por puerto). Esta tabla
  guarda una foto de cada uno cada 15 min (job «tablero-sistema-fotos» del cron de Porttos); de ahí salen la historia de 24 h, 7 y
  30 días, la tendencia y la proyección del ampliado. Sin dato no hay fila (nada se inventa).
  Qué hace (idempotente; no borra nada):
    1. dbo.TCL_SistemaFotos (codigoKpi, periodo = cuarto de hora UTC, valor, simulado), única por KPI y periodo.
  Requiere el API con el job «tablero-sistema-fotos» y GET /api/sistema/kpi-ampliado. Con sqlcmd usar -f 65001.
  Reversa: DROP TABLE dbo.TCL_SistemaFotos;   (se pierde la historia guardada)
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @base sysname = DB_NAME();
IF @base <> N'plataformaBD'
BEGIN
  RAISERROR('Este script debe ejecutarse sobre plataformaBD y estás en %s. Cambia la base activa (USE plataformaBD).', 16, 1, @base);
  RETURN;
END

IF OBJECT_ID(N'dbo.TCL_SistemaFotos', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.TCL_SistemaFotos (
    id        BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_TCL_SistemaFotos PRIMARY KEY,
    codigoKpi NVARCHAR(80)  NOT NULL,     -- apps/porttos/utils/sistema/catalogo-sistema (sistema.*)
    periodo   DATETIME2(0)  NOT NULL,     -- cuarto de hora, UTC
    valor     FLOAT         NOT NULL,
    simulado  BIT           NOT NULL CONSTRAINT DF_TCL_SistemaFotos_simulado DEFAULT (0),
    creadoEn  DATETIME2(0)  NOT NULL CONSTRAINT DF_TCL_SistemaFotos_creadoEn DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT UQ_TCL_SistemaFotos UNIQUE (codigoKpi, periodo)
  );
  CREATE INDEX IX_TCL_SistemaFotos_Periodo ON dbo.TCL_SistemaFotos (periodo) INCLUDE (codigoKpi, valor, simulado);
  PRINT N'✔ TCL_SistemaFotos';
END
ELSE PRINT N'TCL_SistemaFotos ya existe';
