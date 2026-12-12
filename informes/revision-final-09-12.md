# MONFERGRA · Revisión final (fases 0 y 0.1) · 11/12/2026

Documento de continuidad entre sesiones de trabajo de la vista (Juan). Contrasta el informe de Marcos `revision_hoja_evaluacion_09-12.pdf` (fuera del repositorio: `Universidad/TW/`, carpeta que contiene `monfergra-web/`) con el código de `main` a fecha 11/12/2026.

## 0. Estado actual (resumen para la siguiente sesión)

| Elemento | Estado (11/12/2026, fase 8.1) |
|---|---|
| Commit de referencia | `06159a9` (= `origin/main`) |
| Rama activa | `vista-correcciones-finales` (desde `06159a9`, sin publicar): fases 1-5 en `644ea85`…`d112306`, fase 6 en `5956dc4`, fase 8.1 (A-01) en el commit local siguiente (sección 20). `origin/main` sin cambios el 11/12 por la noche |
| Cambios locales | ninguno tras el commit de la fase 8.1 |
| Node / npm | 22.20.0 / 10.9.3 instalados; pruebas de referencia con Node 24.22.3 (runtime de Codex, por ruta absoluta, sin cambiar el PATH) |
| MariaDB | 10.4.32 (XAMPP, `C:\xampp`), puerto 3306 |
| Pruebas (`npm test`) | **347/347 con Node 24.22.3** (fase 8.1); con Node 22.20.0, 343/347 por `TextDecoder('windows-1252')` (A-05, sección 10) |
| Base local `monfergra` | creada con datos ficticios del repositorio (sección 11) |
| `controlador/.env` | creado (desarrollo, pasarela simulada, correo en modo archivo); excluido de Git |
| Servidor | `npm start` → `http://localhost:3000`, arranca sin avisos |
| Pruebas de navegador | Recorridos completos de los tres servicios superados (fase 6, `integracion-final.md`) |
| Siguiente paso | Fase 8.2: A-09 y A-02 de la auditoría de Codex. Fase 7 (auditoría) hecha y A-01 resuelto en la 8.1 (sección 20, `resolucion-auditoria-codex.md`) | Preparado con ayuda de Claude Code; las comprobaciones son lecturas de código y comandos reales, salvo donde se indica.

Entrega: **14/12/2026**.

## 1. Objetivo

Completar los criterios prioritarios de la hoja de evaluación sin romper lo hecho por el equipo: justificante PDF y correo, botones del panel, privacidad y cookies, accesibilidad, menú móvil, e integración y hosting.

## 2. Reglas permanentes

- MVC y diseño aprobado. HTML, CSS y JS nativos, sin dependencias nuevas.
- Cambios dentro de `vista/`. `controlador/`, `modelo/` y `sistemas/` solo con permiso expreso.
- Nada inventado: rutas de API, datos de empresa, importes, credenciales ni resultados de pruebas.
- Sin datos ficticios en sustitución de la integración real (el modo demostración `?demo=1` ya existe y se conserva).
- No debilitar la seguridad (CSP sin scripts ni estilos en línea; textos con `textContent`).
- Sin commits, merges ni push sin autorización. Prohibidos `reset --hard`, `clean -fd` y `push --force`.
- No leer `.env`. Búsquedas solo dentro del proyecto.
- AGENTS.md: cada cambio de la vista actualiza `informes/juan-frontend.md` (fecha, trabajo, motivo, comprobaciones reales, pendientes; aportación propia frente a la de la herramienta).
- Una fase por sesión; parar al acabar.

## 3. Estado de GitHub (11/12/2026)

- Remoto `origin`: `https://github.com/ualjvg926/monfergra-web.git` (correcto).
- `main` estaba 3 commits por detrás, sin cambios locales ni divergencias → `git pull --ff-only origin main` hecho. Ahora `main` = `origin/main` = **`06159a9`**.
- Commits nuevos incorporados (todos de Marcos):
  - `0ce26bd` (09/12 17:47) controlador: clientes, documentos PDF, sesiones en BD, SMTP, pruebas, SQL de hosting.
  - `b9e25a5` (09/12 18:08) archivos de pruebas y herramientas que faltaban; borrador legal en `informes/legal/`.
  - `06159a9` (10/12 10:27) «Pendiente»: solo `README.md` (+3 líneas: tareas de accesibilidad, pruebas y seguridad).
- `0ce26bd` es ancestro de `HEAD` (comprobado con `git merge-base --is-ancestor`).
- Ramas locales: `vista-conexion-api` = `origin/vista-conexion-api` = `5c4fcbb` (3 por detrás de `main`, ya fusionada).
- **Rama de trabajo** `vista-correcciones-finales`: creada el 11/12 (fase 0.1) desde `06159a9`, después de comprobar con `git fetch` que `main` = `origin/main` y que la rama no existía ni en local ni en el remoto. Sin commits ni push.

## 4. Arquitectura y archivos relevantes

| Capa | Archivos clave |
|---|---|
| Vista (Juan) | `vista/index.html` (visitante, SPA por `#hash`), `visitante.js` (pedido y pago), `carrito-api.js`, `vista.js` (validación común), `admin.html` + `admin.js` (acceso y `api()`), `panel.js` (vistas del panel), `demo.js` / `demo-admin.js` (modo demostración), `estilo.css` (63 líneas) |
| Controlador (Marcos) | `controlador/servidor.js` (sirve `vista/` como estático, cabeceras, sesión), `rutas/*.js`, `controladores/*.js`, `respuestas.js` (`{ok, data}` / `{ok:false, error, campos}`) |
| Modelo (José) | `modelo/monfergra.sql`, `monfergra.mwb`, `sesiones.sql`, `actualizar_09-12.sql`, `monfergra_hosting.sql` (generado) |
| Legal (borrador de Marcos) | `informes/legal/privacidad.html` (lista para copiar a `vista/`, con `<mark>` donde faltan datos), `informes/legal/borrador-textos-legales.md` (pasos para Juan y aviso de cookies) |

CSP del servidor: `default-src 'self'; img-src 'self' data:; object-src 'none'; form-action 'self'; frame-ancestors 'self'` → nada de `<script>` ni `style=""` en línea; `<img src>` y enlaces a `/api/...` del mismo origen funcionan con la cookie de sesión.

## 5. Matriz de criterios

| Criterio | Peso | Informe 09/12 | Estado verificado 11/12 | Fase |
|---|---|---|---|---|
| MVC | 0 % | Cumple | Cumple | — |
| Filtros y mensajes de error | 5 % | Cumple | Sin cambios en la vista desde el 07/12 | — |
| Administrador (CRUD y listado) | 10 % | Casi | **Completo en la vista (fase 2, sección 15)**: rechazar, completar, fotos, PDF, factura y borrar oferta. Solo falta la edición de servicios/importes, que **no tiene API** (Marcos) | 2 hecha |
| Seguridad (≥ 5) | 5 % | Cumple | Cumple en código | — (Hiba) |
| AJAX y JSON | VA | Cumple | Cumple | — |
| Pago | VA | Cumple | Cumple (pasarela simulada) | — |
| Cita | VA | Cumple | Cumple | — |
| Responsive | VA | Cumple | **Cumple**: menú móvil plegable, 252 mediciones en 7 resoluciones sin desbordes (fase 5; sin móvil físico) | 5 hecha |
| PDF y correo | VA | A medias | PDF reales verificados (también en Edge, fase 6). **Correo solo `.eml`; SMTP sin probar** | 1 hecha |
| Accesibilidad | VA | A medias | **Cumple en gran parte** (fase 4): axe 0, Lighthouse 100; faltan lector de pantalla, zoom real y PDF etiquetados | 4 hecha |
| Cookies y privacidad | VA | No cumple | **Implementado como borrador** (fase 3); faltan datos de empresa y validación legal | 3 hecha |
| Multi-idioma | VA | No cumple | No cumple (se recomienda no hacerlo) | — |

## 6. Problemas confirmados en el código actual

### 6.1 PDF y correo (fase 1)
- `vista/visitante.js:193`: `#justificante` hace `window.print()`. `resolverPago()` (l. 167) no guarda `pago.factura_url`, que el servidor devuelve en `POST /api/pagos` cuando el pago es aceptado (`pagoControlador.js:39`). En modo demostración no hay factura: ahí hay que conservar `window.print()`.
- Correo real: no hay `controlador/.env` en este equipo (tampoco se ha leído). Las variables existen en `.env.ejemplo`: `CORREO_MODO`, `SMTP_*`, `CORREO_DE*`, `CORREO_AVISOS`, `EMPRESA_*`. Necesita cuenta real (Hiba/Marcos) y datos del cliente.

### 6.2 Panel del administrador (fase 2) — **resuelto en la vista el 11/12 (sección 15)**, salvo la edición de servicios (sin API)
Problemas tal como estaban antes de la fase 2:
- `vista/panel.js:99`: aviso obsoleto «Las fotos adjuntas aún no se pueden ver: falta una ruta en el servidor.» La API ya da `s.fotos = [{orden, url}]`.
- `detalle()` (`panel.js:88`) solo ofrece «Confirmar» en pendientes. Faltan: **Rechazar** (pendiente), **Completar** (confirmada), **Ver documento PDF** (confirmada/completada), **ver fotos**, y enlace a la **factura** del pedido (`s.pedido_id` viene en el listado).
- Ofertas (`panel.js:255-280`): editar y activar/desactivar; **no hay botón Borrar**.
- **Edición de servicios e importes: no existe ruta en la API** (`rutas/servicios.js` solo tiene `GET`). Depende de Marcos; sin ella no se puede hacer desde la vista. Hoy se cambian por SQL (`controlador/bd/servicios_produccion.sql`).

### 6.3 Privacidad y cookies (fase 3)
- Las 4 casillas «Acepto la política de privacidad» (`index.html:38, 62, 74, 87`) no enlazan a nada. No existe `vista/privacidad.html`. El pie (`index.html:99`) no tiene enlaces. No hay aviso de cookies.
- Faltan datos del cliente marcados con `<mark>` en el borrador (NIF, dirección, teléfono, correo, plazos de conservación) y de Hiba (hosting, proveedor de correo).

### 6.4 Accesibilidad (fase 4)
- `vista/estilo.css:45`: `#pasos ol { color: #767676 }` → 4,35:1 según Marcos (no recalculado aquí). Propuesta: `#595959`.
- Sin informe de TAW/WAVE/Lighthouse ni recorrido con teclado o lector de pantalla.

### 6.5 Responsive (fase 5)
- `index.html:5`: los 7 enlaces del menú se apilan en móvil; no hay menú plegable. Solo hay cortes a 42 y 44 rem. Sin prueba en tablet.

### 6.6 Integración y hosting (fase 6)
- Importes de los tres servicios sin decidir: `servicios_produccion.sql` tiene marcadores `__IMPORTE_…__` que hacen fallar la importación a propósito.
- Hosting sin desplegar ni documentado como hecho (`sistemas/`). HTTPS depende de Hiba.
- `sistemas/revision-seguridad.md` está **desactualizado**: marca «Pendiente» puntos que el commit `0ce26bd` ya resuelve (cookie `secure: 'auto'`, sesiones en BD, cabeceras de seguridad, `SESION_SECRETO` obligatorio en producción, `semilla_admin_local.sql` eliminado). Lo actualiza Hiba.

## 7. Ya resuelto (no duplicar)

- Todas las rutas de la API que necesita el panel existen (sección 9).
- Generación de PDF (justificante y cita), cliente SMTP propio y modo `archivo` para probar correos: hechos por Marcos.
- Sesiones guardadas en BD, cookie `httpOnly` + `SameSite=Lax` + `Secure` automática, cabeceras de seguridad.
- Borrador de la política de privacidad y cookies (Marcos), listo para copiar.
- API de cuentas de cliente y «Mi área» (`/api/auth/login`, `/registro`, `/api/mi/*`): existe; la vista **no es prioritaria** según el informe.

## 8. Dependencias de otros compañeros

| Qué | Quién | Bloquea |
|---|---|---|
| Cuenta de correo real y `.env` con `CORREO_MODO=smtp` | Hiba y Marcos | Envío real (fase 1 se puede probar con `CORREO_MODO=archivo`) |
| NIF, dirección, teléfono, correo, plazos | Cliente (vía Juan) | Política definitiva y cabecera de los PDF |
| Importes de los tres servicios | Cliente (vía Juan) | Hosting y demostración |
| Ruta para editar servicios/importes (requisitos en 15.5) | Marcos | Edición de servicios desde el panel |
| Revisar el fallo intermitente «el cliente recibe el aviso del rechazo, sin adjunto» (hipótesis en 15.6) | Marcos | Ninguno en la vista; fiabilidad de `npm test` |
| Hosting, HTTPS, `PASARELA_DEMO` | Hiba | Fase 6 |
| Informe TAW/WAVE/Lighthouse y recorrido con teclado | Javi (con Juan) | Fase 4 |
| Repetir pruebas con XAMPP | Javi | Verificación de la integración |
| Qué 5 tareas de valor añadido se declaran (Marcos recomienda AJAX y JSON, pago, cita, responsive, y PDF y correo; accesibilidad y cookies de reserva) y si cuentan las declaradas o las 5 mejores | Equipo y profesor | Prioridad entre las fases 3, 4 y 5 |
| Multi-idioma (Marcos recomienda no hacerlo) | Equipo | — |
| `PASARELA_DEMO=si` en el hosting para enseñar el pago | Hiba | Demostración en el hosting |
| Revisión de las 4 casillas de privacidad, y línea informativa en la encuesta y en la confirmación del pedido, que recogen datos sin casilla (borrador legal, paso 5) | Juan | Fase 3 |

## 9. Contratos de la API relevantes (leídos en `controlador/rutas` y `controladores`)

Respuesta común: `{ ok: true, data }` o `{ ok: false, error, campos? }`. Todo `/api/admin/*` exige sesión de administrador (`exigirRol('administrador')`): sin sesión 401 «Debes iniciar sesión», otro rol 403.

| Ruta | Condición | Respuesta | Errores |
|---|---|---|---|
| `PATCH /api/admin/solicitudes/:id/rechazar` | sin cuerpo; solo si `pendiente` | 200, solicitud con `fotos[{orden,url}]`; envía correo de rechazo (no devuelve el dinero) | 404 «Solicitud no encontrada», 409 «La solicitud ya no está pendiente» |
| `PATCH /api/admin/solicitudes/:id/completar` | sin cuerpo; solo si `confirmada` | 200, solicitud | 404, 409 «Solo se puede completar una solicitud confirmada» |
| `PATCH /api/admin/solicitudes/:id/confirmar` | `{fecha_hora}` solo en tipo `presupuesto` | 200; emite PDF de cita y correo | 400 con `campos`, 404, 409 |
| `GET /api/admin/solicitudes/:id/fotos/:orden` | — | la imagen (binario) | 404 «Foto no encontrada» (JSON) |
| `GET /api/admin/solicitudes/:id/documento` | solicitud `confirmada` o `completada` | PDF `inline` (`PRE-AAAA-NNNNNN.pdf`); lo genera si falta | 404, 409 «La solicitud todavía no está confirmada.» |
| `GET /api/admin/pedidos/:id/factura` | pedido con pago aceptado | PDF `inline` (`FAC-…`) | 404 «Pedido no encontrado», 409 «…no hay un pago aceptado.» |
| `GET /api/pedidos/:id/factura` | dueño del pedido (misma sesión o cuenta de cliente) | PDF `inline` | 404 (también si no es suyo), 409 |
| `DELETE /api/admin/ofertas/:id` | — | 200 `{eliminada: id}` | 404 «Oferta no encontrada», 409 «La oferta ya se ha usado en solicitudes. Desactívala en lugar de borrarla.» |
| `POST /api/pagos` | `{pedido_id, resultado}` (simulada) | 201 pago; si `aceptado`, añade `factura_url: "/api/pedidos/:id/factura"` | 404, 409, 501 sin pasarela |

`GET /api/admin/solicitudes?estado=pendiente|confirmada|rechazada|completada&q=` devuelve también `pedido_id` y `fotos[{orden, url}]`.

Los PDF y las fotos se sirven por GET con la cookie de sesión: basta un enlace (`<a href target="_blank">`) o `<img src>`; no hace falta `fetch`.

## 10. Pruebas (referencia anterior a cualquier cambio)

- `controlador/package.json`: `npm test` → `node pruebas/todas.js`. Dependencias: bcryptjs, dotenv, express 5, express-session, multer, mysql2 (todas instaladas con `npm ci` en la fase 0; `npm ls` correcto en la fase 0.1, no se reinstaló nada).
- Destino de las pruebas: `root@localhost:3306` (MariaDB de XAMPP), solo bases `monfergra_pruebas_*`, que crean y borran ellas mismas (`arnes.js` se niega a tocar otras). No leen `.env`, no hay variables `PRUEBAS_*`, `BD_*` ni `NODE_ENV` en el entorno. Servidor de pruebas en el puerto 3111 (estaba libre).
- Fase 0 (sin MariaDB): 0 ejecutadas, ECONNREFUSED.

### Pasada de referencia (fase 0.1, rama `vista-correcciones-finales` = `06159a9`, sin cambios en el código)

`npm test` → **347 comprobaciones, 4 fallos** (343 superadas). Por batería: `api` 123/123, `cuentas` 167/171, `admin` 11/11, `hosting` 42/42.

**Los 4 fallos preexistentes** (todos en `pruebas/cuentas_y_documentos.js`, contenido de los PDF):
1. «detalla cada solicitud con su importe en euros y el total» (l. 232)
2. «el total suma todas las líneas» (l. 529)
3. «con una sola línea cabe en una página» (l. 533)
4. «los caracteres que no están en WinAnsi salen como «?» y los típicos (— “ ” €) se conservan» (l. 538)

**Causa: el entorno (versión de Node), no el código.** La función auxiliar `textoDelPdf` de la prueba decodifica el PDF con `new TextDecoder('windows-1252')`. En Node 22.20 ese decodificador convierte `0x80` en un carácter de control y no en `€` (lo mismo con `—`, `“` y `”`); comprobado con `node -e`. Marcos solo probó con Node 26 (lo dice `pruebas/README.md`). El PDF que genera `logica/pdf.js` **sí** lleva el byte correcto: decodificándolo con la tabla cp1252 de `pdf.js`, contiene «Total: 50,00 €» y «— “c”». No se ha tocado ninguna prueba ni el controlador. Para que pasen: usar Node 24 o posterior, o que Marcos cambie el decodificador de la prueba. Cualquier fallo **distinto** de estos 4 en una pasada futura con Node 22.20 será nuevo.

**Incidente de entorno:** en la primera pasada completa, MariaDB se cerró solo a las 18:58:08 (`mysqld.exe` APPCRASH, excepción `0x80000003`, visor de eventos de Windows; `mysql_error.log` no registra nada). Ocurrió justo después de `DROP TABLE sesion` en «Arranque, modo producción y tabla de sesiones» (`pruebas/api.js:471`), y el resto de baterías fallaron por falta de conexión. El arranque anterior de MariaDB (18:57) ya fue una «crash recovery», así que el apagado previo tampoco fue limpio. Se reinició `mysqld` con `C:\xampp\mysql\bin\my.ini`. Después, `npm test -- api` (123/123) y una pasada completa terminaron sin caída: **no se reproduce**. Se borró la base temporal que dejó la pasada interrumpida (`monfergra_pruebas_api_19472`), como indica `pruebas/README.md`. Si vuelve a pasar: reiniciar MySQL en XAMPP y repetir.

Registros de las pasadas: carpeta temporal de la sesión (no forman parte del repositorio).

### Servidor y navegador (fase 0.1)

- `npm start` (con `controlador/.env`) → «MONFERGRA en http://localhost:3000», sin avisos de esquema ni de sesiones.
- Comprobado con `fetch`: `GET /`, `/admin.html` y `/estilo.css` → 200; `GET /api/servicios` → 200 con los 3 servicios; `GET /api/admin/solicitudes` sin sesión → 401; `POST /api/auth/admin/login` → 200; `GET /api/auth/yo` → administrador; solicitudes pendientes con sesión → 200 (3); `POST /api/auth/logout` → 200.
- Navegador integrado: `http://localhost:3000/` muestra la portada del visitante y `admin.html` la pantalla de acceso. El único error de consola es un 401 de la comprobación de sesión del panel antes de entrar, que es lo esperado.
- **No** se ha recorrido todavía el panel con sesión ni el pago en el navegador; eso pertenece a las fases 1 y 2.

## 11. Base de datos

- Cambios desde el 07/12: `solicitud.contacto_nombre`, `contacto_correo`, `contacto_telefono` (en `monfergra.sql` y en `actualizar_09-12.sql`, que usa `ADD COLUMN IF NOT EXISTS`) y la tabla `sesion` (`sesiones.sql`, `CREATE TABLE IF NOT EXISTS`). `monfergra.mwb` actualizado. `monfergra_hosting.sql` es generado (`npm run sql-hosting`), no se edita a mano.
- El servidor avisa al arrancar si faltan esas columnas (en producción no arranca).
- **Base local (creada en la fase 0.1, siguiendo `README.md`, l. 54):** antes de crear nada se comprobó que no existían ni la base `monfergra` ni el usuario `monfergra_app` (en MariaDB solo estaban las bases del sistema, `phpmyadmin` y `test`). Pasos: `modelo/monfergra.sql` → `modelo/sesiones.sql` (19 tablas, `utf8mb4`) → usuario `monfergra_app` → `bd/semilla_local.sql` → `bd/semilla_solicitudes_local.sql` → `npm run crear-admin` → `bd/semilla_chat_local.sql`. No hace falta `actualizar_09-12.sql`, porque la base es nueva.
  - Única diferencia con `bd/usuario_local.sql`: la contraseña de `monfergra_app` es aleatoria en lugar de `clave_de_desarrollo`. Los permisos son los mismos (`ALL` sobre `monfergra.*`, solo en local).
  - Contenido (todo ficticio, del repositorio): servicios a 50,00 €, 3 solicitudes pendientes (ids 1-3), 2 visitantes, 1 cliente sin acceso, 2 conversaciones con 4 mensajes y el administrador `admin_local` (id 1).
- **`controlador/.env`** (creado desde `.env.ejemplo`, excluido por `controlador/.gitignore`): `PUERTO=3000`, `BD_*` locales, `SESION_SECRETO` aleatorio de 64 caracteres hexadecimales, `PASARELA=simulada`, `CORREO_MODO=archivo` (los correos se guardan en `controlador/subidas/correos/`, no se envía nada), `CORREO_DE=web@monfergra.test` (dominio reservado, no recibe correo). `EMPRESA_*` sin rellenar (no se inventan datos). Sin `NODE_ENV`, así que funciona en desarrollo.
  - La contraseña del administrador local está **solo** en el comentario del final de `controlador/.env`. No aparece en este documento ni en el chat.

## 12. Plan de fases

| Fase | Contenido | Archivos previstos | Depende de |
|---|---|---|---|
| 0 | Sincronización y auditoría | este documento | — (hecha) |
| 0.1 | Entorno: XAMPP, base local, `.env`, pruebas de referencia, rama | este documento, `controlador/.env` (local) | — (hecha) |
| 1 | PDF y correo: «Descargar justificante» abre `factura_url` (servidor) y conserva `window.print()` en demostración | `vista/visitante.js` | Correo real: Hiba/Marcos |
| 2 | Panel: rechazar, completar, ver documento, fotos, factura, borrar oferta; quitar aviso obsoleto; demostración coherente | `vista/panel.js`, `vista/demo-admin.js` | Edición de servicios: Marcos (hecha salvo eso, sección 15) |
| 3 | Privacidad y cookies: `vista/privacidad.html`, enlaces en casillas y pie, aviso de cookies | `vista/index.html`, `vista/privacidad.html`, `vista/estilo.css`, quizá `vista/vista.js` | Datos del cliente |
| 4 | Accesibilidad: `#595959`, recorrido con teclado, informe de herramienta | `vista/estilo.css` | Javi |
| 5 | Responsive: menú móvil, tablet | `vista/index.html`, `vista/estilo.css`, `vista/vista.js` | — |
| 6 | Integración y hosting | según Hiba | XAMPP local, importes, hosting |
| 7 | Auditoría independiente con Codex | — | — |
| 8 | Correcciones finales y entrega | — | — |

Cada fase actualiza `informes/juan-frontend.md` y este documento.

## 13. Bloqueos

1. ~~Sin MariaDB local~~ **Resuelto en la fase 0.1** (XAMPP instalado, base local, servidor y pruebas).
2. Sin datos de empresa ni importes del cliente.
3. Sin ruta para editar servicios (Marcos).
4. Sin cuenta de correo real (Hiba/Marcos); en local se usa el modo archivo.
5. 4 pruebas de PDF fallan con Node 22.20 por el entorno (sección 10). No bloquea la vista; avisar a Marcos o usar Node ≥ 24.
6. Estabilidad de MariaDB 10.4.32: una caída no reproducida durante las pruebas (sección 10). Vigilar.
7. Fallo intermitente de `npm test` en el correo de rechazo (sección 15.6). No bloquea la vista; lo revisa Marcos.

## 14. Fase 1 · PDF y correo (11/12/2026, rama `vista-correcciones-finales`, sin commit)

### Archivos modificados
- `vista/visitante.js`: `resolverPago()` guarda `factura_url`; `mostrarResultado()` oculta el botón si el pago es aceptado en modo servidor y no llegó `factura_url`; nueva `descargarJustificante()`.
- `vista/index.html`: `<span id="estado-justificante" role="status">` junto al botón.
- `informes/juan-frontend.md`: entrada del 11/12 (regla de AGENTS.md).
- No se tocó `controlador/`, `modelo/` ni `sistemas/`.

### Corrección
«Descargar justificante» ya no hace `window.print()` en modo servidor: pide `factura_url` (`/api/pedidos/:id/factura`) con la cookie de sesión, comprueba que la respuesta sea `application/pdf` y la descarga como `justificante-<operación>.pdf`. Si el servidor responde con error, se muestra el mensaje del servidor junto al botón (no un JSON suelto en otra pestaña). Si falta `factura_url` no se genera ningún justificante alternativo: se avisa y se oculta el botón. En modo demostración (sin servidor) se conserva `window.print()`; la rama se elige con `resultado.servidor`.
Limitación: `?demo=1` con el servidor encendido sigue usando el servidor (comportamiento previo de `modoServidor`); la rama de demostración solo se ejerce sin servidor.

### Pruebas ejecutadas y resultados
| Prueba | Resultado |
|---|---|
| Navegador, escritorio, servidor real en :3000 (ya estaba abierto; no lo lancé yo): pedido → pago **rechazado** | Sin botón de justificante; aparece «Volver a intentarlo». OK |
| Reintento → pago **aceptado** | Llega `factura_url=/api/pedidos/4/factura`; GET → 200, `application/pdf`, `%PDF-1.4`, 3925 B, `FAC-2026-000001.pdf`. OK |
| Clic en el botón | Se dispara la descarga `justificante-SIM-….pdf` desde un `blob:` (el clic se interceptó en la prueba; el navegador integrado mostró aviso de descarga). OK |
| Factura de otro pedido (nº 1) con mi sesión; mismo pedido sin cookie | 404 «Pedido no encontrado» en ambos; en la vista el mensaje sale junto al botón. OK |
| Pedido inexistente (99999) | 404; mensaje en pantalla. OK |
| Sin `factura_url` (forzado) | Botón oculto y aviso. OK |
| Modo demostración (forzando `servidor:false`) | Llama a `window.print()`. OK (simulado, no sin servidor real) |
| Móvil 375 px | Resultado y botón se ven bien en captura. Descarga real en móvil físico: **no probada** |
| `npm test` (Node 22.20) | 347 comprobaciones, 4 fallos: **los mismos 4 de la referencia** (PDF/WinAnsi, sección 10). Sin fallos nuevos |
| `npm run probar-correo -- prueba@monfergra.test` | Modo `archivo`: `.eml` guardado en `controlador/subidas/correos/` con 2 PDF. No se envió nada |
No comprobado: sesión caducada a mitad (el servidor responde 404 por pedido ajeno, igual que sin cookie), servidor caído (mensaje de conexión, no forzado), Safari iOS.

### Correo: cuatro niveles (no son equivalentes)
1. **PDF generado correctamente:** SÍ, comprobado (factura real servida y descargada; `probar-correo` genera factura y cita de ejemplo).
2. **Correo generado en modo archivo:** SÍ, comprobado: el pago aceptado y `probar-correo` dejaron `.eml` en `subidas/correos/`. No se abrieron en un cliente de correo.
3. **Correo enviado por SMTP:** **NO comprobado.** `CORREO_MODO=archivo`; no hay `SMTP_*` ni cuenta real. No se envió nada.
4. **Correo recibido por el destinatario:** **NO comprobado.** Solo se puede afirmar con un destinatario de prueba confirmado y autorización.
Los PDF salen sin NIF, dirección, teléfono ni correo de empresa: `EMPRESA_*` sin rellenar, no se inventan.

### Dependencias pendientes
- **Hiba / Marcos:** cuenta SMTP real. En `controlador/.env`: `CORREO_MODO=smtp`, `SMTP_HOST`, `SMTP_PUERTO` (587 STARTTLS o 465), `SMTP_USUARIO`, `SMTP_CLAVE` (contraseña de aplicación si es Gmail/Outlook), `CORREO_DE`, `CORREO_AVISOS`. Luego `npm run probar-correo -- <destinatario confirmado>` y confirmar que llega con sus dos PDF. Requiere mi autorización y la dirección de prueba antes de enviar.
- **Marcos / cliente (vía Juan):** `EMPRESA_NIF`, `EMPRESA_DIRECCION`, `EMPRESA_TELEFONO`, `EMPRESA_CORREO` (con `EMPRESA_NOMBRE` real si difiere).
- **Marcos (opcional):** el aviso «el pago consta pero la factura no está» no se probó contra un fallo real del servidor; `alPagar` ya tolera fallos emitiendo la factura al pedirla.
- Confirmación de cita: en el servidor se genera al confirmar (fase 2 del panel); no se ejerció en esta fase.

### Git
Rama `vista-correcciones-finales`, sin commits ni push. Modificados: `vista/index.html`, `vista/visitante.js`, `informes/juan-frontend.md`. Sin seguimiento: este documento. `controlador/.env` y `subidas/` excluidos.

### Commit propuesto (no realizado)
```
Vista: el justificante descarga la factura PDF real del servidor

- visitante.js: guarda factura_url, descarga el PDF con la sesión y muestra
  el error del servidor; sin factura_url no se inventa justificante.
- Demostración conserva window.print().
- index.html: zona de estado junto al botón.
- Informes de seguimiento actualizados.
```

### Estado de la fase
**Fase 1 completada en la vista** (justificante real, probado en navegador). **Parcial en correo:** PDF y modo archivo verificados; SMTP y recepción pendientes de datos de Hiba/Marcos. No se inicia la fase 2.

### Revisión final previa al commit (11/12/2026)
- **`factura_url`:** procede solo de la respuesta de `POST /api/pagos` y, tras la revisión, solo se acepta si cumple `/api/pedidos/<número>/factura` (ruta propia); si no, se trata como ausente. Reprobado en navegador: pedido nº 6 → `/api/pedidos/6/factura`.
- **Sesión y permisos:** `fetch` del mismo origen envía la cookie; las rutas ajenas o sin cookie dan 404 (probado). Errores HTTP y respuestas que no son `application/pdf` muestran un mensaje junto al botón.
- **Blob:** `URL.createObjectURL` se libera con `revokeObjectURL` a los 60 s. **Duplicados:** el botón se desactiva durante la petición; 3 clics seguidos → 1 descarga (probado). **Demostración:** rama `!resultado.servidor` → `window.print()`, intacta. Sin `innerHTML`; mensajes con `textContent`; CSP sin cambios.
- **Servidor del puerto 3000:** PID 5376, `node servidor.js`, iniciado a las 19:02, posterior a la última modificación de `controlador/` (18:11, el `pull`); `HEAD` = `06159a9`; sirve el `visitante.js` nuevo y responde `/api/pedidos/:id/factura` (ruta de `0ce26bd`). No es una instancia antigua. No pude leer su carpeta de trabajo directamente: la conclusión es por fechas y comportamiento.
- **4 fallos preexistentes de `npm test` (Node 22.20), nombres exactos** (`pruebas/cuentas_y_documentos.js`): (1) «detalla cada solicitud con su importe en euros y el total»; (2) «el total suma todas las líneas»; (3) «con una sola línea cabe en una página»; (4) «los caracteres que no están en WinAnsi salen como «?» y los típicos (— “ ” €) se conservan». Evidencia: en el registro, el PDF contiene `50,00 ` seguido de U+0080 (control) en lugar de `€`, que `TextDecoder('windows-1252')` (l. 73) debería devolver como `€`. Causa probable: el decodificador de Node 22.20; Marcos solo probó con Node 26. No se tocó nada.
- **`.eml` (inspección MIME con `email` de Python):** 3 archivos, `multipart/mixed`, `Subject` en RFC 2047 UTF-8, `text/plain` + PDF adjunto(s): `FAC-2026-000001.pdf` (3925 B, idéntico en tamaño al descargado), `FAC-2026-000002.pdf` (3851 B) y, en la prueba, `prueba-factura.pdf` + `prueba-cita.pdf`; todos con cabecera `%PDF-` y `%%EOF`. Destinatarios `.test`. No se envió nada.
- **Commit:** local, sin push ni merge; solo `vista/visitante.js`, `vista/index.html`, `informes/juan-frontend.md` y este informe.

## 15. Fase 2 · Panel del administrador (11/12/2026, rama `vista-correcciones-finales`)

Hecho con ayuda de Claude Code. Juan encargó y autorizó la fase e inició la sesión de administrador en el navegador integrado (la contraseña está solo en `controlador/.env`, que no se lee). Datos usados: **solo ficticios** de la base local (semillas del repositorio y pedidos de prueba creados en esta fase con correos `.test`). No se tocó `controlador/`, `modelo/` ni `sistemas/`.

### 15.1 Archivos modificados
- `vista/panel.js`: `boton()` admite un nombre accesible y devuelve el foco al botón tras la operación; nuevas `fotosSolicitud()` y `abrirPdf()`; `detalle()` con acciones según estado, fotos y documentos; «Pendientes y citas» lista también las confirmadas; ofertas con «Borrar».
- `vista/demo-admin.js`: transiciones y mensajes 409 iguales a los del servidor; borrado de ofertas.
- `informes/juan-frontend.md` y este documento.

### 15.2 Bloque A · Gestión de solicitudes — **SUPERADO**
Correspondencia con `adminSolicitudControlador.js` (las acciones visibles son exactamente las transiciones permitidas):

| Estado | Acciones en el detalle | Ruta |
|---|---|---|
| `pendiente` | «Confirmar cita» (presupuesto, fecha obligatoria) / «Confirmar socorrismo», «Rechazar solicitud» | `PATCH …/confirmar`, `PATCH …/rechazar` |
| `confirmada` | «Marcar como completada» | `PATCH …/completar` |
| `rechazada`, `completada` | ninguna («no admite más cambios») | — |

- Las tres acciones piden confirmación (`confirm()`); la de rechazar avisa de que el importe no se devuelve automáticamente (lo dice el controlador, l. 62).
- Tras cada operación se recarga el listado de origen y se anuncia el resultado en `#estado` (`role="status"`). Con 404/409 se recarga el listado (estado real) y se muestra el mensaje del servidor.
- Prevención de dobles envíos: botón desactivado durante la petición, formulario con `enviarBoton.disabled` y un indicador `ocupado` común a todas las acciones del detalle. El servidor vuelve a comprobar el estado (`UPDATE … WHERE estado = ?`).

**Pruebas reales (controlador y MariaDB locales, sesión `admin_local`):**
| Prueba | Resultado |
|---|---|
| Confirmar sin fecha (nº 7) | Aviso «Completa este campo.»; no se envía nada |
| Cancelar confirmación y cancelar rechazo (nº 7) | Pregunta mostrada; 0 `PATCH` |
| Confirmar presupuesto nº 7 con fecha 22/12/2026 10:30 | `PATCH …/7/confirmar` → «Solicitud nº 7 confirmada.»; pasa a «Citas y reservas confirmadas»; el detalle muestra «Visita 22/12/2026 10:30» |
| Confirmar socorrismo nº 3 (sin fecha) | Confirmada |
| Rechazar nº 8 con **doble clic real** (ratón) | 1 solo `PATCH …/8/rechazar` + recarga; «Solicitud nº 8 rechazada.» |
| Completar nº 7 | «Solicitud nº 7 completada.»; en el detalle, «Solicitud completada: no admite más cambios.» |
| 409 real con dos pestañas: nº 2 abierta en A, rechazada en B, «Confirmar cita» en A | Servidor 409 «La solicitud ya no está pendiente»; A recarga y la nº 2 ya no figura en pendientes |
| 409 al completar una solicitud ya completada (clic programado sobre el botón de una vista ya sustituida; un usuario no puede hacerlo) | «Solo se puede completar una solicitud confirmada»; listado recargado |
| Buscador (nombre, servicio, localidad, sin resultados) e histórico (rechazadas, completadas con fecha de visita) | Correctos, con los estados exactos del controlador |
| Resumen del inicio y secciones previas (chat, contactos, obras, encuestas, pagos) | Cargan sin errores (sin regresiones) |

**Pruebas de demostración (`admin.html?demo=1`, sin servidor real de datos):** confirmar sin fecha (aviso), confirmar nº 1, rechazar nº 2, completar nº 1, buscador con rechazada y completada sin acciones; tras el último cambio de `boton()`, confirmar → completar → rechazar y 409 «Solo se puede completar una solicitud confirmada». Todo correcto.

### 15.3 Bloque B · Fotografías y documentos — **SUPERADO** (con una limitación de prueba)
- **Fotos:** la API devuelve `s.fotos = [{ orden, url }]` (`publica()`, `adminSolicitudControlador.js:11`; el orden sale de `foto_solicitud.orden`). La vista usa esas `url` y `orden` tal cual, sin calcular índices ni rutas. Solo acepta la URL si cumple `/api/admin/solicitudes/<n>/fotos/<n>` (defensa ante una URL manipulada: `javascript:` o externa no llega a `src`/`href`). `alt`: «Foto N de M adjuntada por el cliente a la solicitud nº X». Enlace «Ver la foto N a tamaño completo». Si la imagen falla: «No se pudo cargar la foto N.». Sin fotos: «El cliente no adjuntó fotos.». Socorrismo no muestra el apartado.
- **Aviso «falta una ruta en el servidor»: eliminado**, después de comprobar que las fotos se ven (abajo).
- **Documentos:** «Ver documento de confirmación (PDF)» solo en `confirmada`/`completada`; en `pendiente`, «El documento de confirmación se genera al confirmar la solicitud.»; en `rechazada`, «Una solicitud rechazada no tiene documento de confirmación.». «Ver factura del pedido nº N (PDF)» si `pedido_estado = 'pagado'`; si no, se dice que aún no tiene factura. `abrirPdf()` pide el PDF con la cookie, muestra el error del servidor (JSON) en `#estado`, exige `application/pdf`, abre un `blob:` en otra pestaña y, si el navegador la bloquea, lo descarga; libera la URL con `revokeObjectURL` a los 60 s. 401/403 → pantalla de acceso (como el resto del panel). En demostración: «En la demostración no hay documentos PDF».

**Pruebas reales:**
| Prueba | Resultado |
|---|---|
| Solicitud nº 7 (pedido 7, creada por la API del visitante con 2 PNG ficticios) | 2 imágenes cargadas (320 px), `src` = URL de la API, `alt` correcto; captura en escritorio y a 375 px |
| Solicitud nº 8 (sin fotos) y nº 1 | «El cliente no adjuntó fotos.» |
| Foto inexistente `…/7/fotos/3` | API 404 «Foto no encontrada»; en la vista, «No se pudo cargar la foto 3.» |
| URL manipulada (`javascript:…`, `https://externo…`) | No se crea ni `img` ni enlace; aviso de foto no disponible |
| Sin sesión: lista, foto, documento y factura | 401 «Debes iniciar sesión» (las 4) |
| Documento de la nº 7 (confirmada) y de la nº 3 (socorrismo) | `application/pdf`, 3411 B y 3598 B, empiezan por `%PDF-` y acaban en `%%EOF` |
| Factura del pedido 7 | `application/pdf`, 4141 B, `%PDF-` … `%%EOF` |
| Factura del pedido 3 y del 1 (semillas: «pagado» sin pago aceptado) | 409 «Este pedido todavía no tiene factura: no hay un pago aceptado.», mostrado en el panel; sin blob |
| Documento de nº 8 (rechazada) y nº 1 (pendiente), por la API | 409 «La solicitud todavía no está confirmada.» |
| Factura 99999 / documento 99999 | 404 «Pedido no encontrado» / «Solicitud no encontrada» |
| Respuesta que no es PDF (forzada con `/api/servicios`) | «El servidor no ha devuelto un PDF.»; sin blob |
| Sin conexión (simulada) | «No se pudo conectar con el controlador…» |
| Sesión caducada (respuesta 401 simulada) | Vuelve a la pantalla de acceso con «Debes iniciar sesión»; al recuperar la sesión, el panel se abre |
| Liberación de blobs | 3 de 3 URL revocadas a los 60 s |
| Clic real en «Ver factura» en el navegador integrado | El panel muestra «Documento abierto…», pero el navegador integrado no muestra PDF de `blob:` y lo convirtió en descarga |

**Limitación:** la apertura en pestaña nueva **no se ha visto** en Chrome/Firefox/Edge normales; solo se comprobó que `window.open` recibe el `blob:` correcto y que la alternativa de descarga existe. Comprobarlo a mano en Edge al revisar.

### 15.4 Bloque C · Ofertas — **SUPERADO**
«Borrar» con confirmación (avisa de que una oferta ya usada no se puede borrar), recarga del listado, mensaje del servidor y doble clic bloqueado. 404 → recarga. Nombres accesibles: «Editar/Quitar/Reactivar/Borrar la oferta <título>».

**Pruebas reales:**
| Prueba | Resultado |
|---|---|
| Alta con descuento de 999 € | Error junto al campo: «El descuento no puede superar el importe de la reserva.» |
| Alta (10 %, Piscinas, diciembre) | «Oferta guardada.»; `/api/ofertas/activas` la publica con 45,00 € |
| Edición del título | Guardada y listada |
| Desactivar / reactivar | «Quitada» / «Activa» |
| Borrar una oferta usada (pedido ficticio nº 8, solicitud nº 9 con `oferta_id = 1`) | 409 «La oferta ya se ha usado en solicitudes. Desactívala en lugar de borrarla.»; sigue en la tabla |
| Cancelar el borrado | 0 `DELETE` |
| Borrar con dos clics seguidos | 1 solo `DELETE /api/admin/ofertas/2`; «Oferta borrada.» y listado recargado |
| Limpieza | La oferta de prueba quedó **quitada** (no se puede borrar: la usa la solicitud nº 9), para no alterar los importes locales |

**Pruebas de demostración:** alta, edición, quitar, reactivar, borrado cancelado y borrado. Correcto.
No probado: 404 al borrar una oferta ya borrada desde otra pestaña (usa el mismo camino que el 404 de solicitudes).

### 15.5 Edición de servicios e importes — **sin API (no se ha hecho nada en la vista)**
Comprobado en el código: `controlador/rutas/servicios.js` solo tiene `GET /api/servicios`, y `rutas/admin.js` no tiene ninguna ruta de servicios. Los importes se cambian hoy por SQL (`controlador/bd/servicios_produccion.sql`). No se ha inventado ninguna API ni se simula que se guarde nada.
Requisitos propuestos para Marcos (a confirmar con él):
- `GET /api/admin/servicios` → `[{ id, nombre, tipo_solicitud, importe_fijo, activo? }]`.
- `PUT /api/admin/servicios/:id` con `{ importe_fijo }` (y, si se decide, `nombre`/`descripcion`), protegido con `exigirRol('administrador')`.
- Validación: importe decimal con 2 decimales, > 0 y con un máximo razonable; errores `{ ok:false, campos: { importe_fijo } }` (400), 404 si no existe.
- Regla de negocio a decidir: un cambio de importe no debe alterar pedidos ya creados (el importe ya se guarda en `solicitud.importe`) y las ofertas «importe» no pueden superar el nuevo importe (`validarCompleta` de ofertas).
- Con eso, la vista necesita una sección «Servicios» con una tabla y un formulario por fila (reutilizando `formulario()`).

### 15.6 Pruebas automáticas (`npm test`, Node 22.20)
| Pasada | Resultado |
|---|---|
| 1ª completa (con los cambios de la vista, antes de las pruebas reales) | 347 comprobaciones, **5 fallos**: los 4 de PDF + «el cliente recibe el aviso del rechazo, sin adjunto» (`pruebas/cuentas_y_documentos.js:303`) |
| `npm test -- cuentas`, dos veces seguidas | 171 comprobaciones, 4 fallos cada vez (solo los de PDF) |
| 2ª completa (código final de la fase) | 347 comprobaciones, **4 fallos** (solo los de PDF) |

- **4 fallos preexistentes (entorno, Node 22.20, sección 10):** «detalla cada solicitud con su importe en euros y el total», «el total suma todas las líneas», «con una sola línea cabe en una página», «los caracteres que no están en WinAnsi salen como «?» y los típicos (— “ ” €) se conservan».
- **Fallo intermitente del correo de rechazo (1 de 4 ejecuciones de esa batería).** `npm test` solo ejerce el controlador (no carga `vista/`), así que no lo causa la fase 2.
  **Hipótesis, no demostrada:** condición de carrera. `adminSolicitudControlador.js:69` llama a `documentos.alRechazar(resultado)` sin `await`; `alRechazar` llama a `correo.enviar()`, que en modo archivo escribe el `.eml` con `await fs.mkdir` + `await fs.writeFile` (`logica/correo.js:102-104`). La respuesta 200 sale antes de que termine esa escritura, y la prueba lee la carpeta de correos de forma síncrona justo después (`correos()`, l. 120; comprobación en l. 302-303). Si el disco tarda, el correo aún no está y la prueba falla. Es coherente con que no se reproduzca al repetir. No se ha modificado ni el controlador ni la prueba. Posibles arreglos para Marcos: esperar al correo en la prueba (reintentar unos ms) o devolver la promesa en el controlador solo en pruebas; el envío sin esperar es intencionado («SMTP puede tardar», `documentoControlador.js:55`).
- Registros de las pasadas: carpeta temporal de la sesión (fuera del repositorio).

### 15.7 Revisión del diff
- **Acciones y transiciones:** coinciden con el controlador (tabla 15.2). Los 409 del servidor siguen siendo la referencia.
- **Autorización:** fotos y PDF por GET del mismo origen con la cookie de sesión; las rutas exigen administrador (401 comprobado). Ningún dato de archivo sale del servidor más allá de la URL.
- **Respuestas HTTP incorrectas:** `api()` y `abrirPdf()` transforman 4xx/5xx en el mensaje del servidor o uno genérico con el código; 401/403 → acceso.
- **Tipo de documento:** se exige `blob.type === 'application/pdf'` antes de crear la URL.
- **Blobs:** se revocan a los 60 s (también en la descarga alternativa).
- **XSS:** todo el texto con `textContent` (`nuevo()`); sin `innerHTML`; URL de fotos validadas por patrón; CSP sin cambios (sin scripts ni estilos en línea).
- **Acciones simultáneas:** `ocupado` por detalle + botones desactivados; el servidor rechaza con 409 lo que llegue tarde.
- **Accesibilidad:** nombres accesibles que empiezan por el texto visible (WCAG 2.5.3); encabezados «Fotos adjuntas / Acciones / Documentos»; `alt` descriptivo; mensajes en `role="status"`; teclado: Tab llega a «Rechazar solicitud» con foco visible, Enter y Espacio activan, y el foco vuelve al botón tras un error (corregido en esta fase: antes quedaba en `body` al desactivar el botón; afectaba también a los botones previos de `boton()`).
- **Móvil 375 px:** sin desbordamiento horizontal de la página; las tablas se desplazan dentro de su contenedor (igual que antes); fotos y botones caben.
- **Demostración y servidor:** mismas transiciones y mensajes; la demostración no tiene fotos ni PDF y lo dice.
- **Regresiones:** las demás secciones cargan; el único cambio de comportamiento previo es que «Confirmar» pide ahora confirmación.

### 15.8 Dependencias pendientes
- **Marcos:** API de edición de servicios e importes (15.5); revisar el fallo intermitente del correo de rechazo (15.6); los 4 fallos de PDF con Node 22.20 (sección 10).
- **Juan:** abrir un PDF del panel en Edge/Chrome normal para confirmar la pestaña nueva (15.3).
- Datos locales de prueba creados en esta fase (ficticios): pedidos 7 y 8, solicitudes 7, 8 y 9, oferta 1 (quitada); estados cambiados de las solicitudes 2, 3, 7 y 8. Se pueden reponer las semillas con `bd/semilla_solicitudes_local.sql`.

### 15.9 Estado de la fase
**Fase 2 completada en la vista**: bloques A, B y C superados con el controlador real; edición de servicios bloqueada por falta de API (documentada). No se inicia la fase 3.

## 16. Fase 3 · Privacidad y cookies (11/12/2026, rama `vista-correcciones-finales`)
**Archivos:** nuevos `vista/privacidad.html` (copia del borrador de Marcos `informes/legal/privacidad.html`, sin el comentario de instrucciones, con aviso «borrador académico» y una fila más de almacenamiento) y `vista/aviso-cookies.js`; modificados `vista/index.html` (4 casillas con enlace en pestaña nueva, línea informativa en encuesta y confirmación, aviso de cookies, pie con enlaces), `vista/estilo.css` (aviso, foco visible, `mark`, texto oculto) y los dos informes. Controlador, base de datos y `admin.html` sin tocar.

**Cookies reales:** `connect.sid` (técnica, propia, HttpOnly, SameSite=Lax, Secure si hay HTTPS, de sesión; verificado en `controlador/servidor.js:103`); `sessionStorage`: `monfergra-pedido` y, en demostración, `monfergra-demo-*`; `localStorage`: `monfergra-aviso-cookies` (solo recuerda que se cerró el aviso). Sin analítica, publicidad, terceros ni dependencias nuevas. La CSP del servidor es `default-src 'self'`.

**Decisión:** solo hay cookies necesarias (art. 22.2 LSSI), así que el aviso es informativo y no hay consentimiento. Si se añade algo no necesario, habrá que pedir consentimiento antes de activarlo.

**Pruebas (servidor local ya en marcha, datos ficticios):** enlaces del pie y de la casilla (`target=_blank`, `rel=noopener`); enviar sin casilla muestra el error y conserva el dato; aviso visible, se cierra, no reaparece al recargar; carrito (Carrito (1)) y sesión OK; `admin.html?demo=1` carga; 375 px sin desbordamiento en `privacidad.html` e `index.html`; una sola `h1`. `npm test`: 347 comprobaciones, 4 fallos (los PDF conocidos de Node 22.20); no apareció el fallo intermitente del correo de rechazo. No probado: teclado completo, modo demostración del visitante sin servidor, ni `admin.html` con aviso (no lo lleva; es solo personal).

**Datos pendientes del cliente (siguen como `<mark>`):** NIF, domicilio, correos de contacto y privacidad, teléfono, proveedores de alojamiento, correo y pago, plazo de conservación (propuesta: 1 año), HTTPS y UE. Fecha de la política. Además: texto de «condiciones de la reserva» y quién atiende los derechos (no hay borrado automático).

**Estado:** implementación técnica completada. Validación legal **pendiente**; no apta para publicación hasta rellenar los datos y revisarla el cliente. Criterio «Privacidad y cookies»: cumplido en la vista como borrador.

## 17. Fase 4 · Accesibilidad (11/12/2026, rama `vista-correcciones-finales`)
Resuelto el contraste de `#pasos ol` (`estilo.css:45`, `#595959`, 6,71:1), el borde de los campos (`estilo.css:11` y `:37`, `#767676`), el foco inicial (`vista.js:75-80,134-136`) y el foco al cerrar el aviso de cookies (`aviso-cookies.js:12-13`). axe: 35 estados, de 6 con fallos a 0. Lighthouse Accesibilidad: 100 en 3 páginas. `npm test`: 347 comprobaciones, 4 fallos conocidos (sin cambios). Informe y evidencias: `informes/accesibilidad-final.md` y `informes/evidencias-accesibilidad/`.
Criterio de accesibilidad: **cumple en gran parte**; faltan lector de pantalla, panel real, WAVE/TAW y PDF accesibles (Marcos). Cambia la fila «Accesibilidad» de la matriz (sección 5) de «A medias» a «Cumple con pruebas pendientes».

### 17.1 Complemento de la fase 4: panel real (11/12/2026)
axe en 17 estados del panel real (resumen, listados, ofertas, históricos y 4 detalles con fotos, documentos, pendiente, confirmada y rechazada): 0 violaciones. Alt de fotos, nombres de botones, anuncio del 409 y teclado comprobados. Corregido un fallo real: tras un 404/409 el foco caía en `<body>` (`vista/panel.js:160-163`). No comprobados: lector de pantalla y zoom real al 200 %. Conformidad WCAG completa **no demostrada**. Detalle: `informes/accesibilidad-final.md`, sección 13.

## 18. Fase 5 · Responsive y navegación móvil (11/12/2026, rama `vista-correcciones-finales`)
Confirmado el problema de 6.5: cabecera de 177 px a 375 px (215 a 320, 140 a 768) por los 7 enlaces apilados, y enlaces de ~21 px de alto (WCAG 2.5.8). Corregido con un menú plegable sin librerías (`index.html`, `vista.js`, `estilo.css`): botón «Menú» con `aria-expanded` y `aria-controls`, cierre con Escape y al elegir sección, sin foco en enlaces ocultos, correcto al redimensionar; corte a 52 rem para que la tablet vertical también lo use. Enlaces sueltos y casillas ampliados a ≥ 24 px.
Resultado: 252 mediciones (7 resoluciones, 28 estados), 0 desbordes, 0 imágenes deformadas, 0 objetivos pequeños; cabecera de 88 px en móvil y tablet vertical. axe: 35 estados y menú abierto/cerrado, 0 violaciones. Detalle y guion de defensa en `informes/responsive-final.md`.
Pendiente: zoom real al 200 %, lector de pantalla, móvil físico y panel con sesión real a anchos pequeños. Criterio de responsive: **cumple**.

## 19. Fase 6 · Integración completa (11/12/2026, rama `vista-correcciones-finales`)
Recorridos completos de Obras, Piscinas y Socorrismo con el servidor y MariaDB locales (validaciones, fotos, carrito, pedido, pago rechazado y aceptado, factura PDF, panel, cita, documento, completar, rechazo, correos `.eml` y BD), casos alternativos (doble clic, 404/409, sesión caducada, documentos ajenos, validación del servidor), funciones existentes y panel real a 375, 768 y 1366 px (45 mediciones, 0 desbordes). GitHub sin cambios remotos.
**Regresión corregida:** si la oferta cambiaba entre el carrito y el pedido, la pasarela mostraba la línea a 45,00 € y el total a 50,00 €; ahora la vista usa los importes del pedido (`vista/visitante.js`). `npm test`: 347 comprobaciones, los 4 fallos conocidos. Matriz actualizada (sección 5). Detalle, guía de hosting, checklists y dependencias: `informes/integracion-final.md`.

## 20. Fase 8.1 · A-01 de la auditoría de Codex (11/12/2026, rama `vista-correcciones-finales`)
**Corrige la regresión dada por resuelta en la sección 19.** Aquella corrección solo cubría el caso con API disponible. Si fallaba `GET /api/pedidos/:id` después de un POST correcto, la vista volvía a los importes del carrito (45 € en la línea y 50 € en el total, también tras recargar). Además, las líneas se emparejaban con el carrito por posición. Ahora la pasarela solo muestra líneas, importes, total y estado del pedido persistido, identificados por el nº de solicitud. Si la consulta falla, conserva el número y el total confirmados, avisa, ofrece reintento y no deja pagar. Avisa también si el importe confirmado difiere del carrito. Contrato de la API sin cambios. Archivos: `vista/visitante.js`, `vista/index.html` y `vista/estilo.css`.
Pruebas A–L superadas con servidor y MariaDB locales y datos ficticios, con un 503 real en el GET provocado por proxy. `npm test` con Node 24.22.3: **347/347**. Detalle, líneas, limitaciones y evidencia: [`resolucion-auditoria-codex.md`](resolucion-auditoria-codex.md) · [captura del 503](evidencias-a01/pago-503.jpg).

## 21. Fase 8.2 · A-02 y A-09 de la auditoría de Codex (11/12/2026, rama `vista-correcciones-finales`)
**A-02.** La vista contaba los espacios en el máximo de 15 del teléfono y rechazaba `+123 456 789 012 345`, válido en el servidor (9 a 15 cifras, hasta 20 caracteres). Ahora `vista/vista.js` usa la misma regla y los tres teléfonos y el campo de contacto de `vista/index.html` llevan `maxlength` y `pattern` equivalentes. Tras un 400 con errores de campo, el foco va al primer campo inválido en el orden del formulario (visible y existente), conservando valores y `aria-describedby`. Validadores del controlador sin tocar. 11 valores comparados con el servidor en 3 formularios, formulario vacío y envío real por teclado.
**A-09.** El indicador marcaba «✓ Pago» por la posición de la ruta. Ahora `vista/visitante.js` muestra «Pago pendiente», «✗ Pago rechazado», «✓ Pago aceptado» (solo si el servidor aceptó) o «? Pago sin confirmar» (consulta del pedido fallida), con símbolo y texto. El pedido persistido sigue siendo la fuente de verdad; A-01 comprobada con un 503 real por proxy y recuperación. Demostración probada sin API.
**Pruebas.** axe-core 4.14.1: 0 violaciones en 11 estados a 1024 y 375 px. `npm test` con Node 24.22.3: **347/347**. Limitación: tras recargar con un rechazo previo se ve «Pago pendiente» porque el GET del pedido no informa del último intento (mejora opcional para Marcos). Detalle, líneas y tablas: [`resolucion-auditoria-codex.md`](resolucion-auditoria-codex.md), sección 8.2. No se inicia la 8.3.

## 22. Fase 8.3 · A-03 y A-08 de la auditoría de Codex (12/12/2026, rama `vista-correcciones-finales`)
**A-03.** «Ventas del mes» sumaba en el navegador solo los 200 primeros pagos y el histórico de presupuestos filtraba por servicio después de recibir 200 filas. La API ya devolvía `suma` (solo pagos aceptados, sin límite) y admitía `servicio`, `limite`, `offset` y `total`. Ahora `vista/panel.js` muestra la `suma` del servidor y el histórico envía todos los filtros al servidor y pagina de 50 en 50 con «Página anterior/siguiente», resumen del rango, foco útil y retirada del listado si falla la consulta. Con 271 pagos y 248 presupuestos ficticios en una base temporal: base, API e interfaz coinciden (3 322,50 € frente a 2 899,75 € del código anterior; 7 presupuestos de Piscinas frente a 1). Paginación completa: no depende de ninguna API nueva. **Resuelto.**
**A-08.** El PDF del panel se abría con `window.open` después de la descarga; con una respuesta lenta el navegador lo bloqueaba, se descargaba solo y el aviso decía «Documento abierto». Ahora quedan enlaces explícitos «Abrir…» y «Descargar…» del documento preparado, el aviso distingue abierto, preparado, descarga iniciada y error, el foco va a «Abrir» cuando no se pudo abrir, y la URL blob se libera al cambiar de documento, de sección o de sesión. Probado en Edge 158 automatizado con sesión de administrador de pruebas: inmediata, 6,5 s, emergentes bloqueadas, teclado, descarga real, 401/404/409, no PDF, red, repetición, cambio de sección y demostración. **Resuelto** (repetir a mano en el Edge habitual).
**Además:** foco tras «Filtrar» (quedaba en `<body>`) y tablas de históricos desplazables con teclado en móvil (axe `scrollable-region-focusable` a 375 px). axe-core: 0 violaciones en las pantallas modificadas a 1024 y 375 px. Regresión del administrador correcta. `npm test` con Node 24.22.3: **347/347**. Archivos: `vista/panel.js`, `vista/admin.js`, `vista/demo-admin.js`. Detalle: [`resolucion-auditoria-codex.md`](resolucion-auditoria-codex.md), sección 8.3. No se inicia la 8.4.

## 23. Fase 8.4A.1 · R-01 e integración de C1 (12/12/2026, rama `vista-correcciones-finales`)
**Integración.** Se fusionó `origin/main` con el commit de Marcos `f04b7d6` (C1: el pago y la factura no cuentan las solicitudes rechazadas) en el merge local `5493e8f`, sin conflictos y sin tocar el controlador. Origen de los hallazgos: [`reauditoria-codex-final.md`](reauditoria-codex-final.md).
**R-01 (P1).** Una respuesta tardía del pago de un pedido anterior borraba el pedido nuevo de la pestaña. Ahora cada respuesta, error, `catch` y `finally` del pago se asocia al pedido que lo originó y, si la pestaña ya tiene otro, no toca su referencia, importes, botones, estado ni navegación; solo avisa nombrando el pedido anterior. Probados aceptado, rechazado, 409, 404 (simulado) y error de red tardíos, `finally` con el pago nuevo en curso, respuestas fuera de orden y demostración; un solo pago aceptado por pedido en la base. Limitación: en el caso fuera de orden el aviso del pedido anterior queda en la pasarela, ya fuera de la vista. **Resuelto.**
**C1 (P1, dependencia).** La pasarela lista y suma solo lo no rechazado, verifica el total del servidor, avisa de los rechazos y del caso «todo rechazado», muestra el motivo del 409 y avisa si el importe cobrado no es el mostrado. Rechazo antes de pagar: 70 € coherentes en desglose, pago y factura. Dos problemas del controlador, con reproducción para Marcos: **C1-a**, con la pasarela abierta el visitante confirma 120 € y el servidor cobra 70 € (la vista solo puede avisar después, porque `POST /api/pagos` no recibe el importe mostrado); **C1-b**, se puede rechazar una línea de un pedido pagado: el pago (120 €) y la factura guardada no cambian, pero `GET /api/pedidos/:id` pasa a `total 70.00` y una factura regenerada conserva el número con 70 € y sin el concepto cobrado. **Integrado en la vista, no cerrado.**
**Pruebas.** `npm test` con Node 24.22.3 sin parches: **351/351** (347 + 4 de Marcos). Regresión de A-01 (45 € → oferta retirada → 50 €, 503, recarga, recuperación y pago): correcta. Archivo: `vista/visitante.js`. Detalle, tablas y reproducciones: [`resolucion-auditoria-codex.md`](resolucion-auditoria-codex.md), sección 8.4A.1. No se inicia la 8.4B.

## 24. Fase 8.4A.2 · Validación del detalle del pedido (12/12/2026, rama `vista-correcciones-finales`)
**P1.** Un detalle HTTP 200 sin total válido mostraba «NaN €» y dejaba pagar (hallazgo de [`verificacion-final-r01.md`](verificacion-final-r01.md)). Causa: `Number(total)` daba `NaN` y la comparación de importes resultaba falsa. Ahora `vista/visitante.js` valida los importes en un solo sitio, compara en céntimos enteros, exige un estado de pedido conocido y descarta un desglose guardado que no cuadre. Con datos inválidos conserva el pedido, bloquea el pago y ofrece «Reintentar». **Resuelto.**
**Pruebas.** 16 casos de aceptación y regresiones (503, rechazo y reintento, respuesta tardía, demostración): 48/48 en Edge; sin POST de pago con datos inválidos. axe-core 4.14.1: 0 violaciones en los estados de error. `npm test` con Node 24.22.3: **351/351**. **C1-a y C1-b** siguen abiertos (Marcos). Detalle y limitaciones: [`resolucion-auditoria-codex.md`](resolucion-auditoria-codex.md), sección 8.4A.2. No se inicia la 8.4B.

## 25. Fase 8.4A.3 · Pedidos válidos de importe cero (12/12/2026, rama `vista-correcciones-finales`)

**P1.** Una oferta del 100 % genera un pedido de 0,00 € que el controlador admite y la vista bloqueaba (hallazgo de [`verificacion-final-importes.md`](verificacion-final-importes.md)). Causa: `cuadra()` exigía una suma mayor que cero. Se elimina solo ese requisito: «nada que pagar» es no tener líneas sin rechazar, no sumar cero. Los detalles inválidos o incoherentes siguen bloqueados. **Resuelto en la vista.**

**Pruebas.** 14 casos de aceptación y regresiones de A-01, R-01 y A-09: 51/51 en Edge 159 con Node 24.22.3 y MariaDB aislada. `npm test`: **351/351**. La demostración no calcula ofertas. **C1-a y C1-b** siguen abiertos (Marcos). Detalle y limitaciones: [`resolucion-auditoria-codex.md`](resolucion-auditoria-codex.md), sección 8.4A.3.

## 26. Fase 9 · Integración con el controlador del 12/12 (12/12/2026, rama `vista-correcciones-finales`)

**Integración.** Se fusionó `origin/main` (`76c848c`, «Parte de repaso 12/12») en el merge local `207a044`, sin conflictos y sin tocar el controlador.

**Cambios en la vista.** Commits `067ec17` y `7808d43`:
- pedidos de 0,00 € explicados y sin cobro;
- 409 del pago sin perder la referencia;
- aviso de pedido cancelado;
- solicitudes sin pagar marcadas y sin confirmación;
- límites de la cita y de socorrismo;
- ofertas que no dejan la reserva en 0 €;
- valor real de las condiciones;
- foco tras los errores 403 y 429.

**Comprobado.**
- Batería del controlador con Node 24.22.3 oficial: **464/464**.
- Navegador a 375 px con el controlador fusionado y datos ficticios.
- axe-core 4.14.1: **0 violaciones** en los estados modificados.

**Pendiente.**
- Marcos: C1-a, C1-b, C1-c y M15 intermitente con Node 22.
- Cliente: reservas gratuitas y texto de las condiciones.
- Lector de pantalla y zoom al 200 %.

Detalle: [`integracion-controlador-12-12.md`](integracion-controlador-12-12.md).
