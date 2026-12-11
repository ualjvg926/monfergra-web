# MONFERGRA · Integración final (fase 6) · 11/12/2026

Equipo 10 · Tecnologías Web · entrega 14/12/2026. Preparado con ayuda de Claude Code; Juan encargó y autorizó la fase y la sesión de administrador ya estaba iniciada en el navegador integrado. Solo datos ficticios (correos `.test`, fotos generadas en el navegador). No se tocó `controlador/`, `modelo/` ni `sistemas/`. Detalle de fases anteriores: `revision-final-09-12.md` (secciones 14-18), `accesibilidad-final.md`, `responsive-final.md`.

## 1. Entorno y referencia

| Elemento | Valor |
|---|---|
| Rama / commit de referencia | `vista-correcciones-finales` en `d112306` (fase 5) |
| Equipo | Windows 11, Node 22.20.0, npm 10.9.3, dependencias del controlador presentes (`npm ls` correcto, no se reinstaló nada) |
| MariaDB | 10.4.32 (XAMPP), base `monfergra` con 19 tablas, columnas `contacto_*` y tabla `sesion` presentes |
| Servidor | `node servidor.js` (PID 5376) en `:3000`, arrancado a las 19:02:28, después del último cambio de `controlador/` (18:11) y de `.env` (19:02:15). Sirve `vista/` como estático, así que la vista servida es la del disco |
| Configuración | Desarrollo (sin `NODE_ENV`), `PASARELA=simulada`, `CORREO_MODO=archivo`, sesiones en BD. De `.env` solo se leyeron los **nombres** de las variables |
| Modelo | `monfergra_hosting.sql` coincide byte a byte con lo que genera `sql_hosting.js` a partir de `monfergra.sql` + `sesiones.sql` (comprobado sin escribir el archivo) |

## 2. Estado de GitHub

- `git fetch --prune`: `origin/main` = `06159a9` (Marcos, 10/12 10:27) y `origin/vista-conexion-api` = `5c4fcbb`. **No hay commits nuevos** de Marcos, José, Hiba ni Javi desde la fase 0, ni ramas remotas nuevas.
- Rama local: 6 commits por delante de `origin/main`, 0 por detrás → no hace falta incorporar nada ni hay incompatibilidades. Sin merge, rebase ni push.
- Commits de las fases presentes: `644ea85` (1), `81eeeec` (2), `acf694e` (3), `468eebb` y `61131e4` (4), `d112306` (5).

## 3. Recorridos completos (bloques A-C) — real con servidor y MariaDB locales

| Paso | A · Obras | B · Piscinas | C · Socorrismo |
|---|---|---|---|
| Validación vacía / incorrecta | 6 avisos; teléfono y correo incorrectos; `.txt` y 6 fotos rechazados; datos conservados | 6 avisos; teléfono, correo; 6 fotos rechazadas | 8 avisos; fin anterior al inicio; inicio pasado; sin horario |
| Fotos | 2 PNG | 1 JPEG | — (no aplica) |
| Importe en formulario y carrito | 50,00 € | 50,00 € | 50,00 € |
| Pedido / pago | nº 14, doble clic → 1 `POST`; pago aceptado (doble clic → 1 `POST`) | nº 15, **rechazado** → reintento → aceptado; facturación distinta del contacto | nº 16 junto con otra solicitud de Piscinas (dos personas de contacto), 100,00 € |
| Justificante PDF | `FAC-2026-000012`, `application/pdf`, descarga desde el botón | `FAC-2026-000014`; con el pago rechazado, 409 y sin botón | `FAC-2026-000016`: dos líneas (con las fechas 01/07-15/07/2027) y total 100,00 € |
| Panel: datos y fotos | contacto, localidad, descripción, 2 fotos cargadas | contacto de la solicitud (no el de facturación), foto cargada | piscina, inicio, fin, horario, observaciones; sin apartado de fotos |
| Confirmación | cita 21/12/2026 10:30 (fecha vacía bloqueada) | cita 22/12/2026 09:15; servidor rechaza fecha pasada, vacía o inválida (400 con `campos`) | «Confirmar socorrismo» sin fecha |
| Documento | `PRE-2026-000013` | `PRE-2026-000015` | `PRE-2026-000017` |
| Completar | sí | sí | sí |
| Correos `.eml` | justificante a `lucia.obras@…`, cita con PDF | justificante al correo de **facturación**, cita al de **contacto** | justificante y «Reserva confirmada» con PDF |
| BD | pedido `pagado`, pago aceptado 50,00, 2 filas en `foto_solicitud`, solicitud `completada` con fecha de visita | 2 pagos (rechazado + aceptado), contacto y facturación separados | `solicitud_socorrismo` con las fechas y horario exactos |

Diferencia socorrismo / cita técnica: socorrismo no pide fecha al confirmar (las fechas las elige el cliente), no admite fotos, su documento es «Reserva confirmada» y no aparece en el histórico de presupuestos (solo visitas técnicas, por contrato del servidor); se consulta en el Buscador.

## 4. Bloque D · Casos alternativos

| Caso | Resultado |
|---|---|
| Pago rechazado y reintento (también tras recargar la página: aviso «pedido nº 21 sin pagar») | OK |
| Doble clic en «Confirmar y pagar», «Simular pago aprobado» y «Rechazar solicitud» | 1 petición cada uno |
| Pagar otra vez un pedido pagado / ajeno / inexistente; pedido con carrito vacío | 409 / 404 / 404 / 409 |
| Varias solicitudes con contactos distintos en un pedido | OK (pedidos 16 y 21) |
| Sesión caducada (sesión de prueba propia, caducada en la tabla `sesion`) | carrito vacío, pedido 409 «El carrito está vacío», panel 401 |
| Documentos ajenos: factura de otro pedido con otra sesión o sin cookie; documento, foto y factura del panel sin sesión | 404 / 401 |
| Errores HTTP: ruta inexistente, JSON mal formado | 404 y 400 con mensaje en español |
| Validación del servidor saltándose la vista | 400 con `campos` (fechas, teléfono, descripción, servicio) y el carrito no cambia |
| Rechazo (nº 18) | correo de rechazo al contacto; desaparece de pendientes |
| 409 real: nº 17 confirmada desde otra pestaña y «Rechazar» en la primera | 409 «La solicitud ya no está pendiente», listado recargado, foco en la zona de trabajo |
| Contacto, encuesta | errores junto al campo, envío correcto, aparecen en el panel |
| Encuesta publicada / retirada | aparece y desaparece de la portada |
| Obra destacada (alta con foto, quitar destacado, borrar) | aparece en «Trabajos destacados»; borrada al final |
| Oferta 10 % Piscinas reactivada | portada, formulario (45,00 € «oferta aplicada»), carrito, pedido 17, pago y factura en 45,00 €; quitada al final |
| Chat del administrador | abre la conversación, no leídos a 0, respuesta vacía bloqueada y respuesta enviada |
| Históricos y filtros | estado, servicio, texto; pagos con estado |
| Autenticación | acceso incorrecto 401 «Usuario o contraseña incorrectos.», vacío 400 con `campos`, `yo` sin sesión 401 (1 solo intento fallido para no activar el freno) |

## 5. Regresión encontrada y corregida

**Importe de la línea distinto del total** si la oferta cambia entre el carrito y el pedido. El servidor recalcula el importe al crear el pedido (`pedidoControlador.js:47`), pero la vista mostraba en la pasarela y en el resultado el importe guardado en el carrito: pedido 18 → línea «45,00 €» y «Total a pagar: 50,00 €» (pago y factura correctos, 50,00 €).
**Corrección** (`vista/visitante.js`, envío de facturación y `resumenPedido`): tras crear el pedido se lee `GET /api/pedidos/:id` y se usa el importe de cada solicitud (mismo orden que el carrito: `ORDER BY s.id`); si la lectura falla se conserva el resumen anterior. **Reprobado tras recargar** (pedido 20): línea y total 50,00 €. Pedido normal de dos líneas (nº 21) sin cambios. Modo demostración: llama a `resumenPedido()` sin argumentos, igual que antes.

## 6. Bloque E · Accesibilidad y responsive (comprobación representativa)

- **Panel real autenticado** a 375×667, 768×1024 y 1366×768: 15 estados (resumen, pendientes, detalle pendiente con formulario de fecha, detalle completado con 2 fotos y documentos, detalle de socorrismo, buscador, conversaciones, conversación abierta, contacto, obras, alta de obra, ofertas, encuestas, dos históricos) → **45 mediciones, 0 desbordes de página**, todas las tablas dentro de su caja con desplazamiento, fotos cargadas y ajustadas (257/347/389 px). Captura revisada a 375 px.
- Único objetivo menor de 24 px: los enlaces «Ver la foto N a tamaño completo» (17 px de alto). Cumplen la excepción de espaciado de WCAG 2.5.8 (el objetivo más cercano está a 55 px); no se cambian.
- **Visitante con menú móvil** a 375 px: abrir, elegir sección (se cierra), 7 rutas del recorrido sin desbordes, cabecera de 88 px, Escape cierra y devuelve el foco al botón.
- **PDF en Edge**: `FAC-2026-000016.pdf` abierto en Microsoft Edge (visor integrado): se lee correctamente, con «€», «º» y tildes. Limitación: se abrió el archivo desde disco; la apertura desde el botón del panel (URL `blob:` con la sesión) sigue sin verse en Edge normal, porque la sesión de administrador solo está en el navegador integrado.
- No se repitieron axe, Lighthouse ni las 252 mediciones: el único cambio de la fase es lógica sin cambios de estructura ni estilo.

## 7. Bloque F · Importes

- **Fuente de verdad:** `servicio.importe_fijo` en la base (hoy 50,00 € en los tres servicios: datos ficticios de `semilla_local.sql`), menos la mejor oferta activa (`logica/importes.js`). El carrito guarda el importe al añadir; **el pedido lo recalcula** con lo vigente; el pago toma siempre el total del pedido guardado (`pagoControlador.js:32`); factura, panel e históricos leen `solicitud.importe` y `pago.importe`.
- Coherencia comprobada en formulario, carrito, pedido, pago, factura PDF, panel, históricos y BD para 50,00 €, 45,00 € (oferta) y 100,00 € (dos líneas). La vista no tiene importes escritos: los pinta desde `/api/servicios` y `/api/ofertas/activas`.
- Producción: `controlador/bd/servicios_produccion.sql` con marcadores `__IMPORTE_…__` que hacen fallar la importación hasta sustituirlos. **Importes reales: pendientes del cliente.** No se ha modificado ninguno.
- **Sigue sin API de edición de servicios e importes** (`rutas/servicios.js` solo `GET`, nada en `rutas/admin.js`): se cambian por SQL.

## 8. Bloque G · Hosting (sin despliegue real)

GitHub Pages **no** sirve: la aplicación necesita Node.js, MariaDB/MySQL, sesiones y subida de archivos. En Pages la vista solo funciona en modo demostración. Variables admitidas por el código (`process.env` en `controlador/`, sin `pruebas/`): `PUERTO`/`PORT`, `NODE_ENV`, `BD_HOST`, `BD_PUERTO`, `BD_USUARIO`, `BD_CLAVE`, `BD_NOMBRE`, `SESION_SECRETO`, `SESIONES`, `PROXY`, `CARPETA_SUBIDAS`, `PASARELA`, `PASARELA_DEMO`, `CORREO_MODO`, `CORREO_DE`, `CORREO_DE_NOMBRE`, `CORREO_AVISOS`, `SMTP_HOST`, `SMTP_PUERTO`, `SMTP_USUARIO`, `SMTP_CLAVE`, `SMTP_SEGURO`, `SMTP_NOMBRE_LOCAL`, `EMPRESA_NOMBRE`, `EMPRESA_NIF`, `EMPRESA_DIRECCION`, `EMPRESA_TELEFONO`, `EMPRESA_CORREO`. (`SMTP_SEGURO` y `SMTP_NOMBRE_LOCAL` no figuran en `.env.ejemplo`; son opcionales.) `package.json` no fija versión de Node (`engines`): probado con 22.20 (aquí) y 26 (Marcos).

### Puesta en marcha (lo que debe hacer Hiba)
1. Hosting con Node.js y MariaDB/MySQL en la UE (su informe propone Hostinger); raíz de la aplicación `controlador/`, arranque `npm start` (`npm ci` antes).
2. En la base que dé el panel: importar `modelo/monfergra_hosting.sql` (19 tablas, sin `CREATE DATABASE`) y después `controlador/bd/servicios_produccion.sql` **con los importes del cliente**. **Nunca** las semillas `*_local.sql` ni `usuario_local.sql`.
3. Usuario de la base con solo `SELECT, INSERT, UPDATE, DELETE`; zona horaria `Europe/Madrid`.
4. Administrador: `npm run crear-admin` (o `-- --sql` y pegar en phpMyAdmin si no hay consola). Contraseña nueva, fuera de cualquier archivo.
5. `.env` del servidor (fuera de Git): `NODE_ENV=production`, `SESION_SECRETO` aleatorio ≥ 32 caracteres (sin él no arranca), `BD_*`, `PROXY=1` si hay proxy, `CARPETA_SUBIDAS` absoluta fuera de la carpeta del código si el despliegue la reemplaza, `CORREO_MODO=smtp` + `SMTP_*` + `CORREO_DE` + `CORREO_AVISOS`, `EMPRESA_*` con datos del cliente y, para enseñar el pago sin pasarela real, `PASARELA_DEMO=si` (sin él `POST /api/pagos` da 501 en producción).
6. HTTPS del hosting (HSTS y cookie `Secure` se activan solos con HTTPS y `PROXY`).
7. Copias de seguridad de la base y de la carpeta de subidas (fotos, PDF).
8. Actualizar `sistemas/revision-seguridad.md`: sigue marcando «Pendiente» los puntos 1, 3, 4 y 5, ya resueltos en `0ce26bd`.

### Checklist antes del despliegue
- [ ] Importes reales sustituidos en `servicios_produccion.sql`
- [ ] Datos de empresa para `EMPRESA_*` y la política de privacidad (sin `<mark>`)
- [ ] Cuenta SMTP del dominio y destinatario de prueba confirmado
- [ ] `.env` de producción completo (punto 5); ningún secreto en Git
- [ ] `npm test` en verde en el equipo de quien despliega (con Node ≥ 24 no deberían aparecer los 4 fallos de PDF)

### Checklist después del despliegue
- [ ] El servidor arranca sin errores; avisos esperados solo si `PASARELA_DEMO=si`
- [ ] `https://…/api/salud` → `{ok:true}`; `http://` redirige o no se usa
- [ ] Cabeceras: CSP, `X-Content-Type-Options`, HSTS; cookie `connect.sid` con `Secure`, `HttpOnly`, `SameSite=Lax`
- [ ] Catálogo con los tres servicios e importes reales
- [ ] Recorrido de compra con pago simulado → factura PDF descargada
- [ ] Panel: acceso, confirmar, documento PDF, fotos; 6.º acceso fallido → 429
- [ ] `npm run probar-correo -- <destinatario confirmado>` llega con dos PDF
- [ ] Reinicio del servidor: sesiones, fotos y PDF siguen ahí
- [ ] WAVE/TAW sobre la URL pública

## 9. Bloque H · Dependencias externas (verificado el 11/12 por la tarde)

| Responsable | Pendiente | Estado verificado |
|---|---|---|
| Marcos | 4 fallos de PDF con Node 22.20 | **Sigue** (misma pasada, mismos 4 nombres). Sin commits nuevos |
| Marcos | Posible carrera del correo de rechazo | **No reproducida** hoy (1 pasada); hipótesis sin cambios (`adminSolicitudControlador.js:69` sin `await`) |
| Marcos | API de edición de servicios e importes | **No existe** |
| Marcos | Accesibilidad interna de los PDF | **No**: `logica/pdf.js` no genera `/StructTreeRoot`, `/Lang` ni `/MarkInfo` (PDF sin etiquetar) |
| Marcos (nuevo, menor) | Numeración de documentos | Facturas y citas comparten secuencia (`FAC-…12`, `PRE-…13`, `FAC-…14`): huecos en la numeración de facturas. Ya consta que no tienen validez fiscal |
| José | Compatibilidad del modelo | `monfergra_hosting.sql` = generado; columnas y `sesion` presentes en local. `monfergra.mwb` sigue sin abrirse en Workbench (lo dice el README) |
| José | Integridad y persistencia | Comprobada en local en los recorridos (sección 3) |
| José | Migraciones para el entorno definitivo | Base nueva: solo `monfergra_hosting.sql`; base anterior al 09/12: `sesiones.sql` + `actualizar_09-12.sql`. Sin probar en MySQL 8 ni en hosting |
| Hiba | SMTP real, HTTPS, hosting, configuración segura | **Sin evidencia** en el repositorio (último commit de `sistemas/`: `cba3a50`) |
| Hiba | `revision-seguridad.md` | **Desactualizado** (sección 8, punto 8) |
| Cliente | NIF, domicilio, correo, teléfono, importes, proveedores, plazos, condiciones de la reserva, validación legal | **Pendientes**: la política sigue como borrador académico y la casilla «condiciones de la reserva» no enlaza a ningún texto |
| Juan y Javi | Lector de pantalla, zoom real al 200 %, móvil físico | **Pendientes** (instrucciones en `accesibilidad-final.md`) |

## 10. Pruebas automáticas

`npm test` (controlador/, Node 22.20), ejecutado **después** de todas las pruebas de navegador y sin otro proceso escribiendo: **347 comprobaciones, 343 superadas, 4 fallos**, en 39 s. Los 4 son los conocidos de `pruebas/cuentas_y_documentos.js` («detalla cada solicitud…», «el total suma todas las líneas», «con una sola línea cabe en una página», «los caracteres que no están en WinAnsi…»). **Sin diferencias con la referencia**; el fallo intermitente del correo de rechazo no apareció. No quedaron bases `monfergra_pruebas_*`. `node --check vista/visitante.js` correcto.

## 11. Observaciones menores no corregidas (no bloquean)

- El carrito muestra las fechas de socorrismo en formato `2027-07-01` (el panel y la factura usan `01/07/2027`).
- Tras un pago rechazado el indicador de pasos marca «✓ Pago».
- «Ventas del mes» suma en el navegador (máx. 200 pagos); el servidor ya ofrece `suma` (README).
- El carrito guarda el importe del momento de añadir; si cambia una oferta, el carrito muestra el antiguo hasta crear el pedido (después la vista ya muestra el correcto, sección 5).

## 12. Datos de prueba creados (ficticios, base local)

Pedidos 14-21, solicitudes 15-24, pagos con documentos `FAC-2026-000012` a `…22` y `PRE-2026-000013/15/17`, 12 correos `.eml` nuevos en `controlador/subidas/correos/` (excluida de Git), un mensaje de contacto, una encuesta (retirada de la portada), un mensaje de chat. Restaurados: obra de prueba borrada, oferta 1 quitada. Se pueden limpiar recreando la base local con las semillas, que es destructivo y requiere autorización.

## 13. Matriz de evaluación (11/12, tras la fase 6)

| Criterio | Estado | Evidencia |
|---|---|---|
| MVC | Cumple | `vista/` ↔ API `{ok,data}` ↔ `modelos/` con todo el SQL |
| Filtros de entrada y mensajes de error | Cumple | Errores junto al campo en los formularios del visitante (3 servicios, facturación, contacto, encuesta) y del panel; servidor 400 con `campos` |
| Administrador | Cumple salvo edición de servicios (sin API) | Sección 3 y 4 |
| Seguridad | Cumple en código | 401/403/404/409/429, CSP y cabeceras, bcrypt, propiedad de documentos; falta el despliegue con HTTPS |
| AJAX y JSON | Cumple | Toda la vista con `fetch` y JSON |
| Pago | Cumple (simulado) | Aceptado, rechazado, reintento, sin duplicados |
| Reserva de citas | Cumple | Cita con fecha, socorrismo, completar, rechazar, 409 |
| Responsive | Cumple | Fase 5 + 45 mediciones del panel real |
| Accesibilidad | Cumple en gran parte | axe 0, Lighthouse 100; faltan lector de pantalla, zoom real y PDF etiquetados |
| PDF y correo | PDF cumple; correo **parcial** | PDF reales verificados (también en Edge); correo solo `.eml`, SMTP sin probar |
| Privacidad y cookies | Implementado como **borrador** | Faltan datos de empresa y validación legal |
| Multiidioma | No cumple | No se ha hecho |

**Cinco tareas de valor añadido mejor respaldadas:** AJAX y JSON, Pago, Reserva de citas, Responsive y Accesibilidad. **Reserva:** PDF y correo, que pasaría a primer plano si Hiba demuestra el envío SMTP real. No se garantiza ninguna nota.

## 14. Preparación para la defensa y para la auditoría

Los tres servicios funcionan de principio a fin en local con la base real; la única regresión encontrada se ha corregido y reprobado, y `npm test` coincide con la referencia. **Listo para la auditoría independiente (fase 7)**. Para publicar faltan datos y acciones externas (importes, datos de empresa, SMTP, hosting con HTTPS), no trabajo de la vista.
