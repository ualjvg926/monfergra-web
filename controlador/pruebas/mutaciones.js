// Mutaciones: comprueba que las pruebas notan cada arreglo de la revisión del 10/12 (y, desde el 14/12, los del
// modelo: C4, I4, M3 y M15), la migración y las reglas de la base v2. Estropea a propósito una
// regla cada vez en una COPIA temporal del proyecto, pasa la parte de las pruebas que debería notarlo y apunta si
// alguna comprobación falla («cazada») o si pasan todas («SOBREVIVE»: a esa regla le falta una prueba).
// Tus archivos no se tocan: copia controlador/ (sin node_modules, subidas ni .env), modelo/ y vista/ a una
// carpeta temporal y la borra al terminar; las dependencias se leen de controlador/node_modules (NODE_PATH).
//   npm run mutaciones                todas, con una pasada limpia antes
//   npm run mutaciones -- C3a,M4b     solo esas
//   npm run mutaciones -- --lista     la lista, sin pasar nada
// Igual que npm test, necesita MySQL arrancado y NO se puede pasar a la vez que npm test: comparten el usuario de
// pruebas de la base. Usa el puerto 3113 (y el 3114 en M15 y M15b); PRUEBAS_PUERTO lo cambia. Los registros de cada
// pasada quedan en la carpeta temporal del sistema (monfergra-mutaciones), por si hay que mirar una.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const CONTROLADOR = path.join(__dirname, '..');
const RAIZ = path.join(CONTROLADOR, '..');
const PUERTO = process.env.PRUEBAS_PUERTO || '3113';
const REGISTROS = path.join(os.tmpdir(), 'monfergra-mutaciones');

// m(id, qué se estropea, batería, partes separadas por comas (vacío: toda la batería),
//   [archivo desde controlador/, texto original, texto estropeado]...). Los del modelo van con «../modelo/…».
const m = (id, nombre, bateria, partes, ...cambios) => ({ id, nombre, bateria, partes, cambios });
const MUTACIONES = [
  m('S18a', 'El perfil omite la persona de contacto', 'cuentas', 'cuentasDeCliente',
    ['controladores/clienteControlador.js', 'persona_contacto: c.persona_contacto, ', '']),
  m('S18b', 'Se pierde la persona de contacto al guardar', 'cuentas', 'cuentasDeCliente',
    ['modelos/clienteModelo.js', 'persona_contacto || null', 'null']),
  m('S18c', 'Se admite una persona de contacto de más de 100 caracteres', 'cuentas', 'cuentasDeCliente',
    ['validadores/cliente.js', 'persona_contacto: { obligatorio: false, max: 100,', 'persona_contacto: { obligatorio: false,']),
  m('S18d', 'El arranque no exige la persona de contacto', 'arreglos', 'actualizarContacto',
    ['servidor.js', "  { tabla: 'cliente', columna: 'persona_contacto', script: A_18_12 },\n", '']),
  m('S18e', 'El aviso solo nombra la primera actualización pendiente', 'arreglos', 'actualizarContacto',
    ['servidor.js', "pendientes.join(' y después modelo/')", 'pendientes[0]']),
  m('S18f', 'La segunda importación llega al ALTER sin comprobar la columna', 'arreglos', 'actualizarContacto',
    ['../modelo/actualizar_18-12.sql', ',\n  CONSTRAINT ck_ya_existe_persona_contacto CHECK (pendiente = 1)', '']),
  m('S16a', 'Se aceptan fechas inexistentes en Mi área', 'cuentas', 'cuentasDeCliente',
    ['controladores/clienteControlador.js', '!fechaReal(fecha)', 'false']),
  m('S16b', 'Se excluye el último segundo del día en Mi área', 'cuentas', 'cuentasDeCliente',
    ['modelos/solicitudModelo.js', 's.fecha_solicitud <= ?', 's.fecha_solicitud < ?']),
  m('S15a', 'Se admiten milésimas en la reserva', 'arreglos', 'serviciosAdmin',
    ['validadores/servicio.js', '{1,2}', '{1,3}']),
  m('S15b', 'Se permite una reserva gratis al cambiar el importe', 'arreglos', 'serviciosAdmin',
    ['modelos/servicioModelo.js', 'importeConOferta(importe, o) <= 0', 'importeConOferta(importe, o) < 0']),
  m('S15c', 'Se reactiva una oferta que deja la reserva gratis', 'arreglos', 'serviciosAdmin',
    ['modelos/ofertaModelo.js', 'const comprobar = activa ?', 'const comprobar = false ?']),
  m('C1a', 'Se cobra sin comparar el importe confirmado', 'arreglos', 'importeConfirmado',
    ['modelos/pagoModelo.js', 'if (sumar([importeConfirmado]) !== importe)', 'if (false)']),
  m('C1b1', 'Un rechazo posterior al pago borra el cobro', 'arreglos', 'justificanteConservaLoCobrado',
    ["modelos/solicitudModelo.js","estado = 'rechazada', fecha_rechazo","estado = 'rechazada', cobrada = 0, fecha_rechazo"]),
  m('C1b2', 'El justificante omite las rechazadas tras pagar', 'arreglos', 'justificanteConservaLoCobrado',
    ["controladores/documentoControlador.js","completos.solicitudes.filter((s) => s.cobrada)","completos.solicitudes.filter((s) => s.estado !== 'rechazada')"]),
  m('C1b3', 'El total pagado omite las rechazadas tras pagar', 'arreglos', 'justificanteConservaLoCobrado',
    ['modelos/pedidoModelo.js', "p.estado === 'pagado' ? x.cobrada : x.estado !== 'rechazada'", "x.estado !== 'rechazada'"]),
  m('C1c', 'Se acepta un porcentaje que redondea la reserva a cero', 'arreglos', 'ofertasEImportes',
    ['controladores/ofertaControlador.js', 'importeConOferta(sv.importe_fijo, datos) <= 0',
      "datos.tipo_descuento === 'importe' && importeConOferta(sv.importe_fijo, datos) <= 0"]),
  m('I4c', 'Se acepta un pedido sin el campo condiciones', 'arreglos', 'privacidadYCondiciones',
    ['validadores/pedido.js', 'const CONDICIONES_OBLIGATORIAS = true;', 'const CONDICIONES_OBLIGATORIAS = false;']),
  m('C2', 'Se confirma una solicitud de un pedido sin pagar', 'cuentas', '',
    ['controladores/adminSolicitudControlador.js',
      "    if (actual.pedido_estado !== 'pagado')\n      return fallo(res, 'El pedido aún no está pagado. Se podrá confirmar cuando se pague.', 409);\n", '']),
  m('C3a', 'Acceso de clientes sin tope por cuenta', 'arreglos', 'accesoDeClientes',
    ['controladores/authControlador.js', '    if (!devolverCuenta) { devolverEquipo(); return fallo(res, DEMASIADOS, 429); }',
      '    if (false) { devolverEquipo(); return fallo(res, DEMASIADOS, 429); }']),
  m('C3b', 'Entrar bien en una cuenta borra los fallos del equipo', 'arreglos', 'accesoDeClientes',
    ['controladores/authControlador.js', '    devolverEquipo(); devolverCuenta(); // el acierto no cuenta; los fallos de antes siguen contando',
      '    devolverEquipo(); devolverCuenta(); olvidar(`login-cliente|${req.ip}`);']),
  m('M4a', 'Cambiar la contraseña no cierra las demás sesiones', 'arreglos', 'cambioDeContrasena',
    ['controladores/clienteControlador.js', '    await cerrarOtrasSesiones(req).catch(registrar);\n', '']),
  m('M4b', 'Cambio de contraseña sin tope de intentos', 'arreglos', 'cambioDeContrasena',
    ['controladores/clienteControlador.js', "  if (!devolver) return fallo(res, 'Demasiados intentos. Espera 15 minutos.', 429);\n", '']),
  m('M4c', 'La sesión del administrador dura hasta 7 días', 'arreglos', 'caducidadDeSesiones',
    ['middleware/caducidad.js', 'const MAXIMO = { administrador: 12 * HORA };', 'const MAXIMO = { administrador: 7 * 24 * HORA };']),
  m('M4d', 'La sesión del cliente no caduca nunca si se usa', 'arreglos', 'caducidadDeSesiones',
    ['middleware/caducidad.js', 'const MAXIMO_RESTO = 7 * 24 * HORA;', 'const MAXIMO_RESTO = Infinity;']),
  m('I6a', 'Sin sesión nueva al entrar como cliente', 'arreglos', 'sesionesPagosYConfirmaciones',
    ['controladores/authControlador.js', 'chatToken: req.session.chatToken };\n  req.session.regenerate((err) => {',
      'chatToken: req.session.chatToken };\n  ((fin) => fin())((err) => {']),
  m('I6b', 'Sin sesión nueva al entrar como administrador', 'arreglos', 'sesionesPagosYConfirmaciones',
    ['controladores/authControlador.js', '    olvidar(clave);\n    // Nueva sesión al entrar (evita fijación de sesión)\n    req.session.regenerate((err) => {',
      '    olvidar(clave);\n    ((fin) => fin())((err) => {']),
  m('I6c', 'El importe del pago se toma de la petición', 'arreglos', 'sesionesPagosYConfirmaciones',
    ['modelos/pagoModelo.js', 'const importe = sumar(lineas.map((l) => l.importe));',
      'const importe = sumar([importeConfirmado]);']),
  m('I6d', 'Cualquier archivo pasa por foto (no se mira su contenido)', 'arreglos', 'sesionesPagosYConfirmaciones',
    ['almacen/fotos.js', 'function tipoReal(b) {', "function tipoReal(b) { return 'png';"]),
  m('I6e', 'Dos confirmaciones a la vez entran las dos', 'arreglos', 'sesionesPagosYConfirmaciones',
    ["modelos/solicitudModelo.js","UPDATE solicitud SET estado = 'confirmada', fecha_confirmacion = NOW(), confirmada_por = ?\n       WHERE id = ? AND estado = 'pendiente'","UPDATE solicitud SET estado = 'confirmada', fecha_confirmacion = NOW(), confirmada_por = ?\n       WHERE id = ?"]),
  m('I1a', 'Pedidos sin tope por sesión', 'arreglos', 'pedidosYPagos',
    ['rutas/pedidos.js', "limitar('pedido', { porSesion: 5,", "limitar('pedido', { porSesion: 500,"]),
  m('I1b', 'Pagos sin tope por sesión', 'arreglos', 'pedidosYPagos',
    ['rutas/pagos.js', "limitar('pago', { porSesion: 10,", "limitar('pago', { porSesion: 1000,"]),
  m('I1c', 'Se admiten enlaces en nombres y direcciones', 'arreglos', 'pedidosYPagos',
    ['validadores/comun.js', 'const ENLACE = /', 'const ENLACE = { test: () => false } || /']),
  m('I2a', 'Las subidas de fotos rechazadas no gastan cupo', 'arreglos', 'subidaDeFotos',
    ['rutas/carrito.js', 'ventanaMs: UNA_HORA, contarFallidos: true,', 'ventanaMs: UNA_HORA, contarFallidos: false,']),
  m('I2b', 'Sin tope de subidas de fotos a la vez', 'arreglos', 'subidaDeFotos',
    ['rutas/carrito.js', "aLaVez('fotos', { porIp: 2,", "aLaVez('fotos', { porIp: 200,"]),
  m('I4a', 'Contacto sin aceptar la privacidad', 'arreglos', 'privacidadYCondiciones',
    ['validadores/contacto.js', '  if (!privacidadAceptada(entrada.privacidad)) errores.privacidad = MENSAJE_PRIVACIDAD;\n', '']),
  m('I4b', 'Pedido con las condiciones sin marcar', 'arreglos', 'privacidadYCondiciones',
    ['validadores/pedido.js',
      '  if ((CONDICIONES_OBLIGATORIAS || c !== undefined) && !privacidadAceptada(c)) r.errores.condiciones = MENSAJE_CONDICIONES;\n', '']),
  m('M5a', 'Se admiten correos con tildes o espacios', 'arreglos', 'privacidadYCondiciones',
    ['validadores/comun.js', "const PATRON_CORREO = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@", 'const PATRON_CORREO = /^[^@]+@']),
  m('I5', 'La nota media cuenta las valoraciones sin publicar', 'arreglos', 'valoraciones',
    ['modelos/encuestaModelo.js', "AVG(puntuacion) AS media FROM encuesta WHERE publicada = 1'", "AVG(puntuacion) AS media FROM encuesta'"]),
  m('M3a', 'Cita en un día que ya pasó', 'arreglos', 'fechasDeCitas',
    ['validadores/confirmarCita.js', '      if (dia < hoy()) errores.fecha_hora', '      if (false) errores.fecha_hora']),
  m('M3b', 'Cita hoy a una hora que ya pasó', 'arreglos', 'fechasDeCitas',
    ['validadores/confirmarCita.js', '      else if (f < new Date()) errores.fecha_hora', '      else if (false) errores.fecha_hora']),
  m('M3c', 'Cita a más de un año vista', 'arreglos', 'fechasDeCitas',
    ['validadores/confirmarCita.js', '      else if (dia > dentroDeUnAnio()) errores.fecha_hora', '      else if (false) errores.fecha_hora']),
  m('M3d', 'Socorrismo a más de un año vista', 'arreglos', 'fechasDeCitas',
    ['validadores/solicitudSocorrismo.js', '    else if (fin > dentroDeUnAnio()) errores.fecha_fin', '    else if (false) errores.fecha_fin']),
  m('M1a', 'Se admite una oferta del 100 %', 'arreglos', 'ofertasEImportes',
    ['validadores/oferta.js', "  else if (datos.tipo_descuento === 'porcentaje' && Number(v) >= 100) errores.valor", '  else if (false) errores.valor'],
    ['controladores/ofertaControlador.js', 'importeConOferta(sv.importe_fijo, datos) <= 0',
      'datos.valor !== 100 && importeConOferta(sv.importe_fijo, datos) <= 0']),
  m('M1b', 'Se admite un descuento fijo igual al importe de la reserva', 'arreglos', 'ofertasEImportes',
    ['controladores/ofertaControlador.js', 'importeConOferta(sv.importe_fijo, datos) <= 0',
      "!(datos.tipo_descuento === 'importe' && datos.valor === Number(sv.importe_fijo)) && importeConOferta(sv.importe_fijo, datos) <= 0"]),
  m('M1c', 'Se cobra un pedido de 0,00 €', 'arreglos', 'ofertasEImportes',
    ['modelos/pagoModelo.js', '    if (Number(importe) <= 0) { await con.rollback(); return IMPORTE_CERO; }\n', '']),
  m('M2', 'Editar una oferta desactivada la vuelve a activar', 'arreglos', 'ofertasEImportes',
    ['controladores/ofertaControlador.js', '    if (req.body.activa === undefined) datos.activa = Boolean(actual.activa);\n', '']),
  m('X1a', 'El descuento redondea siempre hacia abajo', 'arreglos', 'ofertasEImportes,piezasSueltas',
    ['logica/importes.js', '? Math.round(base * (10000 - aCentimos(oferta.valor)) / 10000)',
      '? Math.floor(base * (10000 - aCentimos(oferta.valor)) / 10000)']),
  m('X1b', 'Un descuento mayor que el precio deja un importe negativo', 'arreglos', 'ofertasEImportes,piezasSueltas',
    ['logica/importes.js', '  return Math.max(0, queda);', '  return queda;']),
  m('M10', 'El chat anónimo no pasa a la cuenta al iniciar sesión', 'arreglos', 'chatAlEntrar',
    ['controladores/authControlador.js',
      '    if (req.session.chatToken) await chat.asociarACliente(req.session.chatToken, cliente.id).catch(registrar);\n    abrirSesionDeCliente(req, res, cliente);',
      '    abrirSesionDeCliente(req, res, cliente);']),
  m('M11', 'Las altas del carrito no esperan su turno en la sesión', 'arreglos', 'variasPeticionesALaVez',
    ['controladores/carritoControlador.js',
      '    await enCola(req.sessionID, async () => {\n      await recargar(req);\n      if (lineasDe(req).length >= MAX_LINEAS)',
      '    await (async (f) => f())(async () => {\n      if (lineasDe(req).length >= MAX_LINEAS)']),
  m('M12a', 'Los pedidos sin pagar no se cancelan al arrancar', 'arreglos', 'pedidosSinPagar',
    ['servidor.js', '    await cancelarSinPagar().catch(registrar);', '    // sin cancelar']),
  m('M12b', 'Al cancelar un pedido no se borran sus fotos', 'arreglos', 'pedidosSinPagar',
    ['servidor.js', '  for (const id of solicitudes) await fotos.borrarDeSolicitud(id);\n', '']),
  m('M12c', 'Los pedidos sin pagar se cancelan a los 5 días', 'arreglos', 'pedidosSinPagar',
    ['servidor.js', 'const DIAS_PARA_PAGAR = 7;', 'const DIAS_PARA_PAGAR = 5;']),
  m('M13a', 'Las fotos de las solicitudes se guardan con sus metadatos', 'arreglos', 'fotosSinMetadatos',
    ['almacen/fotos.js', '  await fs.writeFile(path.join(dir, archivo), sinMetadatos(buffer, tipo));', '  await fs.writeFile(path.join(dir, archivo), buffer);']),
  m('M13b', 'Las fotos de las obras se publican con sus metadatos', 'arreglos', 'fotosSinMetadatos',
    ['almacen/fotos.js', '  await fs.writeFile(path.join(OBRAS, archivo), sinMetadatos(buffer, tipo));', '  await fs.writeFile(path.join(OBRAS, archivo), buffer);']),
  m('M13c', 'También se quita el perfil de color', 'arreglos', 'fotosSinMetadatos',
    ['logica/metadatos.js', String.raw` && !(marca === 0xe2 && firma === 'ICC_PROFILE\0'))`, ')']),
  m('M13d', 'Una foto cortada se guarda con sus metadatos', 'arreglos', 'fotosSinMetadatos',
    ['logica/metadatos.js', '        if (j < 0 || j + 1 >= b.length) { j = b.length; break; } // imagen cortada: lo que queda va tal cual',
      '        if (j < 0 || j + 1 >= b.length) return null;']),
  m('M14a', 'Se admiten envíos desde otro subdominio (same-site)', 'arreglos', 'peticionesDeOtrasWebs',
    ['middleware/origen.js', "  if (sitio) return sitio === 'same-origin' || sitio === 'none' ? next()", "  if (sitio) return sitio !== 'cross-site' ? next()"]),
  m('M14b', 'No se mira desde qué web llegan los envíos', 'arreglos', 'peticionesDeOtrasWebs',
    ['servidor.js', "  app.use('/api', require('./middleware/origen').mismaWeb);\n", '']),
  m('M15', 'Con dos procesos, el segundo no reutiliza el justificante del primero', 'arreglos', 'facturaConDosProcesos',
    ['controladores/documentoControlador.js', "      const suyo = e.code === 'ER_DUP_ENTRY' && await documentos.buscarPorOrigen(tipo, origen);",
      '      const suyo = false;']),
  m('M16', 'No se mira si un administrador tiene la contraseña de la antigua semilla', 'arreglos', 'administradorAntiguo',
    ["servidor.js","await comprobarAdministradores();",""]),
  m('M17', 'En los buscadores, «%» y «_» hacen de comodín', 'arreglos', 'buscadores',
    ['modelos/buscar.js', "const parecido = (t) => `%${String(t).replace(/[!%_]/g, '!$&')}%`;", 'const parecido = (t) => `%${String(t)}%`;']),
  m('X2', 'El registro copia el mensaje del error de la base', 'arreglos', 'registrosSinDatos',
    ['logica/registro.js', String.raw`String(e.stack || '').split('\n').slice(1).join('\n')`, "String(e.stack || '')"]),
  m('M9', 'La base no usa la hora de la web', 'arreglos', 'zonaHoraria',
    ['modelos/conexion.js', "pool.on('connection', fijarZona);\npool.on('acquire', fijarZona);\n", '']),
  m('M5b', 'Remitente con coma sin comillas', 'arreglos', 'piezasSueltas',
    ['logica/correo.js', '? limpio : `"${limpio}"`;', '? limpio : limpio;']),
  m('M6', 'PDF: un trozo de una palabra larga se sale del ancho', 'arreglos', 'piezasSueltas',
    ['logica/pdf.js', 'if (trozo && ((unidades + u) * tam) / 1000 > ancho)', 'if (trozo && ((unidades + u) * tam) / 1000 > ancho * 2)']),
  m('M18', '.env.ejemplo no explica NODE_ENV', 'arreglos', 'piezasSueltas', ['.env.ejemplo', '# NODE_ENV=production\n', '']),

  // 14/12: el modelo es nuestro (C4, I4, M3 y M15) y el arranque comprueba el esquema v2
  m('C4a', 'El justificante y su correo salen con los datos del perfil, no los del pedido', 'cuentas', 'facturacionEnElPedido',
    ["modelos/pedidoModelo.js","SELECT cliente_id AS id, factura_nombre AS nombre, factura_correo AS correo, telefono,\n            factura_nif AS nif, factura_direccion AS direccion FROM pedido WHERE id = ?","SELECT c.id, c.nombre, c.correo, c.telefono, c.nif, c.direccion FROM pedido p JOIN cliente c ON c.id=p.cliente_id WHERE p.id = ?"]),
  m('C4b', 'Pedir como cliente cambia el NIF y la dirección de su perfil', 'cuentas', 'facturacionEnElPedido',
    ["modelos/pedidoModelo.js","    const solicitudes = [];","    if (clienteId) await con.query('UPDATE cliente SET nif=?, direccion=? WHERE id=?', [factura.nif, factura.direccion, clienteId]);\n    const solicitudes = [];"]),
  m('C4c', 'El panel enseña el nombre del perfil en las solicitudes sin contacto propio', 'cuentas', 'facturacionEnElPedido',
    ["modelos/solicitudModelo.js","s.contacto_nombre AS visitante_nombre","(SELECT nombre FROM cliente WHERE id=p.cliente_id) AS visitante_nombre"]),
  m('C4d', 'El histórico de pagos enseña el nombre del perfil, no el titular del pedido', 'cuentas', 'facturacionEnElPedido',
    ["modelos/pagoModelo.js","pe.factura_nombre AS visitante_nombre","(SELECT nombre FROM cliente WHERE id=pe.cliente_id) AS visitante_nombre"]),
  m('I4d', 'El pedido no guarda cuándo se aceptaron las condiciones', 'cuentas', 'facturacionEnElPedido',
    ['modelos/pedidoModelo.js', 'IF(?, NOW(), NULL))', 'IF(?, NULL, NULL))']),
  m('I4e', 'La solicitud no guarda cuándo se aceptó la privacidad', 'cuentas', 'facturacionEnElPedido',
    ['controladores/carritoControlador.js', '      privacidad_ms: Date.now(),', '      privacidad_ms: null,']),
  m('I4f', 'El registro no guarda cuándo se aceptó la privacidad', 'cuentas', 'facturacionEnElPedido',
    ["modelos/clienteModelo.js","VALUES (?, ?, ?, ?, ?, ?, NOW())","VALUES (?, ?, ?, ?, ?, ?, NULL)"]),
  m('I4g', 'El contacto no guarda cuándo se aceptó la privacidad', 'cuentas', 'facturacionEnElPedido',
    ['modelos/contactoModelo.js', '     VALUES (?, ?, ?, ?, NOW())`,', '     VALUES (?, ?, ?, ?, NULL)`,']),
  m('I4h', 'La hora de aceptación sale en el carrito', 'cuentas', 'facturacionEnElPedido',
    ['controladores/carritoControlador.js', 'const publica = ({ fotos: lista = [], privacidad_ms, ...resto }) =>',
      'const publica = ({ fotos: lista = [], ...resto }) =>']),
  m('A14a', 'El arranque no mira las claves únicas de documento', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ['servidor.js', "  { tabla: 'documento', indice: 'uq_documento_pedido', columnas: ['tipo', 'pedido_id'], script: A_14_12 },\n", '']),
  m('A14b', 'El arranque no mira el tipo de las columnas', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ['modelos/esquemaModelo.js', 'return tipo === undefined || (r.tipo !== undefined && tipo !== r.tipo.toLowerCase());', 'return tipo === undefined;']),
  m('A14c', 'Con dos actualizaciones pendientes, el arranque solo pide la primera', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ["servidor.js"," y modelo/${A_14_12}, y después modelo/${V2}.","."]),
  m('A14d', 'El arranque no mira si la clave es única', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ['modelos/esquemaModelo.js', 'if (!indice.unico || !mismas)', 'if (!mismas)']),
  m('A14e', 'El arranque no mira las columnas de la clave', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ['modelos/esquemaModelo.js', 'if (!indice.unico || !mismas)', 'if (!indice.unico)']),
  m('I4i', 'La solicitud guarda la hora del pedido como hora de aceptación', 'cuentas', 'facturacionEnElPedido',
    ['modelos/pedidoModelo.js', 'FROM_UNIXTIME(?))', 'IF(? IS NULL, NULL, NOW()))']),
  m('U14b', 'La migración sobrescribe el titular propio con el del perfil', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ["../modelo/migrar_a_v2.sql","COALESCE(p.factura_nombre, v.nombre)","v.nombre"]),
  m('U14', 'La migración pierde el titular si faltaba la factura propia', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ["../modelo/migrar_a_v2.sql","COALESCE(p.factura_nombre, v.nombre)","COALESCE(p.factura_nombre, '')"]),
  m('J14a', '/auth/yo da a un cliente el correo de un administrador', 'cuentas', 'correoAdministrador',
    ['controladores/authControlador.js', "if (u.rol === 'administrador') datos.correo = await administradores.correoDe(u.id);", "datos.correo = await administradores.correoDe(u.id);"]),
  m('J14b', 'Sin la columna, /auth/yo del administrador da error', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ['modelos/administradorModelo.js', "if (error.code === 'ER_BAD_FIELD_ERROR') return null;", ""]),
  m('J14c', 'crear-admin no guarda el correo', 'cuentas', 'correoAdministrador',
    ['herramientas/crear_admin.js', "await administradores.guardar(usuario, hash, correo);", "await administradores.guardar(usuario, hash);"]),
  m('J14d', 'Cambiar la contraseña borra el correo', 'cuentas', 'correoAdministrador',
    ["modelos/administradorModelo.js","correo = COALESCE(?, correo)","correo = ?"]),
  m('J14e', 'La migración pierde el correo del administrador', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ["../modelo/migrar_a_v2.sql","SELECT id, usuario, correo, contrasena_hash FROM v1_administrador","SELECT id, usuario, NULL, contrasena_hash FROM v1_administrador"]),
  m('U14c', 'La migración cobra también las rechazadas antes de pagar', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ["../modelo/migrar_a_v2.sql","(s.estado <> 'rechazada' OR s.fecha_confirmacion IS NOT NULL)","TRUE"]),
  m('U14d', 'La migración pierde el cobro de las rechazadas después de pagar', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ["../modelo/migrar_a_v2.sql","(s.estado <> 'rechazada' OR s.fecha_confirmacion IS NOT NULL)","(s.estado <> 'rechazada')"]),
  m('M3e', 'El modelo guarda la hora de la visita como timestamp', 'arreglos', 'fechasDeCitas',
    ['../modelo/monfergra.sql', '  `fecha_hora_visita` datetime DEFAULT NULL,', '  `fecha_hora_visita` timestamp NULL DEFAULT NULL,']),
  m('M15b', 'El modelo admite dos facturas del mismo pedido', 'arreglos', 'facturaConDosProcesos',
    ["../modelo/monfergra.sql","  UNIQUE KEY uq_documento_pedido (tipo, pedido_id),\n",""]),
  // Reglas propias de v2
  m('V2a', 'No marca las líneas cobradas', 'arreglos', 'justificanteConservaLoCobrado',
    ["modelos/pagoModelo.js","SET cobrada = 1","SET cobrada = 0"]),
  m('V2b', 'Omite la fecha de pago', 'arreglos', 'justificanteConservaLoCobrado',
    ["modelos/pagoModelo.js","fecha_pago = NOW()","fecha_pago = NULL"]),
  m('V2c', 'Pierde la fecha del rechazo tras cobrar', 'arreglos', 'justificanteConservaLoCobrado',
    ["modelos/solicitudModelo.js","fecha_rechazo = NOW()","fecha_rechazo = IF(cobrada, NULL, NOW())"]),
  m('V2d', 'Mezcla las series de presupuestos y facturas', 'arreglos', 'datosV2',
    ["modelos/documentoModelo.js","[tipo, f.anio]","['factura', f.anio]"]),
  m('V2e', 'Usa el contador del año anterior', 'arreglos', 'datosV2',
    ["modelos/documentoModelo.js","[tipo, f.anio]","[tipo, f.anio - 1]"]),
  m('V2f', 'Guarda el correo de facturación en actividad', 'arreglos', 'datosV2',
    ["modelos/pedidoModelo.js","accion: 'pedido.crear',","accion: 'pedido.crear', detalle: factura.correo,"]),
  m('V2g', 'Un fallo de registro cambia el resultado del envío', 'cuentas', 'enviosPorSmtp',
    ["logica/correo.js","catch (e) { registrar(e); }","catch (e) { registrar(e); return { enviado: false }; }"]),
  m('V2h', 'Permite entrar a administradores inactivos', 'arreglos', 'datosV2',
    ["modelos/administradorModelo.js"," AND activo = 1",""]),
  m('V2i', 'El pago simulado se guarda como real', 'arreglos', 'justificanteConservaLoCobrado',
    ["modelos/pagoModelo.js","simulado ? 1 : 0","0"]),
  m('V2j', 'Guarda el importe final como base sin descuento', 'api', '',
    ["modelos/pedidoModelo.js","l.importe_base, l.descuento, l.importe","l.importe, 0, l.importe"]),
  m('V2k', 'Quita ck_encuesta_puntuacion', 'arreglos', 'restriccionesV2',
    ["../modelo/monfergra.sql","  CONSTRAINT ck_encuesta_puntuacion CHECK (puntuacion BETWEEN 1 AND 5),\n",""]),
  m('V2l', 'Quita ck_pago_importe', 'arreglos', 'restriccionesV2',
    ["../modelo/monfergra.sql","  CONSTRAINT ck_pago_importe CHECK (importe > 0),\n",""]),
  m('V2m', 'Quita ck_solicitud_desglose', 'arreglos', 'restriccionesV2',
    ["../modelo/monfergra.sql","  CONSTRAINT ck_solicitud_desglose CHECK (importe = importe_base - descuento),\n",""]),
  // 16/12 · Respuestas de Juan
  m('R1', 'Quita el CHECK de devolución', 'arreglos', 'devoluciones',
    ["../modelo/monfergra.sql","  CONSTRAINT ck_solicitud_devolucion CHECK (\n    (devuelta_en IS NULL AND devuelta_por IS NULL)\n    OR (devuelta_en IS NOT NULL AND estado = 'rechazada' AND cobrada = 1)),\n",""]),
  m('R2', 'Permite devolver una solicitud sin cobrar', 'arreglos', 'devoluciones',
    ["modelos/solicitudModelo.js"," AND cobrada = 1 AND devuelta_en IS NULL"," AND devuelta_en IS NULL"]),
  m('R3', 'Permite anotar dos veces la misma devolución', 'arreglos', 'devoluciones',
    ["modelos/solicitudModelo.js"," AND devuelta_en IS NULL",""]),
  m('R4', 'Omite la actividad de la devolución', 'arreglos', 'devoluciones',
    ["modelos/solicitudModelo.js","    await actividad.anotar(con, { administradorId: adminId, accion: 'solicitud.devolver',\n      entidad: 'solicitud', entidadId: id, detalle: fila.importe });",""]),
  m('R5', 'Borra pedidos cerrados antes de seis años', 'arreglos', 'conservacion',
    ["logica/plazos.js","pedidos: 6","pedidos: 0"]),
  m('R6', 'Borra las solicitudes confirmadas', 'arreglos', 'conservacion',
    ["modelos/conservacionModelo.js","s.estado IN ('pendiente', 'confirmada')","s.estado = 'pendiente'"]),
  m('R7', 'El chat caduca desde el inicio aunque haya mensajes recientes', 'arreglos', 'conservacion',
    ["modelos/conservacionModelo.js","COALESCE(\n         (SELECT MAX(m.fecha) FROM mensaje_chat m WHERE m.conversacion_id = conversacion.id), fecha_inicio)","fecha_inicio"]),
  m('R8', 'Deja los PDF en disco', 'arreglos', 'conservacion',
    ["servidor.js","  for (const ruta of archivos.pdf) await pdf.borrar(ruta).catch(registrar);",""]),
  m('R9', 'El justificante omite el IVA', 'arreglos', 'justificanteConservaLoCobrado',
    ["logica/documentos.js","Total (IVA incluido):","Total:"]),
  m('R10', 'No registra el número anulado', 'arreglos', 'numeroAnulado',
    ["modelos/documentoModelo.js","    await actividad.anotar(con, { accion: 'documento.anular', entidad: 'documento', entidadId: id,\n      detalle: `numero=${doc.numero} motivo=fallo_pdf` });",""]),
  m('R11', 'Omite la limpieza inicial', 'arreglos', 'conservacion',
    ["servidor.js","    await limpiarAntiguos().catch(registrar);",""]),
  m('R12', 'Las solicitudes pendientes de un pedido cancelado lo conservan para siempre', 'arreglos', 'conservacion',
    ["modelos/conservacionModelo.js","p.estado <> 'cancelado' AND ",""]),
  m('R13', 'La anulación de un número se borra al año', 'arreglos', 'conservacion',
    ["modelos/conservacionModelo.js","accion <> 'documento.anular' AND ",""])
];

// Copia lo que necesitan las pruebas: controlador/ (sin node_modules, subidas ni .env), modelo/ y vista/
function copiar(destino) {
  const fuera = new Set(['node_modules', 'subidas', '.env']);
  fs.cpSync(CONTROLADOR, path.join(destino, 'controlador'), {
    recursive: true, filter: (src) => !fuera.has(path.relative(CONTROLADOR, src).split(path.sep)[0])
  });
  for (const d of ['modelo', 'vista']) fs.cpSync(path.join(RAIZ, d), path.join(destino, d), { recursive: true });
}

// Aplica los cambios de una mutación y devuelve con qué deshacerlos. Cada texto tiene que salir una sola vez
// (respeta los finales de línea CRLF de algunos archivos).
function estropear(copia, cambios) {
  const antes = new Map();
  const deshacer = () => { for (const [ruta, texto] of antes) fs.writeFileSync(ruta, texto); };
  try {
    for (const [archivo, original, estropeado] of cambios) {
      const ruta = path.join(copia, 'controlador', archivo);
      const texto = fs.readFileSync(ruta, 'utf8');
      if (!antes.has(ruta)) antes.set(ruta, texto);
      const crlf = texto.includes('\r\n');
      const a = crlf ? original.replace(/\n/g, '\r\n') : original;
      const b = crlf ? estropeado.replace(/\n/g, '\r\n') : estropeado;
      const veces = texto.split(a).length - 1;
      if (veces !== 1) throw new Error(`en ${archivo} el texto que se estropea sale ${veces} veces (¿ha cambiado el código?)`);
      fs.writeFileSync(ruta, texto.replace(a, () => b));
    }
  } catch (e) { deshacer(); throw e; }
  return deshacer;
}

function pasar(copia, bateria, partes, nombreDelRegistro) {
  const modulos = path.join(CONTROLADOR, 'node_modules');
  const r = spawnSync(process.execPath, ['pruebas/todas.js', bateria], {
    cwd: path.join(copia, 'controlador'), encoding: 'utf8', timeout: 15 * 60 * 1000,
    env: { ...process.env, PRUEBAS_PUERTO: PUERTO, PRUEBAS_PARTES: partes,
      NODE_PATH: process.env.NODE_PATH ? modulos + path.delimiter + process.env.NODE_PATH : modulos }
  });
  const salida = (r.stdout || '') + (r.stderr || '') + (r.error ? `\n${r.error.message}` : '');
  fs.writeFileSync(path.join(REGISTROS, `${nombreDelRegistro}.log`), salida);
  const resumen = /(\d+) comprobaciones, (\d+) fallos/.exec(salida);
  const fallos = salida.split('\n').filter((l) => l.startsWith('  - ')).map((l) => l.slice(4));
  return { comprobaciones: resumen ? Number(resumen[1]) : null, fallos: resumen ? Number(resumen[2]) : null, primero: fallos[0] || '' };
}

function principal() {
  const argumento = process.argv[2] || '';
  if (argumento === '--lista') {
    for (const x of MUTACIONES) console.log(`${x.id.padEnd(5)} ${x.nombre}`);
    return 0;
  }
  const pedidas = argumento ? argumento.split(',') : null;
  const desconocidas = (pedidas || []).filter((id) => !MUTACIONES.some((x) => x.id === id));
  if (desconocidas.length) { console.log(`No hay ninguna mutación ${desconocidas.join(', ')}. Mira la lista con --lista.`); return 2; }
  const elegidas = MUTACIONES.filter((x) => !pedidas || pedidas.includes(x.id));

  fs.mkdirSync(REGISTROS, { recursive: true });
  const copia = fs.mkdtempSync(path.join(os.tmpdir(), 'monfergra-copia-'));
  const limpiar = () => fs.rmSync(copia, { recursive: true, force: true });
  process.on('exit', limpiar);
  process.on('SIGINT', () => process.exit(130));
  copiar(copia);

  // Antes de nada, las pruebas tienen que pasar sin estropear nada (si no, una «cazada» no diría nada)
  const limpias = [...new Set(elegidas.map((x) => `${x.bateria}|${x.partes}`))];
  const bases = pedidas ? limpias : [...new Set(elegidas.map((x) => x.bateria + '|'))];
  for (const clave of bases) {
    const [bateria, partes] = clave.split('|');
    const r = pasar(copia, bateria, partes, `limpia-${bateria}-${(partes || 'todo').replace(/,/g, '+')}`);
    console.log(`Pasada limpia de «${bateria}»${partes ? ` (${partes})` : ''}: ${r.comprobaciones ?? '?'} comprobaciones, ${r.fallos ?? '?'} fallos`);
    if (r.fallos !== 0) {
      console.log(`Las pruebas ya fallan sin estropear nada${r.primero ? ` (${r.primero})` : ''}. Arregla eso antes de pasar las mutaciones.`);
      return 1;
    }
  }

  const sobreviven = [];
  for (const x of elegidas) {
    let deshacer;
    try { deshacer = estropear(copia, x.cambios); } catch (e) {
      console.log(`${x.id.padEnd(5)} NO SE PUEDE APLICAR: ${e.message}`);
      sobreviven.push(x);
      continue;
    }
    const t0 = Date.now();
    let r;
    try { r = pasar(copia, x.bateria, x.partes, x.id); } finally { deshacer(); }
    const segundos = Math.round((Date.now() - t0) / 1000);
    const veredicto = r.fallos > 0 ? `cazada (${r.fallos} ${r.fallos === 1 ? 'fallo' : 'fallos'})` : r.fallos === 0 ? 'SOBREVIVE' : 'SIN RESULTADO';
    if (!(r.fallos > 0)) sobreviven.push(x);
    console.log(`${x.id.padEnd(5)} ${veredicto.padEnd(18)} ${x.nombre} (${segundos} s)${r.fallos > 0 ? `\n      ${r.primero.slice(0, 150)}` : ''}`);
  }
  console.log(`\n${elegidas.length - sobreviven.length} de ${elegidas.length} mutaciones cazadas. Registros: ${REGISTROS}`);
  if (sobreviven.length) console.log(`Sin cazar: ${sobreviven.map((x) => x.id).join(', ')}. A esas reglas les falta una prueba.`);
  return sobreviven.length ? 1 : 0;
}

process.exitCode = principal();
