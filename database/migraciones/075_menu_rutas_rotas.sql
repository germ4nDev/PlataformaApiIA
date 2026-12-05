/*
  PLATAFORMA · Migración 075 · Opciones del menú que llevaban a pantallas inexistentes (CC-348, revisión general 2026-12-04).
  La revisión recorrió el menú y cinco opciones daban «ruta no encontrada» (NG04002). Qué hace (idempotente; no borra nada):
    · Log Actividades: la ruta tenía un error de escritura (/logs/log-actividaes) → /logs/log-actividades.
    · Tablero Control (Porttos): /porttos/dash-board no existe → /porttos/torre-control (la Torre de Control).
    · Log Excepciones (/logs/log-excepciones), Conexiones (/administracion-bd/conexiones) y «Adiministración BD» del suscriptor
      (/suscriptor/conexiones): no hay pantalla publicada → se inactivan (estadoModulo = 0) hasta que exista; vuelven a verse
      activándolas en Aplicaciones › Módulos.
  Solo cambia la fila si sigue con la ruta rota (si alguien ya la corrigió, se respeta). Por código de módulo. Con sqlcmd usar -f 65001.
  Reversa: las filas quedan con codigoUsuarioModificacion = N'MIGRACION_075'; valores anteriores en el encabezado de cada bloque.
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
  -- Antes: /logs/log-actividaes
  UPDATE dbo.PTL_ModulosAP SET rutaModulo = N'/logs/log-actividades', codigoUsuarioModificacion = N'MIGRACION_075', fechaModificacion = @ahora
  WHERE codigoModulo = N'8efb9223-298e-4594-81dc-c13b3620e82b' AND rutaModulo = N'/logs/log-actividaes';
  PRINT CONCAT(N'✔ Log Actividades con la ruta corregida: ', @@ROWCOUNT);

  -- Antes: /porttos/dash-board
  UPDATE dbo.PTL_ModulosAP SET rutaModulo = N'/porttos/torre-control', codigoUsuarioModificacion = N'MIGRACION_075', fechaModificacion = @ahora
  WHERE codigoModulo = N'914274bc-7dd5-403f-96ec-9d3065c5u3c8' AND rutaModulo = N'/porttos/dash-board';
  PRINT CONCAT(N'✔ Tablero Control apunta a la Torre de Control: ', @@ROWCOUNT);

  -- Antes: estadoModulo = 1 en las tres
  UPDATE dbo.PTL_ModulosAP SET estadoModulo = 0, codigoUsuarioModificacion = N'MIGRACION_075', fechaModificacion = @ahora
  WHERE codigoModulo IN (N'b8d0eec4-2916-4771-b158-b166fee2a81a', N'e34adde0-6119-496c-8667-7894f9b3bb23', N'bdbe6d7f-bf78-4fa9-ba90-e357cdfc6c39')
    AND rutaModulo IN (N'/logs/log-excepciones', N'/administracion-bd/conexiones', N'/suscriptor/conexiones')
    AND estadoModulo = 1;
  PRINT CONCAT(N'✔ Opciones sin pantalla inactivadas: ', @@ROWCOUNT);
COMMIT;
