# Despliegue en el hosting comercial · MONFERGRA

Responsable: Hiba (sistemas). 13/12/2026. Guía para publicar la web en el hosting recomendado en [informe-hosting-comercial.md](informe-hosting-comercial.md), contrastada con el `README.md` del repositorio y la sección del 9/12 de `informes/marcos-controlador.md`.

**Estado:** la web **no está desplegada**. Faltan tres decisiones externas: quién contrata y paga el hosting (cliente o equipo, con la prueba de 30 días), los importes reales de los tres servicios y una cuenta de correo del dominio. Lo que depende del código ya está preparado y, según las pruebas del equipo, funciona en local.

## 1. Requisitos del hosting

- Node.js 22.2 o posterior (referencia: 26 LTS), con `controlador/` como carpeta raíz y arranque `npm start` (`npm ci` antes).
- MySQL o MariaDB. Probado en MariaDB 10.4; en MySQL 8 está sin probar.
- HTTPS con certificado SSL y servidores en la Unión Europea.
- Un solo proceso de Node (sin clúster): los frenos y la numeración de los PDF viven en memoria.
- Disco persistente para fotos y PDF, o una carpeta fuera del código (`CARPETA_SUBIDAS`).

## 2. Pasos

1. **Contratar** el plan y registrar el dominio a nombre de MONFERGRA, con el centro de datos en Europa.
2. **Base de datos:** crearla desde el panel con un usuario que solo tenga `SELECT, INSERT, UPDATE, DELETE` y una contraseña única. En un hosting no se pueden crear bases ni usar otro nombre, así que **no** se importa `monfergra.sql`:
   1. `modelo/monfergra_hosting.sql`: 20 tablas más la de sesiones, sin `CREATE DATABASE` (se regenera con `npm run sql-hosting` si cambia el modelo).
   2. `controlador/bd/servicios_produccion.sql`, después de sustituir los marcadores `__IMPORTE_…__` por los importes reales. Con un marcador sin sustituir, la importación falla a propósito.
   3. **Nunca** las semillas `*_local.sql` ni `usuario_local.sql`.
3. **Código:** subirlo desde GitHub (rama `main`), carpeta raíz `controlador/`, `npm ci` y `npm start`.
4. **`.env` de producción** (solo en el servidor, nunca en Git):

   | Variable | Valor |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `SESION_SECRETO` | 64 caracteres aleatorios: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
   | `BD_HOST`, `BD_PUERTO`, `BD_USUARIO`, `BD_CLAVE`, `BD_NOMBRE` | Los que dé el panel |
   | `PORT` | Lo pone el hosting |
   | `PROXY` | `1` solo si hay un proxy delante (lo habitual); si no, no se pone |
   | `CARPETA_SUBIDAS` | Ruta absoluta fuera del código si el despliegue reemplaza la carpeta |
   | `PASARELA_DEMO` | `si` solo para enseñar la demostración (no cobra nada); quitar cuando haya pasarela real |
   | `CORREO_MODO`, `SMTP_*`, `CORREO_DE`, `CORREO_AVISOS` | Cuenta de correo del dominio |
   | `EMPRESA_*` | Nombre, NIF, dirección y teléfono que salen en los PDF |
   | `TZ` | `Europe/Madrid` (valor por defecto) |
5. **Administrador:** `npm run crear-admin`. Si el hosting no deja abrir una consola, `npm run crear-admin -- --sql` en un equipo local escribe la sentencia SQL con el hash, para pegarla en phpMyAdmin.
6. **HTTPS:** activar el certificado del panel. HSTS y la cookie `Secure` se activan solos con HTTPS y `PROXY`.
7. **Correo:** `npm run probar-correo -- correo@dominio` para comprobar que el correo sale de verdad.
8. **Copias de seguridad:** activar las del panel y comprobar que incluyen la base y la carpeta de subidas. Hacer una restauración de prueba.

## 3. Lista antes de publicar

- [ ] Importes reales sustituidos en `servicios_produccion.sql`.
- [ ] Usuario de la base con permisos mínimos.
- [ ] `.env` de producción completo; ningún secreto en Git.
- [ ] Administrador real creado con contraseña nueva.
- [ ] Datos de empresa y textos legales revisados por el cliente.

## 4. Lista después de publicar

- [ ] `https://` con candado; `http://` redirige a `https://`.
- [ ] `GET /api/salud` responde `{ ok: true }`.
- [ ] Cookie `connect.sid` con `Secure`, `HttpOnly` y `SameSite=Lax`.
- [ ] Cabeceras: `Content-Security-Policy`, `X-Content-Type-Options` y `Strict-Transport-Security`.
- [ ] Recorrido de visitante: solicitud, carrito, pago (501, o demostración con `PASARELA_DEMO=si`) y justificante.
- [ ] Panel: acceso incorrecto (401), sexto intento (429), confirmar una cita.
- [ ] El correo de prueba llega.
- [ ] La copia de seguridad se restaura.
