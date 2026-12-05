/*
  PLATAFORMA · Migración 076 · «Inicio» repetido en el menú de la consola (CC-351, 2026-12-04; captura del usuario).
  Desde el CC-346 el menú pone primero «Inicio» con la ruta de inicio de la suite (/starter/home). La suite de Administración tenía además
  una carpeta «Inicio» con un solo hijo «Home» → /starter/home: dos entradas para la misma pantalla.
  Qué hace (idempotente; no borra nada): inactiva la carpeta y su hijo (estadoModulo = 0) si siguen activos y con esa ruta.
  Se vuelven a ver activándolos en Aplicaciones › Módulos. Por código de módulo. Con sqlcmd usar -f 65001.
  El menú sale de la sesión (navsettings): se ve el cambio al volver a iniciar sesión.
  Reversa: las filas quedan con codigoUsuarioModificacion = N'MIGRACION_076'; antes tenían estadoModulo = 1.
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

BEGIN TRAN;
  -- Hijo «Home» (/starter/home)
  UPDATE dbo.PTL_ModulosAP SET estadoModulo = 0, codigoUsuarioModificacion = N'MIGRACION_076', fechaModificacion = @ahora
  WHERE codigoModulo = N'19dbd560-5ace-4386-865a-17605dd9bca4' AND rutaModulo = N'/starter/home' AND estadoModulo = 1;
  PRINT CONCAT(N'✔ «Home» repetido inactivado: ', @@ROWCOUNT);

  -- Carpeta «Inicio» (solo si ya no le queda ningún hijo activo)
  UPDATE dbo.PTL_ModulosAP SET estadoModulo = 0, codigoUsuarioModificacion = N'MIGRACION_076', fechaModificacion = @ahora
  WHERE codigoModulo = N'61eebea8-b129-4dab-b745-350b137b676f' AND estadoModulo = 1
    AND NOT EXISTS (SELECT 1 FROM dbo.PTL_ModulosAP h WHERE h.codigoPadre = N'61eebea8-b129-4dab-b745-350b137b676f' AND h.estadoModulo = 1);
  PRINT CONCAT(N'✔ Carpeta «Inicio» repetida inactivada: ', @@ROWCOUNT);
COMMIT;
