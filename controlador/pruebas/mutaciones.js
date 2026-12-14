// Mutaciones: comprueba que las pruebas notan cada arreglo de la revisión del 10/12 (y, desde el 14/12, los del
// modelo: C4, I4, M3 y M15, y la comprobación de la base al arrancar). Estropea a propósito una
// regla cada vez en una COPIA temporal del proyecto, pasa la parte de las pruebas que debería notarlo y apunta si
// alguna comprobación falla («cazada») o si pasan todas («SOBREVIVE»: a esa regla le falta una prueba).
// Tus archivos no se tocan: copia controlador/ (sin node_modules, subidas ni .env), modelo/ y vista/ a una
// carpeta temporal y la borra al terminar; las dependencias se leen de controlador/node_modules (NODE_PATH).
//   npm run mutaciones                las 82, con una pasada limpia antes (unos 9 minutos)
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
  m('C1a', 'Se cobra sin comparar el importe confirmado', 'arreglos', 'importeConfirmado',
    ['modelos/pagoModelo.js', 'if (sumar([importeConfirmado]) !== importe)', 'if (false)']),
  m('C1b1', 'No se marca el rechazo posterior al pago', 'arreglos', 'justificanteConservaLoCobrado',
    ['modelos/solicitudModelo.js', 'fecha_confirmacion = IF(?, NOW(), NULL)', 'fecha_confirmacion = IF(?, NULL, NULL)']),
  m('C1b2', 'El justificante omite las rechazadas tras pagar', 'arreglos', 'justificanteConservaLoCobrado',
    ['controladores/documentoControlador.js', 'pedidos.cobrada(completos.pedido, s)', "s.estado !== 'rechazada'"]),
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
    ['modelos/solicitudModelo.js', "       WHERE id = ? AND estado = 'pendiente'`, [adminId, id]);", '       WHERE id = ?`, [adminId, id]);']),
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
    ['servidor.js', '    await comprobarAdministradores();\n', '']),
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

  // 14/12: el modelo es nuestro (C4, I4, M3 y M15) y el arranque comprueba actualizar_14-12.sql
  m('C4a', 'El justificante y su correo salen con los datos del perfil, no los del pedido', 'cuentas', 'facturacionEnElPedido',
    ['modelos/pedidoModelo.js', `SELECT v.id, COALESCE(p.factura_nombre, v.nombre) AS nombre, COALESCE(p.factura_correo, v.correo) AS correo,
            v.telefono, IF(p.factura_nombre IS NULL, v.nif, p.factura_nif) AS nif,
            COALESCE(p.factura_direccion, v.direccion) AS direccion`, 'SELECT v.id, v.nombre, v.correo, v.telefono, v.nif, v.direccion']),
  m('C4b', 'Pedir como cliente cambia el NIF y la dirección de su perfil', 'cuentas', 'facturacionEnElPedido',
    ['modelos/pedidoModelo.js', "'UPDATE visitante SET fecha_primer_pedido = COALESCE(fecha_primer_pedido, NOW()) WHERE id = ?', [vid]);",
      "'UPDATE visitante SET nif = ?, direccion = ?, fecha_primer_pedido = COALESCE(fecha_primer_pedido, NOW()) WHERE id = ?',\n        [visitante.nif || null, visitante.direccion, vid]);"]),
  m('C4c', 'El panel enseña el nombre del perfil en las solicitudes sin contacto propio', 'cuentas', 'facturacionEnElPedido',
    ['modelos/solicitudModelo.js', 'COALESCE(s.contacto_nombre, p.factura_nombre, v.nombre) AS visitante_nombre',
      'COALESCE(s.contacto_nombre, v.nombre) AS visitante_nombre']),
  m('C4d', 'El histórico de pagos enseña el nombre del perfil, no el titular del pedido', 'cuentas', 'facturacionEnElPedido',
    ['modelos/pagoModelo.js', 'COALESCE(pe.factura_nombre, v.nombre) AS visitante_nombre', 'v.nombre AS visitante_nombre']),
  m('I4d', 'El pedido no guarda cuándo se aceptaron las condiciones', 'cuentas', 'facturacionEnElPedido',
    ['modelos/pedidoModelo.js', 'IF(?, NOW(), NULL))', 'IF(?, NULL, NULL))']),
  m('I4e', 'La solicitud no guarda cuándo se aceptó la privacidad', 'cuentas', 'facturacionEnElPedido',
    ['controladores/carritoControlador.js', '      privacidad_ms: Date.now(),', '      privacidad_ms: null,']),
  m('I4f', 'El registro no guarda cuándo se aceptó la privacidad', 'cuentas', 'facturacionEnElPedido',
    ['modelos/clienteModelo.js', '       VALUES (?, ?, ?, ?, ?, NOW())`,', '       VALUES (?, ?, ?, ?, ?, NULL)`,']),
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
    ['servidor.js', "const importar = scripts.length > 1 ? `${scripts.slice(0, -1).join(', ')} y ${scripts.at(-1)}` : scripts[0];",
      'const importar = scripts[0];']),
  m('A14d', 'El arranque no mira si la clave es única', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ['modelos/esquemaModelo.js', 'if (!indice.unico || !mismas)', 'if (!mismas)']),
  m('A14e', 'El arranque no mira las columnas de la clave', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ['modelos/esquemaModelo.js', 'if (!indice.unico || !mismas)', 'if (!indice.unico)']),
  m('I4i', 'La solicitud guarda la hora del pedido como hora de aceptación', 'cuentas', 'facturacionEnElPedido',
    ['modelos/pedidoModelo.js', 'FROM_UNIXTIME(?))', 'IF(? IS NULL, NULL, NOW()))']),
  m('U14b', 'actualizar_14-12.sql sobrescribe los datos de facturación de todos los pedidos', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ['../modelo/actualizar_14-12.sql', ' WHERE p.factura_nombre IS NULL;', ' WHERE TRUE;']),
  m('U14', 'actualizar_14-12.sql no copia los datos de facturación a los pedidos que ya había', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ['../modelo/actualizar_14-12.sql', ' WHERE p.factura_nombre IS NULL;', ' WHERE FALSE;']),
  m('J14a', '/auth/yo da a un cliente el correo de un administrador', 'cuentas', 'correoAdministrador',
    ['controladores/authControlador.js', "if (u.rol === 'administrador') datos.correo = await administradores.correoDe(u.id);", "datos.correo = await administradores.correoDe(u.id);"]),
  m('J14b', 'Sin la columna, /auth/yo del administrador da error', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ['modelos/administradorModelo.js', "if (error.code === 'ER_BAD_FIELD_ERROR') return null;", ""]),
  m('J14c', 'crear-admin no guarda el correo', 'cuentas', 'correoAdministrador',
    ['herramientas/crear_admin.js', "await administradores.guardar(usuario, hash, correo);", "await administradores.guardar(usuario, hash);"]),
  m('J14d', 'Cambiar la contraseña borra el correo', 'cuentas', 'correoAdministrador',
    ['modelos/administradorModelo.js', "correo = COALESCE(VALUES(correo), correo)", "correo = VALUES(correo)"]),
  m('J14e', 'actualizar_14-12.sql no añade administrador.correo', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ['../modelo/actualizar_14-12.sql', "ALTER TABLE administrador ADD COLUMN IF NOT EXISTS correo varchar(150) DEFAULT NULL AFTER usuario;", ""]),
  m('U14c', 'El script marca como cobradas líneas rechazadas antes de pagar', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ['../modelo/actualizar_14-12.sql', "a.importe = t.T_todas AND t.T_todas <> t.T_vivas", "t.T_todas <> t.T_vivas"]),
  m('U14d', 'El script no arregla los pedidos antiguos', 'cuentas', 'facturacionEnElPedido,arranqueYConfiguracion',
    ['../modelo/actualizar_14-12.sql', "a.importe = t.T_todas AND t.T_todas <> t.T_vivas", "FALSE"]),
  m('M3e', 'El modelo guarda la hora de la visita como timestamp', 'arreglos', 'fechasDeCitas',
    ['../modelo/monfergra.sql', '  `fecha_hora_visita` datetime DEFAULT NULL,', '  `fecha_hora_visita` timestamp NULL DEFAULT NULL,']),
  m('M15b', 'El modelo admite dos facturas del mismo pedido', 'arreglos', 'facturaConDosProcesos',
    ['../modelo/monfergra.sql', '  UNIQUE KEY `uq_documento_pedido` (`tipo`,`pedido_id`),\n  UNIQUE KEY `uq_documento_solicitud` (`tipo`,`solicitud_id`),\n', ''])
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
  const bases = pedidas ? limpias : ['arreglos|', 'cuentas|'];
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
