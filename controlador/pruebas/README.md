# Pruebas del controlador

347 comprobaciones automáticas de la API, del correo y los PDF, de las cuentas de cliente, de `npm run crear-admin` y de la instalación en un hosting. Conviene pasarlas antes de subir un cambio en `controlador/` o en `modelo/`.

## Cómo pasarlas

Hace falta MySQL arrancado en XAMPP y Node.js 22 o posterior (solo se han probado con la 26).

```powershell
cd controlador
npm install
npm test
```

Tardan alrededor de un minuto. Al final debe salir `347 comprobaciones, 0 fallos`. Cada fallo aparece marcado con `MAL`, junto con lo que ha respondido el servidor.

Para pasar solo una parte: `npm test -- api`, `npm test -- cuentas`, `npm test -- admin` o `npm test -- hosting`.

## Qué tocan

- Crean bases `monfergra_pruebas_…` a partir de `modelo/` y de los datos ficticios de `controlador/bd/`, y las borran al terminar.
- Las fotos, los PDF y los correos de las pruebas van a una carpeta temporal.
- No tocan la base `monfergra` ni `controlador/subidas/`, y no dependen de tu `.env`.
- Crean su propio administrador con una contraseña aleatoria en cada pasada, que no se guarda en ningún sitio.
- El servidor y `crear-admin` corren con un usuario de la base creado para la ocasión (`monfergra_pruebas_app`), que solo puede `SELECT`, `INSERT`, `UPDATE` y `DELETE` en bases `monfergra_pruebas_…`. Así cada prueba comprueba también que la web no necesita más permisos, como pide el informe de hosting. Se borra al terminar. Si el usuario de las pruebas no puede crear usuarios, siguen con el que crea las bases y lo dicen al empezar; `PRUEBAS_APP_USUARIO` y `PRUEBAS_APP_CLAVE` indican otro ya creado.
- Arrancan su propio servidor en el puerto 3111, así que puedes tener el tuyo abierto. El servidor de correo falso que usan escucha en un puerto libre al azar.

## Si no arrancan

- **No puedo conectar con MariaDB.** Arranca MySQL en XAMPP. Las pruebas entran como `root` sin contraseña, porque tienen que crear y borrar bases (`monfergra_app` no puede). Si en tu equipo es distinto:

  ```powershell
  $env:PRUEBAS_BD_USUARIO = 'root'; $env:PRUEBAS_BD_CLAVE = 'tu_clave'; npm test
  ```

  También se pueden cambiar `PRUEBAS_BD_HOST` y `PRUEBAS_BD_PUERTO`.
- **El puerto 3111 está ocupado.** `$env:PRUEBAS_PUERTO = '3222'; npm test`
- **Las has cortado con Ctrl+C.** Puede quedar una base `monfergra_pruebas_…` y el usuario `monfergra_pruebas_app`; bórralos desde phpMyAdmin (la próxima pasada borra el usuario sola).
- **«Por seguridad no lo ejecuto».** Un guion SQL nombra otra base (por ejemplo `mydb`). Hay que corregir el guion.

## Qué cubren

| Archivo | Contenido |
|---|---|
| `api.js` | Recorrido completo, fotos, sesiones, cabeceras, peticiones mal formadas, teléfono, bloqueo del acceso, límites de envío, doble envío y doble cobro, arranque y modo producción |
| `cuentas_y_documentos.js` | Contacto de cada solicitud y varios pedidos por sesión, facturas y citas en PDF (contenido, permisos, regeneración y descargas simultáneas), correo en archivo y por SMTP (servidor falso, cifrado, fallos), la herramienta `npm run probar-correo` (entrega, PDF de ejemplo, contraseña que no se escribe, consejos ante cada fallo), el aviso de arranque en producción si el correo no está en modo `smtp`, PDF largos y textos difíciles, registro, acceso y «Mi área» de los clientes, rechazar y completar solicitudes, suma del histórico de pagos, base desactualizada, pagos de demostración, `PORT` y cabeceras de seguridad |
| `crear_admin.js` | Alta del administrador y cambio de contraseña |
| `hosting.js` | La estructura para hosting (`modelo/monfergra_hosting.sql`, sin nombre de base y al día con sus originales), los servicios (`bd/servicios_produccion.sql`, con sus marcadores de importe), el administrador sin consola (`crear-admin --sql`) y un recorrido completo del servidor en producción contra una base con otro nombre, con el usuario de permisos mínimos y una carpeta de subidas que no existía |
| `todas.js`, `arnes.js`, `consola_falsa.js` | Lanzador y utilidades |

No cubren las pantallas de `vista/` ni el servidor real (el HTTPS y el proxy se imitan con cabeceras). Tampoco se han probado en MySQL 8 ni en un hosting real: la estructura para hosting solo se ha importado en MariaDB 10.4. No se ha probado el envío con un servidor de correo real: el cifrado se comprobó a mano con un certificado de prueba. Las comprobaciones de envíos simultáneos dependen de los tiempos: que pasen una vez no demuestra que no pueda ocurrir.
