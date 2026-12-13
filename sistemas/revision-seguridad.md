# Revisión de seguridad antes del despliegue · MONFERGRA

Responsable: Hiba (sistemas). Primera revisión: 2/12/2026 sobre `5af52a8`. **Actualizada el 13/12/2026** sobre el estado de `main` (último commit del controlador: `9ca5da4`, 13/12). Solo lectura: no he modificado código; el estado de cada punto sale del código y de los informes de Marcos, Juan y las auditorías del repositorio.

## Elementos de seguridad de la web (la hoja pide al menos 5)

| # | Elemento | Dónde | Cómo se enseña en la defensa |
| --- | --- | --- | --- |
| 1 | Contraseñas cifradas con bcrypt (administrador y clientes) | `modelos/`, `herramientas/crear_admin.js` | En phpMyAdmin, la columna `contrasena_hash` no muestra la contraseña |
| 2 | Roles y permisos: `/api/admin/*` solo para administradores | `middleware/permisos.js` | Sin sesión: 401 «Debes iniciar sesión»; con otro rol: 403 «No tienes permiso para esto» |
| 3 | Freno de fuerza bruta en el acceso | `middleware/limite.js` | Sexto intento fallido: 429 «Demasiados intentos. Espera 15 minutos.» |
| 4 | Mensaje de error genérico al entrar | `authControlador.js` | 401 «Usuario o contraseña incorrectos.» (no dice cuál falló) |
| 5 | Consultas SQL con parámetros (sin inyección SQL) | `modelos/` | Revisión del código |
| 6 | Validación en el servidor de todos los formularios | `validadores/` | Error 400 con un mensaje por campo aunque se salte la vista |
| 7 | Sesiones seguras: cookie `HttpOnly`, `SameSite=Lax`, `Secure` con HTTPS, sesión nueva al entrar, caducidad y guardadas en la base | `servidor.js`, `almacen/sesiones.js` | Herramientas del navegador → cookie `connect.sid` |
| 8 | Cabeceras de seguridad (CSP, HSTS) y envíos solo desde la propia web | `servidor.js`, `middleware/origen.js` | Envío desde otra web: 403 «Petición rechazada: no se ha enviado desde esta web.» |
| 9 | Fotos validadas por su firma real, con tamaño máximo y sin metadatos (GPS) | `almacen/fotos.js`, `middleware/subida.js` | Un `.png` falso se rechaza |
| 10 | Documentos y pedidos solo para su dueño | `documentoControlador.js` | Pedido o PDF ajeno: 404 |
| 11 | Usuario de la base con permisos mínimos (`SELECT, INSERT, UPDATE, DELETE`) | `pruebas/` y despliegue | `npm test` corre el servidor con ese usuario |
| 12 | Secretos fuera de Git (`.env`) y configuración de producción obligatoria | `.gitignore`, `servidor.js` | `git status` nunca muestra `.env`; sin secreto propio el servidor no arranca en producción |

## Estado de los puntos de la primera revisión

| # | Hallazgo (2/12) | Estado a 13/12 | Cómo se ha resuelto o qué falta | Responsable |
| --- | --- | --- | --- | --- |
| 1 | Contraseña del administrador de prueba en claro en `semilla_admin_local.sql` | **Resuelto** | Se quitó la semilla (`0ce26bd`). El administrador se crea con `npm run crear-admin`. La contraseña sigue en el historial de Git, así que el servidor **no arranca en producción** si algún administrador la usa | Marcos |
| 2 | Usuario de la base con `GRANT ALL` | **Parcial** | `GRANT ALL` solo en `usuario_local.sql` (desarrollo). `npm test` comprueba que la web funciona con solo `SELECT, INSERT, UPDATE, DELETE`. Falta crear ese usuario en el hosting | Hiba (despliegue) |
| 3 | Secreto de sesión de ejemplo | **Resuelto** | En producción es obligatorio un `SESION_SECRETO` propio de 32 caracteres o más | Marcos |
| 4 | Cookie sin `secure` | **Resuelto** | `Secure` automática con HTTPS (con `PROXY` si hay proxy delante) | Marcos |
| 5 | Sesiones en memoria | **Resuelto** | Tabla `sesion` (`modelo/sesiones.sql`); sobreviven a un reinicio | Marcos |
| 6 | Pasarela simulada | **Resuelto en código** | En producción el pago responde 501 salvo `PASARELA_DEMO=si` (demostración, sin cobro). Configurarlo en el hosting | Hiba (despliegue) |
| 7 | Sin cabeceras de seguridad | **Resuelto** | CSP `default-src 'self'`, HSTS con HTTPS y bloqueo de envíos desde otras webs | Marcos |
| 8 | Fotos y PDF fuera de Git sin copia | **Pendiente (hosting)** | Copia de la base y de la carpeta de subidas; `CARPETA_SUBIDAS` fuera del código si el hosting la reemplaza al desplegar | Hiba |
| 9 | `root` de MariaDB sin contraseña en XAMPP | **Solo local** | Aceptable en desarrollo. En el hosting la web usa solo el usuario de permisos mínimos que da el panel | Hiba |
| 10 | `trust proxy` (señalado en la revisión del 2/12 del equipo) | **Resuelto** | Variable `PROXY` (número de saltos). Solo se pone si hay un proxy delante: si no, cualquiera podría falsear su IP | Marcos; Hiba la configura |

## Nuevos puntos para el despliegue

| # | Punto | Qué hacer | Responsable |
| --- | --- | --- | --- |
| 11 | Un solo proceso de Node | Los frenos, el doble envío y la numeración de PDF viven en memoria: nada de modo clúster ni varias copias | Hiba |
| 12 | Hora de España | `TZ=Europe/Madrid` (valor por defecto) | Hiba |
| 13 | Correo real | `CORREO_MODO=smtp` con la cuenta del dominio y `npm run probar-correo` | Hiba y Marcos |
| 14 | El registro revela si un correo ya tiene cuenta | Limitación aceptada por el equipo y frenada a 5 registros por equipo y hora | Equipo (anotado) |
| 15 | Datos legales y de empresa | NIF, dirección y textos legales en `EMPRESA_*` y en la política de privacidad | Cliente y Juan |

## Pruebas

Las pruebas del servidor de mi lista están cubiertas por `npm test` (`controlador/pruebas/`): 401 sin sesión, cierre de sesión, 409 al confirmar dos veces, 429 al sexto intento y pago en producción. Resultado registrado por Marcos el 13/12: 464 comprobaciones y 0 fallos; la reauditoría independiente del 12/12 obtuvo 347 de 347.

- [x] Sin sesión, `GET /api/admin/solicitudes` devuelve 401 (cubierto por `npm test`).
- [x] Confirmar dos veces la misma solicitud devuelve 409 (cubierto por `npm test`).
- [x] Seis intentos de acceso fallidos devuelven 429 (cubierto por `npm test`).
- [x] `.env` ignorado por Git (`git check-ignore`, comprobado el 2/12).
- [x] `npm test` en mi equipo (13/12, Windows, Node 26.13.1, MariaDB 10.4.32): **463 comprobaciones superadas y 1 fallo**. El fallo es «facturaConDosProcesos», la prueba que arranca un segundo servidor en el puerto 3112 para generar la misma factura desde dos procesos: la conexión se cortó (`TypeError: terminated`). El propio README de las pruebas avisa de que las comprobaciones simultáneas dependen de los tiempos del equipo, y el resto de pruebas de seguridad (401, 403, 409, 429, pago en producción, envíos desde otra web) pasan. Pendiente de revisar con Marcos.
- [ ] En el hosting: HTTPS, cookie `Secure`, cabeceras, pago 501 o demostración, copia de seguridad restaurada.
