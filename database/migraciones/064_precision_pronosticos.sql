/*
  PORTTOS · Migración 064 · Precisión de los pronósticos de prevención (CC-323; fase 5 = Fase C de la capa de prevención;
  usuario 2026-11-27: «Adelante»)
  Cada hora se guarda una foto de lo que dicen los cinco pronósticos (muelles, patios y bodegas, gate, operaciones, GNL):
    PREVISTO  = cada riesgo del cuello de botella (entidad, nivel y hora del cruce pronosticados, con cuántas horas de anticipación);
    OBSERVADO = el nivel de cada entidad en ese momento, leído del mismo pronóstico.
  Al pasar la hora del cruce, la tarea de verificación (CC-324) compara y llena `resultado` (ACIERTO | FALSA_ALARMA | SIN_DATO |
  SE_EVITO | SE_CUMPLIO en lo previsto; NO_PREVISTO en un crítico observado que nadie anunció) y `error_h`.
  Lo simulado va con simulado = 1 (regla 12): la precisión de datos simulados se rotula SIMULADO.
  Qué hace (idempotente; no borra nada):
    1. TCL_PronosticosRiesgo con clave única (puerto, frente, entidad, clase, fecha) e índices para verificar y medir.
  Requiere solo la base plataformaBD. Va antes del API con la tarea «precision-foto» (sin ella la tarea no guarda y avisa 503).
  Reversa: la tabla no estorba; para retirarla, renombrarla.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @base sysname = DB_NAME();
IF @base <> N'plataformaBD'
BEGIN
  RAISERROR('Este script debe ejecutarse sobre plataformaBD y estás en %s. Cambia la base activa (USE plataformaBD).', 16, 1, @base);
  RETURN;
END

IF OBJECT_ID(N'dbo.TCL_PronosticosRiesgo', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.TCL_PronosticosRiesgo (
    id            BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_TCL_PronosticosRiesgo PRIMARY KEY,
    id_puerto     NVARCHAR(50)   NOT NULL,
    frente        NVARCHAR(20)   NOT NULL,     -- MUELLES | NODOS | GATE | OPERACIONES | GNL
    entidad       NVARCHAR(100)  NOT NULL,     -- terminal, nodo, operación o 'GNL' (texto; sin llave foránea, regla 26)
    nombre        NVARCHAR(200)  NULL,
    clase         NVARCHAR(10)   NOT NULL,     -- PREVISTO | OBSERVADO
    nivel         NVARCHAR(10)   NOT NULL,     -- normal | posible | atencion | critico
    fecha         NVARCHAR(30)   NOT NULL,     -- ISO UTC de la foto (inicio de la hora)
    hora_cruce    NVARCHAR(30)   NULL,         -- PREVISTO: ISO UTC de la hora pronosticada
    horizonte_h   FLOAT          NULL,         -- PREVISTO: horas de anticipación
    cifra         FLOAT          NULL,         -- % de ocupación, minutos de espera o de retraso, % de inventario
    simulado      BIT            NOT NULL CONSTRAINT DF_TCL_PronosticosRiesgo_Simulado DEFAULT (0),
    resultado     NVARCHAR(20)   NULL,         -- lo llena la verificación (CC-324)
    error_h       FLOAT          NULL,         -- ACIERTO: horas entre lo observado y lo previsto (+ = llegó después)
    evaluado_en   NVARCHAR(30)   NULL
  );
  CREATE UNIQUE INDEX UX_TCL_PronosticosRiesgo_Foto ON dbo.TCL_PronosticosRiesgo (id_puerto, frente, entidad, clase, fecha);
  CREATE INDEX IX_TCL_PronosticosRiesgo_Pendientes ON dbo.TCL_PronosticosRiesgo (clase, resultado, hora_cruce)
    INCLUDE (id_puerto, frente, entidad, nivel, fecha, horizonte_h);
  CREATE INDEX IX_TCL_PronosticosRiesgo_Puerto ON dbo.TCL_PronosticosRiesgo (id_puerto, fecha)
    INCLUDE (frente, entidad, clase, nivel, resultado, error_h, horizonte_h, simulado);
  PRINT N'✔ TCL_PronosticosRiesgo';
END
ELSE PRINT N'TCL_PronosticosRiesgo ya existe';
