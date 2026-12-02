# Revisión de seguridad antes del despliegue · MONFERGRA

Responsable: Hiba (sistemas). Primera revisión: 2/12/2026, sobre el commit `5af52a8` (26/11). Solo lectura: ningún archivo de código se ha modificado.

## Lo que ya está bien

- Contraseñas del administrador con hash bcrypt; nunca en claro en la base.
- El login no revela si falló el usuario o la contraseña y bloquea 15 minutos tras 5 fallos (429).
- Todo `/api/admin/*` exige rol administrador: 401 sin sesión, 403 con otro rol (`middleware/permisos.js`).
- `.env` excluido de Git; solo se sube `.env.ejemplo`.
- Freno anti-spam por sesión en contacto y encuestas (`middleware/limite.js`).
- Las fotos se validan por su tipo real, máximo 5 y 5 MB.
- La pasarela simulada responde 501 con `NODE_ENV=production`.
- Las consultas SQL están en `modelos/` con `mysql2`.

## Pendiente antes de producción

| # | Hallazgo | Dónde | Riesgo | Propuesta | Responsable | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | La contraseña del administrador de prueba aparece en claro en un comentario | `controlador/bd/semilla_admin_local.sql` | Cualquiera con acceso al repositorio la conoce | No cargar esta semilla en producción; crear el administrador real con una contraseña nueva que no esté en ningún archivo | Marcos | Pendiente |
| 2 | Usuario de la base con `GRANT ALL` | `controlador/bd/usuario_local.sql` | Si alguien se cuela, puede borrar o alterar tablas | En producción: solo `SELECT, INSERT, UPDATE, DELETE` sobre `monfergra` y contraseña larga y única | Jose y Hiba | Pendiente |
| 3 | Secreto de sesión de ejemplo `cambia_esto` y valor por defecto `desarrollo` | `.env.ejemplo`, `servidor.js` | Con un secreto conocido se pueden falsificar sesiones | Secreto largo y aleatorio en el servidor; que no arranque en producción si falta | Marcos | Pendiente |
| 4 | Cookie de sesión sin `secure` | `servidor.js` | La cookie podría viajar sin cifrar | Activarla con HTTPS (y `trust proxy` si hay proxy delante) | Marcos | Pendiente |
| 5 | Sesiones en memoria (MemoryStore) | `servidor.js` | Se pierden al reiniciar; no está pensado para producción | Guardar las sesiones en la base de datos | Marcos | Pendiente |
| 6 | Pasarela simulada activa en el ejemplo | `.env.ejemplo` | No debe existir en el servidor real | `NODE_ENV=production` y sin `PASARELA=simulada` en el `.env` del servidor | Hiba | Pendiente |
| 7 | Sin cabeceras de seguridad HTTP | `servidor.js` | Menos protección frente a ataques comunes en el navegador | Valorar `helmet` | Marcos | A decidir |
| 8 | Fotos subidas fuera de Git | `controlador/subidas/` | Se pierden si falla el servidor | Copias de seguridad de la base y de esa carpeta | Hiba | Pendiente |
| 9 | El usuario `root` de MariaDB en XAMPP no tiene contraseña (valor de fábrica) | XAMPP local | Aceptable solo en local; en un servidor sería un acceso total sin clave | En el hosting, `root` con contraseña fuerte y sin acceso remoto; la aplicación usa solo `monfergra_app` | Hiba | Pendiente (producción) |

## Pruebas a hacer con el servidor en marcha

- [ ] Sin sesión, `GET /api/admin/solicitudes` devuelve 401.
- [ ] Tras cerrar sesión, el panel vuelve al acceso.
- [ ] Confirmar dos veces la misma solicitud devuelve 409.
- [ ] Seis intentos de login fallidos devuelven 429.
- [ ] `git status` nunca muestra `.env`.
- [ ] En el servidor de producción, `POST /api/pagos` no acepta la pasarela simulada.
