# Pruebas del controlador

Comprobaciones automáticas del controlador y de la base v2. Conviene pasarlas antes de subir cambios en `controlador/` o `modelo/`.

## Cómo pasarlas

Hace falta MySQL arrancado en XAMPP y Node.js 22.2 o posterior (lo pide `package.json`; solo se han probado con la 26).

```powershell
cd controlador
npm install
npm test
```

El 15/12 tardaron aproximadamente 1 min 28 s en el equipo de Marcos. El resultado de esa versión fue `606 comprobaciones, 0 fallos`. Cada fallo se marca con `MAL`. El proceso termina solo. El 16/12, tras los arreglos de conservación, dieron `647 comprobaciones, 0 fallos`.

Para pasar solo una parte: `npm test -- api`, `npm test -- cuentas`, `npm test -- admin`, `npm test -- hosting` o `npm test -- arreglos`. Dentro de `arreglos` y de `cuentas`, `$env:PRUEBAS_PARTES = 'fechasDeCitas'; npm test -- arreglos` pasa solo esa parte (los nombres son los de las funciones de `arreglos.js` o `cuentas_y_documentos.js`, separados por comas); después, `Remove-Item Env:PRUEBAS_PARTES`. En `cuentas`, `arranqueYConfiguracion` prepara su propia v1 temporal.

## Qué tocan

- Crean bases `monfergra_pruebas_…` a partir de `modelo/` y de los datos ficticios de `controlador/bd/`, y las borran al terminar.
- Las pruebas leen los PDF en Windows-1252 sin depender del `TextDecoder` de Node.
- Las fotos, los PDF y los correos de las pruebas van a una carpeta temporal.
- No tocan la base `monfergra` ni `controlador/subidas/`, y no dependen de tu `.env`.
- Crean su propio administrador con una contraseña aleatoria en cada pasada, que no se guarda en ningún sitio.
- El servidor y `crear-admin` corren con un usuario de la base creado para la ocasión (`monfergra_pruebas_app`), que solo puede `SELECT`, `INSERT`, `UPDATE` y `DELETE` en bases `monfergra_pruebas_…`. Así cada prueba comprueba también que la web no necesita más permisos, como pide el informe de hosting. Se borra al terminar. Si el usuario de las pruebas no puede crear usuarios, siguen con el que crea las bases y lo dicen al empezar; `PRUEBAS_APP_USUARIO` y `PRUEBAS_APP_CLAVE` indican otro ya creado. La prueba `restriccionesV2` exige que el arnés haya creado el usuario de permisos mínimos. Si falta, marca un fallo.
- Arrancan su propio servidor en el puerto 3111, así que puedes tener el tuyo abierto; la prueba de dos procesos de `arreglos.js` arranca otro en el 3112. El servidor de correo falso que usan escucha en un puerto libre al azar.
- Si `TZ` no dice otra zona, usan la de la web (`Europe/Madrid`), para que las fechas de las pruebas no dependan del equipo.

## Si no arrancan

- **No puedo conectar con MariaDB.** Arranca MySQL en XAMPP. Las pruebas entran como `root` sin contraseña, porque tienen que crear y borrar bases (`monfergra_app` no puede). Si en tu equipo es distinto:

  ```powershell
  $env:PRUEBAS_BD_USUARIO = 'root'; $env:PRUEBAS_BD_CLAVE = 'tu_clave'; npm test
  ```

  También se pueden cambiar `PRUEBAS_BD_HOST` y `PRUEBAS_BD_PUERTO`.
- **El puerto 3111 está ocupado.** `$env:PRUEBAS_PUERTO = '3222'; npm test` (la prueba de dos procesos usa el siguiente, aquí el 3223).
- **Las has cortado con Ctrl+C.** Puede quedar una base `monfergra_pruebas_…` y el usuario `monfergra_pruebas_app`; bórralos desde phpMyAdmin (la próxima pasada borra el usuario sola).
- **«Por seguridad no lo ejecuto».** Un guion SQL nombra otra base (por ejemplo `mydb`). Hay que corregir el guion.

## Qué cubren

| Archivo | Contenido |
|---|---|
| `api.js` | Recorrido completo, fotos, sesiones, cabeceras, peticiones mal formadas, teléfono, bloqueo del acceso, límites de envío, doble envío y doble cobro, arranque y modo producción. Conservación del descuento tras editar la oferta. Actividad de ofertas, obras, contactos y pagos rechazados |
| `cuentas_y_documentos.js` | Registro, acceso, «Mi área», pedidos y facturación. PDF, permisos, descargas y correo por archivo o SMTP falso. Prueba de `--sql --correo`, error SMTP, documento borrado durante el envío y envío aislado sin base. Arranque en desarrollo y producción, migración de la v1 con datos a otra base, totales y líneas cobradas, justificante, segunda importación sin cambios, pagos de demostración, puerto y cabeceras |
| `crear_admin.js` | Alta y cambio de contraseña. Un correo ajeno no permite crear otra cuenta ni cambiar la de otro administrador |
| `hosting.js` | La estructura para hosting (`modelo/monfergra_hosting.sql`, sin nombre de base y al día con sus originales), los servicios (`bd/servicios_produccion.sql`, con sus marcadores de importe), el administrador sin consola (`crear-admin --sql`) y un recorrido completo del servidor en producción contra una base con otro nombre, con el usuario de permisos mínimos y una carpeta de subidas que no existía. Verifica que `migrar_a_v2.sql` coincide con sus piezas y no selecciona una base |
| `arreglos.js` | Pagos y rechazos, importes, condiciones, citas, sesiones, topes, privacidad, fotos, chat, concurrencia, cifrado de correo y PDF. Comprueba fechas, responsables, actividad sin datos personales, administrador inactivo, encuestas, pago simulado y cancelación a los siete días. Series por tipo y año, facturas simultáneas y envío aunque falte la tabla de registro. Con permisos mínimos prueba los `CHECK` de puntuación, pago y desglose |
| `arreglos.js` · 16/12 | `devoluciones` prueba permisos, errores, doble petición, actividad, CHECK, privacidad y justificante intacto. `conservacion` comprueba plazos, archivos y recuentos tras dos arranques. `numeroAnulado` fuerza un fallo al guardar y comprueba la serie y el IVA. `actualizarDevoluciones` prueba el aviso del servidor y dos importaciones sobre una v2 anterior. |
| `cuentas_y_documentos.js` · 16/12 | Total con IVA incluido y dos casos de `/auth/yo` sin correo en la respuesta 401, antes de entrar y después de salir del panel. |
| `cuentas_y_documentos.js` · 18/12 | `cuentasDeCliente` comprueba la persona de contacto en GET y PUT, el valor inicial nulo, los 100 y 101 caracteres, los objetos inválidos, los espacios exteriores y el borrado. `arranqueYConfiguracion` comprueba que la v1 pide la migración y que las cuentas migradas quedan sin persona de contacto. |
| `arreglos.js` · 18/12 | `actualizarContacto` comprueba el aviso cuando falta solo la persona de contacto o también las devoluciones, el bloqueo en producción, la posición y el tipo de la columna, la conservación de las cuentas, el rechazo de la segunda importación y el arranque posterior. |
| `mutaciones.js` | 119 cambios deliberados en una copia temporal, incluidos los de migración, cobro, actividad, correo y restricciones SQL |
| `todas.js`, `arnes.js`, `consola_falsa.js` | Lanzador y utilidades |

## Mutaciones

`npm run mutaciones` estropea a propósito, una cada vez, 119 reglas en una copia temporal del proyecto y pasa la parte de las pruebas que debería notarlo. Si una regla estropeada pasa todas las comprobaciones («SOBREVIVE»), a esa regla le falta una prueba, y el guion termina con código 1.

- Antes pasa las mismas partes sin estropear nada; si eso ya falla, se para.
- `npm run mutaciones -- --lista` enseña las 119 sin pasar nada, y `npm run mutaciones -- C3a,M4b` pasa solo esas.
- S18a a S18f comprueban que se detectan la omisión del contacto en el perfil, la pérdida al guardar, la falta del límite de longitud, la ausencia del requisito al arrancar, un aviso incompleto y la falta del control de segunda importación.
- El 16/12 se añadieron R1 a R11 para las devoluciones, los plazos, el borrado de archivos, el IVA, la anulación y la limpieza inicial. Con R12 y R13, el 16/12 se cazaron **108 de 108**.
- En `conservacion`, R12 deja que una solicitud pendiente impida borrar un pedido cancelado por impago y R13 borra `documento.anular` al año en vez de conservarlo seis años.
- El 15/12 se adaptaron 17 de las 82 anteriores y se añadieron 13 (`V2a` a `V2m`). Incluyen fechas y cobros, series, datos personales, correo, acceso, simulación y desglose. Las tres últimas quitan un `CHECK` cada una de la copia de `modelo/monfergra.sql`. Otras modifican la copia de `modelo/migrar_a_v2.sql`.
- No toca tus archivos: copia `controlador/` (sin `node_modules`, `subidas` ni `.env`), `modelo/` y `vista/` a la carpeta temporal del sistema y la borra al terminar. Los registros de cada pasada quedan en la carpeta `monfergra-mutaciones` de esa carpeta temporal.
- Usa los puertos 3113 y 3114. Necesita MySQL arrancado y **no se puede pasar a la vez que `npm test`**, porque comparten el usuario de pruebas de la base.
- El 15/12 se cazaron **95 de 95 mutaciones en 10 min 10 s**.
- El 18/12 se cazaron **119 de 119 en 12 min 21 s**.

No cubren las pantallas de `vista/` ni el servidor real (el HTTPS y el proxy se imitan con cabeceras). Tampoco se han probado en MySQL 8 ni en un hosting real: la estructura para hosting solo se ha importado en MariaDB 10.4. No se ha probado el envío con un servidor de correo real: el cifrado se comprobó a mano con un certificado de prueba. Las comprobaciones de envíos simultáneos dependen de los tiempos: que pasen una vez no demuestra que no pueda ocurrir.
