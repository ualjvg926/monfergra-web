# MONFERGRA · Revisión final (fases 0 y 0.1) · 11/12/2026

Documento de continuidad entre sesiones de trabajo de la vista (Juan). Contrasta el informe de Marcos `revision_hoja_evaluacion_09-12.pdf` (fuera del repositorio: `Universidad/TW/`, carpeta que contiene `monfergra-web/`) con el código de `main` a fecha 11/12/2026.

## 0. Estado actual (resumen para la siguiente sesión)

| Elemento | Estado (11/12/2026, fase 0.1) |
|---|---|
| Commit de referencia | `06159a9` (= `origin/main`) |
| Rama activa | `vista-correcciones-finales` (creada desde `06159a9`, sin commits, sin publicar) |
| Cambios locales | fase 1: `vista/visitante.js`, `vista/index.html`, `informes/juan-frontend.md` (sin commit) y este documento (sin seguimiento) |
| Node / npm | 22.20.0 / 10.9.3 |
| MariaDB | 10.4.32 (XAMPP, `C:\xampp`), puerto 3306 |
| Pruebas (`npm test`) | **347 ejecutadas: 343 superadas, 4 fallidas** (fallos del entorno, ver sección 10) |
| Base local `monfergra` | creada con datos ficticios del repositorio (sección 11) |
| `controlador/.env` | creado (desarrollo, pasarela simulada, correo en modo archivo); excluido de Git |
| Servidor | `npm start` → `http://localhost:3000`, arranca sin avisos |
| Pruebas de navegador | **disponibles** (visitante y panel con datos reales locales) |
| Siguiente paso | Fase 2 (panel), pendiente de autorización; la fase 1 está hecha en la vista, con dependencias de correo (sección 14) | Preparado con ayuda de Claude Code; las comprobaciones son lecturas de código y comandos reales, salvo donde se indica.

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
| Administrador (CRUD y listado) | 10 % | Casi | **Confirmado lo que falta** (ver 6.2) | 2 |
| Seguridad (≥ 5) | 5 % | Cumple | Cumple en código | — (Hiba) |
| AJAX y JSON | VA | Cumple | Cumple | — |
| Pago | VA | Cumple | Cumple (pasarela simulada) | — |
| Cita | VA | Cumple | Cumple | — |
| Responsive | VA | Cumple | Cumple; sin menú móvil | 5 |
| PDF y correo | VA | A medias | Vista corregida (fase 1): descarga la factura real. **Correo SMTP sin probar** (faltan datos) | 1 hecha |
| Accesibilidad | VA | A medias | **Contraste `#767676` sigue**; sin informe TAW/WAVE/Lighthouse | 4 |
| Cookies y privacidad | VA | No cumple | Borrador listo en `informes/legal/`; **nada en `vista/`** | 3 |
| Multi-idioma | VA | No cumple | No cumple (se recomienda no hacerlo) | — |

## 6. Problemas confirmados en el código actual

### 6.1 PDF y correo (fase 1)
- `vista/visitante.js:193`: `#justificante` hace `window.print()`. `resolverPago()` (l. 167) no guarda `pago.factura_url`, que el servidor devuelve en `POST /api/pagos` cuando el pago es aceptado (`pagoControlador.js:39`). En modo demostración no hay factura: ahí hay que conservar `window.print()`.
- Correo real: no hay `controlador/.env` en este equipo (tampoco se ha leído). Las variables existen en `.env.ejemplo`: `CORREO_MODO`, `SMTP_*`, `CORREO_DE*`, `CORREO_AVISOS`, `EMPRESA_*`. Necesita cuenta real (Hiba/Marcos) y datos del cliente.

### 6.2 Panel del administrador (fase 2)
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
| Ruta para editar servicios/importes | Marcos | Edición de servicios desde el panel |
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
| 2 | Panel: rechazar, completar, ver documento, fotos, factura, borrar oferta; quitar aviso obsoleto; demostración coherente | `vista/panel.js`, `vista/demo-admin.js` | Edición de servicios: Marcos |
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
