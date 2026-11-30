/*
  PORTTOS · Migración 065 · Ajustes de los pronósticos de prevención: horizonte confiable (CC-327; fase 5, último paso;
  usuario 2026-11-27: «Horizonte confiable»)
  Con la precisión medida (064), Porttos propone por puerto y frente hasta cuántas horas de anticipación su pronóstico puede marcar
  «crítico» (24, 12 o 3 h). Más allá, el riesgo sale como «posible». El administrador de la IA (ACT_IA_ADMIN, ya existe) aprueba o
  descarta la propuesta; aprobada queda VIGENTE y reemplaza a la anterior; se puede retirar (vuelve a 24 h). Nada cambia solo.
  Qué hace (idempotente; no borra nada):
    1. TCL_AjustesPronostico con índice por puerto, frente y estado.
  Requiere solo la base plataformaBD. Va antes del API con la tarea «precision-ajustes» (sin ella no propone y el cuello de botella
  usa 24 h en todos los frentes, como antes).
  Reversa: la tabla no estorba; para volver a 24 h, poner estado = 'RETIRADO' a los VIGENTE.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @base sysname = DB_NAME();
IF @base <> N'plataformaBD'
BEGIN
  RAISERROR('Este script debe ejecutarse sobre plataformaBD y estás en %s. Cambia la base activa (USE plataformaBD).', 16, 1, @base);
  RETURN;
END

IF OBJECT_ID(N'dbo.TCL_AjustesPronostico', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.TCL_AjustesPronostico (
    id              INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_TCL_AjustesPronostico PRIMARY KEY,
    id_puerto       NVARCHAR(50)   NOT NULL,
    frente          NVARCHAR(20)   NOT NULL,     -- MUELLES | NODOS | GATE | OPERACIONES | GNL
    parametro       NVARCHAR(40)   NOT NULL CONSTRAINT DF_TCL_AjustesPronostico_Parametro DEFAULT (N'HORIZONTE_CONFIABLE_H'),
    valor           FLOAT          NOT NULL,     -- horas: 24 | 12 | 3
    valor_anterior  FLOAT          NULL,
    estado          NVARCHAR(12)   NOT NULL,     -- PROPUESTO | VIGENTE | DESCARTADO | REEMPLAZADO | RETIRADO
    motivo          NVARCHAR(2000) NULL,         -- JSON: días medidos, acierto y juzgados por anticipación
    simulado        BIT            NOT NULL CONSTRAINT DF_TCL_AjustesPronostico_Simulado DEFAULT (0),
    propuesto_en    NVARCHAR(30)   NOT NULL,     -- ISO UTC
    decidido_por    NVARCHAR(200)  NULL,
    decidido_en     NVARCHAR(30)   NULL,
    nota            NVARCHAR(500)  NULL
  );
  CREATE INDEX IX_TCL_AjustesPronostico_Puerto ON dbo.TCL_AjustesPronostico (id_puerto, frente, estado)
    INCLUDE (parametro, valor, propuesto_en);
  PRINT N'✔ TCL_AjustesPronostico';
END
ELSE PRINT N'TCL_AjustesPronostico ya existe';
