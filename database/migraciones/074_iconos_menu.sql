/*
  PLATAFORMA · Migración 074 · Íconos de las carpetas raíz del menú lateral (CC-347, pedido del usuario 2026-12-04).
  Las carpetas raíz del menú (PTL_ModulosAP con codigoPadre = '0') tenían el ícono por defecto (feather icon-target) o ninguno.
  Qué hace (idempotente; no borra nada): pone un ícono que representa a cada una, SOLO si hoy tiene el de por defecto o está vacío
  (si alguien ya le puso uno en Aplicaciones › Módulos, se respeta):
    Porttos · Administración:  Configuración → feather icon-settings · Infraestructura → feather icon-anchor
    Porttos · Tablero Control: Panel Control → feather icon-sliders
    Plataforma · Administración: Tickets → feather icon-life-buoy
    Sistemas · Administración: Cargos → feather icon-award · Funcionarios → feather icon-user-check · Procesos → feather icon-git-branch
  Por código de módulo (los nombres tienen acentos). Con sqlcmd usar -f 65001.
  Reversa: UPDATE dbo.PTL_ModulosAP SET icon = <valor anterior> WHERE codigoUsuarioModificacion = N'MIGRACION_074';
           (los valores anteriores están en _respaldos/2026-12-04_menu-iconos/PTL_ModulosAP_raiz_antes.txt)
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @base sysname = DB_NAME();
IF @base <> N'plataformaBD'
BEGIN
  RAISERROR('Este script debe ejecutarse sobre plataformaBD y estás en %s. Cambia la base activa (USE plataformaBD).', 16, 1, @base);
  RETURN;
END

DECLARE @ahora NVARCHAR(100) = CONVERT(NVARCHAR(30), SYSUTCDATETIME(), 127) + N'Z';
DECLARE @iconos TABLE (codigoModulo NVARCHAR(200) COLLATE DATABASE_DEFAULT PRIMARY KEY, icon NVARCHAR(200) COLLATE DATABASE_DEFAULT);
INSERT INTO @iconos (codigoModulo, icon) VALUES
  (N'733e3cfb-db6e-4eba-baa3-456d18c62h4g', N'feather icon-settings'),     -- Configuración (Porttos)
  (N'733e3cfb-db6e-4eba-baa3-456d18c62xg5', N'feather icon-anchor'),       -- Infraestructura (Porttos)
  (N'914274bc-7dd5-403f-96ec-9d3065c5e8fc', N'feather icon-sliders'),      -- Panel Control (Porttos)
  (N'faa49b2c-46b6-43e4-8915-9fda534b090d', N'feather icon-life-buoy'),    -- Tickets (Plataforma)
  (N'83d35c32-aae1-40a2-a667-5422450c6dde', N'feather icon-award'),        -- Cargos (Sistemas)
  (N'caafcfa7-3543-433b-a863-26c4d5fb1ad3', N'feather icon-user-check'),   -- Funcionarios (Sistemas)
  (N'de526d90-62c5-4740-aa67-eb8a29bbbfe6', N'feather icon-git-branch');   -- Procesos (Sistemas)

BEGIN TRAN;
  UPDATE m SET m.icon = i.icon, m.codigoUsuarioModificacion = N'MIGRACION_074', m.fechaModificacion = @ahora
  FROM dbo.PTL_ModulosAP m
  JOIN @iconos i ON i.codigoModulo = m.codigoModulo
  WHERE ISNULL(LTRIM(RTRIM(m.icon)), N'') IN (N'', N'feather icon-target');
  PRINT CONCAT(N'✔ Íconos puestos: ', @@ROWCOUNT, N' (los que ya tenían uno propio no se tocan)');
COMMIT;
