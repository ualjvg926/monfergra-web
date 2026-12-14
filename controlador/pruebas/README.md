# Pruebas del controlador

532 comprobaciones automáticas de la API, del correo y los PDF, de las cuentas de cliente, de `npm run crear-admin`, de la instalación en un hosting, de los arreglos de la revisión del 10/12 y de los cambios del modelo del 14/12. Conviene pasarlas antes de subir un cambio en `controlador/` o en `modelo/`.

## Cómo pasarlas

Hace falta MySQL arrancado en XAMPP y Node.js 22.2 o posterior (lo pide `package.json`; solo se han probado con la 26).

```powershell
cd controlador
npm install
npm test
```

En el equipo de Marcos tardan menos de un minuto. Al final debe salir `532 comprobaciones, 0 fallos`. Cada fallo aparece marcado con `MAL`, junto con lo que ha respondido el servidor.

Para pasar solo una parte: `npm test -- api`, `npm test -- cuentas`, `npm test -- admin`, `npm test -- hosting` o `npm test -- arreglos`. Dentro de `arreglos` y de `cuentas`, `$env:PRUEBAS_PARTES = 'fechasDeCitas'; npm test -- arreglos` pasa solo esa parte (los nombres son los de las funciones de `arreglos.js` o `cuentas_y_documentos.js`, separados por comas); después, `Remove-Item Env:PRUEBAS_PARTES`. En `cuentas`, `arranqueYConfiguracion` necesita una parte anterior que deje pedidos, por ejemplo `facturacionEnElPedido,arranqueYConfiguracion`.

## Qué tocan

- Crean bases `monfergra_pruebas_…` a partir de `modelo/` y de los datos ficticios de `controlador/bd/`, y las borran al terminar.
- Las pruebas leen los PDF en Windows-1252 sin depender del `TextDecoder` de Node.
- Las fotos, los PDF y los correos de las pruebas van a una carpeta temporal.
- No tocan la base `monfergra` ni `controlador/subidas/`, y no dependen de tu `.env`.
- Crean su propio administrador con una contraseña aleatoria en cada pasada, que no se guarda en ningún sitio.
- El servidor y `crear-admin` corren con un usuario de la base creado para la ocasión (`monfergra_pruebas_app`), que solo puede `SELECT`, `INSERT`, `UPDATE` y `DELETE` en bases `monfergra_pruebas_…`. Así cada prueba comprueba también que la web no necesita más permisos, como pide el informe de hosting. Se borra al terminar. Si el usuario de las pruebas no puede crear usuarios, siguen con el que crea las bases y lo dicen al empezar; `PRUEBAS_APP_USUARIO` y `PRUEBAS_APP_CLAVE` indican otro ya creado.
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
| `api.js` | Recorrido completo, fotos, sesiones, cabeceras, peticiones mal formadas, teléfono, bloqueo del acceso, límites de envío, doble envío y doble cobro, arranque y modo producción |
| `cuentas_y_documentos.js` | Contacto de cada solicitud y varios pedidos por sesión, facturas y citas en PDF (contenido, permisos, regeneración y descargas simultáneas), correo en archivo y por SMTP (servidor falso, cifrado, fallos), la herramienta `npm run probar-correo` (entrega, PDF de ejemplo, contraseña que no se escribe, consejos ante cada fallo), el aviso de arranque en producción si el correo no está en modo `smtp`, PDF largos y textos difíciles, registro, acceso y «Mi área» de los clientes, rechazar y completar solicitudes, suma del histórico de pagos, datos de facturación de cada pedido (justificante, correo, perfil del cliente, panel e histórico de pagos) y fechas de aceptación (C4 e I4), base desactualizada (aviso de qué falta y qué script importar, `actualizar_09-12.sql` y `actualizar_14-12.sql` importados dos veces, sin perder datos), pagos de demostración, `PORT` y cabeceras de seguridad |
| `crear_admin.js` | Alta del administrador y cambio de contraseña |
| `hosting.js` | La estructura para hosting (`modelo/monfergra_hosting.sql`, sin nombre de base y al día con sus originales), los servicios (`bd/servicios_produccion.sql`, con sus marcadores de importe), el administrador sin consola (`crear-admin --sql`) y un recorrido completo del servidor en producción contra una base con otro nombre, con el usuario de permisos mínimos y una carpeta de subidas que no existía |
| `arreglos.js` | Importe confirmado, justificantes tras rechazos, descuentos que redondean a cero, condiciones obligatorias y los arreglos del 12/12, con una parte por hallazgo de la revisión: topes de acceso de clientes (por equipo y por cuenta), cambio de contraseña (tope y cierre de las demás sesiones), caducidad de las sesiones, sesión nueva al entrar, pagos y confirmaciones (importe del pedido, una sola confirmación), topes de pedidos y pagos, subidas de fotos (las rechazadas cuentan, dos a la vez), privacidad y condiciones, nota media solo con las valoraciones publicadas, fechas de las citas (pasadas, de hoy, a más de un año y, en el modelo, después de 2038 y sin depender de la zona horaria), ofertas e importes (100 %, descuentos, redondeo, 0,00 €), chat al entrar, altas simultáneas en el carrito, pedidos sin pagar (marcados, 409 y cancelación a los 7 días con sus fotos), fotos sin metadatos, envíos desde otras webs, factura con dos procesos (y las claves únicas de `documento`), administrador con la contraseña de la antigua semilla, buscadores con `%` y `_`, registros sin datos personales, zona horaria, correo, PDF y `.env.ejemplo` |
| `mutaciones.js` | Comprueba las propias pruebas (ver «Mutaciones») |
| `todas.js`, `arnes.js`, `consola_falsa.js` | Lanzador y utilidades |

## Mutaciones

`npm run mutaciones` estropea a propósito, una cada vez, 82 reglas en una copia temporal del proyecto y pasa la parte de las pruebas que debería notarlo. Si una regla estropeada pasa todas las comprobaciones («SOBREVIVE»), a esa regla le falta una prueba, y el guion termina con código 1.

- Antes pasa las mismas partes sin estropear nada; si eso ya falla, se para.
- `npm run mutaciones -- --lista` enseña las 82 sin pasar nada, y `npm run mutaciones -- C3a,M4b` pasa solo esas.
- Las del 14/12 también estropean el modelo (`modelo/monfergra.sql` y `actualizar_14-12.sql`) en la copia.
- No toca tus archivos: copia `controlador/` (sin `node_modules`, `subidas` ni `.env`), `modelo/` y `vista/` a la carpeta temporal del sistema y la borra al terminar. Los registros de cada pasada quedan en la carpeta `monfergra-mutaciones` de esa carpeta temporal.
- Usa los puertos 3113 y 3114. Necesita MySQL arrancado y **no se puede pasar a la vez que `npm test`**, porque comparten el usuario de pruebas de la base.
- Con las 82 tarda unos 9 minutos.

No cubren las pantallas de `vista/` ni el servidor real (el HTTPS y el proxy se imitan con cabeceras). Tampoco se han probado en MySQL 8 ni en un hosting real: la estructura para hosting solo se ha importado en MariaDB 10.4. No se ha probado el envío con un servidor de correo real: el cifrado se comprobó a mano con un certificado de prueba. Las comprobaciones de envíos simultáneos dependen de los tiempos: que pasen una vez no demuestra que no pueda ocurrir.
