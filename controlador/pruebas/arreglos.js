// Batería de los arreglos del 12/12 (de la revisión del 10/12). Cada sección dice entre paréntesis el hallazgo que comprueba:
// topes de acceso, pedidos, pagos y fotos; sesiones; privacidad y condiciones; valoraciones; fechas; ofertas e
// importes; chat; pedidos sin pagar; fotos sin metadatos; envíos desde otras webs; facturas con dos procesos;
// administrador antiguo; buscadores; registros de errores; zona horaria; correo, PDF y .env.ejemplo.
// Usa una base temporal, una carpeta de subidas temporal y, solo en M15, un segundo servidor en el puerto
// siguiente al de las pruebas (3112).
// PRUEBAS_PARTES=accesoDeClientes,fechasDeCitas pasa solo esas partes (lo usa pruebas/mutaciones.js); las
// cuentas de prueba, que necesitan todas, se crean siempre.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const a = require('./arnes');
const { ok, seccion, igual, contar } = a;

const BD = a.nombreDeBase('arreglos');
const SECRETO_LARGO = 'x'.repeat(40);
const RECHAZO = 'Petición rechazada: no se ha enviado desde esta web.';
let servidores = [];
let consultas;

const dos = (x) => String(x).padStart(2, '0');
const iso = (f) => `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;
function enDias(dias) {
  const f = new Date();
  f.setDate(f.getDate() + dias);
  return iso(f);
}
const dentroDeUnAnio = () => { const f = new Date(); f.setFullYear(f.getFullYear() + 1); return iso(f); };

const LINEA = { nombre: 'Ana', telefono: '600123456', correo: 'a@b.es', privacidad: true,
  servicio_id: 2, localidad: 'Roquetas', descripcion: 'x' };
const SOCORRO = { nombre: 'Ana', telefono: '+34 600 123 456', correo: 'a@b.es', privacidad: true, servicio_id: 3,
  direccion_piscina: 'C/ Mar', fecha_inicio: enDias(200), fecha_fin: enDias(201), horario: '10-20' };
const FACTURA = { condiciones: true, titular: 'Ana', domicilio: 'C/ Sol', emailfactura: 'a@b.es' };
const CONTACTO = { nombre: 'Eva', contacto: 'e@b.es', mensaje: 'Hola', privacidad: true };
const CLAVE = 'clave-segura-1';

// ---------- ayudas ----------
async function arrancar(extra = {}) {
  await parar();
  const s = new a.Servidor(BD, extra);
  servidores.push(s);
  if (!await s.esperar()) throw new Error(`el servidor no arranca: ${s.texto}`);
  return s;
}
async function parar() {
  for (const s of servidores) await s.parar();
  servidores = [];
}
const nuevo = () => new a.Cliente();
async function admin() {
  const c = nuevo();
  const [e, r] = await c.pedir('POST', '/auth/admin/login', { usuario: 'admin', contrasena: a.claveDeAdmin() });
  if (e !== 200) throw new Error(`no se puede entrar como administrador: ${e} ${r.error}`);
  return c;
}
async function entrar(correo, contrasena = CLAVE) {
  const c = nuevo();
  const [e, r] = await c.pedir('POST', '/auth/login', { correo, contrasena });
  if (e !== 200) throw new Error(`no entra ${correo}: ${e} ${r.error}`);
  return c;
}
async function filas(sql, valores) { return (await consultas.query(sql, valores))[0]; }
async function n(sql, valores) {
  const [fila] = await filas(sql, valores);
  return Number(fila ? Object.values(fila)[0] : 0);
}
const campos = (r) => (r && r.campos) || {};
const veces = async (cuantas, funcion) => {
  const r = [];
  for (let i = 0; i < cuantas; i += 1) r.push(await funcion(i));
  return r;
};
const aLaVez = async (cuantas, funcion) => contar(await Promise.all(Array.from({ length: cuantas }, (_, i) => funcion(i))));
const galletas = (c) => [...c.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
async function pedidoDe(cliente, lineas = [LINEA], factura = FACTURA) {
  for (const l of lineas) {
    const [e, r] = await cliente.pedir('POST', '/carrito', l);
    if (e !== 201) throw new Error(`no se añade la línea: ${e} ${JSON.stringify(r)}`);
  }
  const [e, r] = await cliente.pedir('POST', '/pedidos', factura);
  if (e !== 201) throw new Error(`no se crea el pedido: ${e} ${JSON.stringify(r)}`);
  return r.data;
}
async function pagar(cliente, pedidoId, extra = {}) {
  const [, pedido] = await cliente.pedir('GET', `/pedidos/${pedidoId}`);
  return cliente.pedir('POST', '/pagos', { pedido_id: pedidoId, importe: pedido.data.total, ...extra });
}
const pendientes = async (adm) => (await adm.pedir('GET', '/admin/solicitudes?estado=pendiente'))[1].data;
// Visitante nuevo con una solicitud de presupuesto en el carrito: [cliente, id de la línea]
async function conLinea() {
  const c = nuevo();
  const [e, r] = await c.pedir('POST', '/carrito', LINEA);
  if (e !== 201) throw new Error(`no se añade la línea: ${e} ${JSON.stringify(r)}`);
  return [c, r.data.id];
}
const subir = (cliente, lineaId, cuerpo) => cliente.pedir('POST', `/carrito/${lineaId}/fotos`, undefined, { crudo: cuerpo });
const conFotos = (cliente, lineaId, cuantas = 1) => subir(cliente, lineaId, a.formulario({}, cuantas));
function unArchivo(contenido, tipo, nombre, otrosCampos = {}) {
  const f = new FormData();
  for (const [k, v] of Object.entries(otrosCampos)) f.append(k, String(v));
  f.append('fotos', new Blob([contenido], { type: tipo }), nombre);
  return f;
}

// Subida de una foto que se queda a medias hasta llamar a terminar() o cortar(): así hay subidas en marcha a la
// vez. respuesta: promesa con el código de estado, o 'cortada'.
function subidaLenta(cliente, lineaId) {
  const limite = 'subida-lenta';
  let canal;
  const cuerpo = new ReadableStream({ start(c) { canal = c; } });
  canal.enqueue(Buffer.from(`--${limite}\r\nContent-Disposition: form-data; name="fotos"; filename="lenta.png"\r\n`
    + 'Content-Type: image/png\r\n\r\n'));
  const corte = new AbortController();
  const respuesta = fetch(`${cliente.base}/api/carrito/${lineaId}/fotos`, {
    method: 'POST', body: cuerpo, duplex: 'half', signal: corte.signal,
    headers: { 'Content-Type': `multipart/form-data; boundary=${limite}`, Cookie: galletas(cliente) }
  }).then(async (r) => { await r.arrayBuffer(); return r.status; }, () => 'cortada');
  return {
    respuesta,
    terminar() { canal.enqueue(Buffer.concat([a.png(), Buffer.from(`\r\n--${limite}--\r\n`)])); canal.close(); },
    cortar() { corte.abort(); }
  };
}

// ---------- fotos con metadatos (M13) ----------
// Bloque TIFF como el EXIF de un móvil: una descripción, la orientación y una tabla GPS
function tiffConGps(orientacion) {
  const t = Buffer.alloc(82);
  t.write('II', 0, 'latin1');
  t.writeUInt16LE(42, 2);
  t.writeUInt32LE(8, 4);
  t.writeUInt16LE(3, 8); // tres entradas, en orden de etiqueta
  const entrada = (k, etiqueta, tipo, cuantos, valor) => {
    const o = 10 + k * 12;
    t.writeUInt16LE(etiqueta, o);
    t.writeUInt16LE(tipo, o + 2);
    t.writeUInt32LE(cuantos, o + 4);
    t.writeUInt32LE(valor, o + 8);
  };
  entrada(0, 0x010e, 2, 13, 50); // descripción (el texto, en 50)
  entrada(1, 0x0112, 3, 1, orientacion);
  entrada(2, 0x8825, 4, 1, 64); // tabla GPS, en 64
  t.write('SECRETO-EXIF\0', 50, 'latin1');
  t.writeUInt16LE(1, 64); // tabla GPS: latitud norte
  t.writeUInt16LE(0x0001, 66);
  t.writeUInt16LE(2, 68);
  t.writeUInt32LE(2, 70);
  t.write('N\0', 74, 'latin1');
  return t;
}
function segmentoJpg(marca, datos) {
  const cabecera = Buffer.from([0xff, marca, 0, 0]);
  cabecera.writeUInt16BE(datos.length + 2, 2);
  return Buffer.concat([cabecera, datos]);
}
// Tablas, cabecera y datos de la imagen (con un FF00 y un reinicio dentro): tienen que quedar tal cual
const IMAGEN_JPG = Buffer.concat([
  segmentoJpg(0xdb, Buffer.alloc(65, 1)),
  segmentoJpg(0xc0, Buffer.from([8, 0, 2, 0, 2, 1, 1, 0x11, 0])),
  segmentoJpg(0xda, Buffer.from([1, 1, 0, 0, 0x3f, 0])),
  Buffer.from([0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56, 0xff, 0xd9])
]);
const COLA = Buffer.from('SECRETO-COLA', 'latin1'); // lo que algunos móviles añaden tras el final
const jpgConMetadatos = () => Buffer.concat([Buffer.from([0xff, 0xd8]),
  segmentoJpg(0xe1, Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiffConGps(6)])),
  segmentoJpg(0xe1, Buffer.from('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>SECRETO-XMP</x:xmpmeta>', 'latin1')),
  segmentoJpg(0xe2, Buffer.from('ICC_PROFILE\0\x01\x01perfil-de-color', 'latin1')),
  segmentoJpg(0xed, Buffer.from('Photoshop 3.0\0SECRETO-IPTC', 'latin1')),
  segmentoJpg(0xfe, Buffer.from('SECRETO-COMENTARIO', 'latin1')),
  IMAGEN_JPG, COLA]);
function trozoPng(tipo, datos) {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'latin1'), datos]);
  const suma = Buffer.alloc(4);
  suma.writeUInt32BE(zlib.crc32(cuerpo));
  return Buffer.concat([largo, cuerpo, suma]);
}
const PNG = a.png(); // firma (8) + IHDR (25) + IDAT + IEND
const pngConMetadatos = () => Buffer.concat([PNG.subarray(0, 33),
  trozoPng('tEXt', Buffer.from('Comment\0SECRETO-PNG', 'latin1')), trozoPng('eXIf', tiffConGps(8)),
  trozoPng('tIME', Buffer.from([7, 234, 12, 12, 10, 0, 0])), PNG.subarray(33)]);
// Etiquetas (número y valor) de la primera tabla de un bloque TIFF
function etiquetasTiff(t) {
  const le = t.toString('latin1', 0, 2) === 'II';
  const u16 = (o) => (le ? t.readUInt16LE(o) : t.readUInt16BE(o));
  const u32 = (o) => (le ? t.readUInt32LE(o) : t.readUInt32BE(o));
  const ifd = u32(4);
  return Array.from({ length: u16(ifd) }, (_, k) => [u16(ifd + 2 + k * 12), u16(ifd + 2 + k * 12 + 8)]);
}
// Lo que queda del EXIF de una foto ([[0x0112, orientación]] si solo queda la orientación), o null
function exifDe(b) {
  const jpg = b.indexOf('Exif\0\0', 0, 'latin1');
  if (jpg >= 0) return etiquetasTiff(b.subarray(jpg + 6));
  const png = b.indexOf('eXIf', 0, 'latin1');
  return png >= 0 ? etiquetasTiff(b.subarray(png + 4)) : null;
}
const jpgLimpio = (b) => Buffer.isBuffer(b) && b[0] === 0xff && b[1] === 0xd8 && !b.includes('SECRETO')
  && b.includes('perfil-de-color') && igual(exifDe(b), [[0x0112, 6]])
  && b.subarray(b.length - IMAGEN_JPG.length).equals(IMAGEN_JPG);

// ---------- pruebas ----------
async function cuentasDePrueba() {
  seccion('Cuentas para las pruebas');
  await arrancar();
  const r = [];
  for (const [nombre, correo] of [['Ana López', 'ana@ejemplo.es'], ['Beto Ríos', 'beto@ejemplo.es'], ['Carla Gil', 'carla@ejemplo.es']])
    r.push(await nuevo().estado('POST', '/auth/registro', { nombre, correo, telefono: '600111222', contrasena: CLAVE, privacidad: true }));
  ok('se crean Ana, Beto y Carla', igual(r, [201, 201, 201]), r);
}

// Al principio de la batería las series de esta base temporal están vacías.
async function datosV2() {
  seccion('Cuentas, numeración, comunicaciones y actividad de v2');
  const servidor = await arrancar({ CORREO_MODO: 'archivo', CORREO_DE: 'web@monfergra.test',
    CORREO_AVISOS: 'uno@ejemplo.es,dos@ejemplo.es' });
  const adm = await admin();
  ok('el administrador tiene último acceso', await n('SELECT COUNT(*) FROM administrador WHERE id=1 AND ultimo_acceso IS NOT NULL') === 1);
  await filas('UPDATE administrador SET activo=0 WHERE id=1');
  try {
    ok('un administrador inactivo con la contraseña correcta recibe 401',
      await nuevo().estado('POST', '/auth/admin/login', { usuario: 'admin', contrasena: a.claveDeAdmin() }) === 401);
  } finally { await filas('UPDATE administrador SET activo=1 WHERE id=1'); }
  const perfil = { nombre: 'Dora Vega', correo: 'dora@ejemplo.es', telefono: '611223344' };
  const registro = await nuevo().pedir('POST', '/auth/registro', { ...perfil, privacidad: true, contrasena: CLAVE });
  const cid = registro[1].data.id;
  const c = await entrar(perfil.correo);
  ok('el cliente tiene último acceso', await n('SELECT COUNT(*) FROM cliente WHERE id=? AND ultimo_acceso IS NOT NULL', [cid]) === 1);
  ok('actualizar perfil y clave', await c.estado('PUT', '/mi/datos', { nombre: perfil.nombre, telefono: perfil.telefono, direccion: 'C/ Luna 5', nif: 'B87654321' }) === 200
    && await c.estado('PUT', '/mi/contrasena', { actual: CLAVE, nueva: 'nueva-clave-2' }) === 200);
  const [, encuesta] = await c.pedir('POST', '/encuestas', { servicio_id: 2, puntuacion: 5, comentario: 'Bien' });
  const eid = encuesta.data.id;
  ok('publicar deja cliente, fecha de revisión y administrador', await adm.estado('PATCH', `/admin/encuestas/${eid}`, { publicada: true }) === 200
    && await n('SELECT COUNT(*) FROM encuesta WHERE id=? AND cliente_id=? AND revisada_por=1 AND fecha_revision IS NOT NULL', [eid,cid]) === 1);
  ok('ocultar la encuesta', await adm.estado('PATCH', `/admin/encuestas/${eid}`, { publicada: false }) === 200);

  await filas("INSERT INTO contador_documento (tipo, anio, ultimo) VALUES ('factura', YEAR(NOW())-1, 37)");
  const factura = { ...FACTURA, titular: perfil.nombre, emailfactura: perfil.correo };
  const { pedido_id: pid } = await pedidoDe(c, [{ ...LINEA, ...perfil }, SOCORRO], factura);
  ok('primer pago', (await pagar(c, pid))[0] === 201);
  const sid = await n('SELECT id FROM solicitud WHERE pedido_id=? AND servicio_id=2', [pid]);
  const otro = await n('SELECT id FROM solicitud WHERE pedido_id=? AND servicio_id=3', [pid]);
  const ruta = `/admin/solicitudes/${sid}`;
  ok('confirmar y completar', await adm.estado('PATCH', ruta + '/confirmar', { fecha_hora: enDias(10) + 'T10:00' }) === 200
    && await adm.estado('PATCH', ruta + '/completar') === 200);
  ok('quedan las dos fechas y los dos responsables', await n(`SELECT COUNT(*) FROM solicitud WHERE id=? AND fecha_confirmacion IS NOT NULL
    AND confirmada_por=1 AND fecha_completada IS NOT NULL AND completada_por=1`, [sid]) === 1);
  ok('rechazar la otra solicitud', await adm.estado('PATCH', `/admin/solicitudes/${otro}/rechazar`) === 200);
  const documentos = () => filas('SELECT *, YEAR(fecha_emision) AS ejercicio FROM documento ORDER BY id');
  const [fac, pre] = await documentos();
  const numero = (d, prefijo, orden) => d.anio === d.ejercicio && d.secuencia === orden
    && d.numero === `${prefijo}-${d.anio}-${String(orden).padStart(6,'0')}`;
  ok('factura y presupuesto empiezan en uno sin heredar el año anterior', numero(fac,'FAC',1) && numero(pre,'PRE',1)
    && fac.pedido_id === pid && pre.solicitud_id === sid && Number(fac.importe) === 100);
  const enviados = () => filas('SELECT * FROM correo_enviado WHERE pedido_id=?', [pid]);
  await a.hasta(async () => (await enviados()).length >= 5);
  const mensajes = await enviados();
  const existe = (tipo, para, asunto, solicitud, documento) => mensajes.filter((m) =>
    m.tipo === tipo && m.destinatario === para && m.asunto === asunto && m.modo === 'archivo' && m.enviado === 1
    && m.solicitud_id === solicitud && m.documento_id === documento).length === 1;
  ok('una fila por destinatario con asunto, modo, resultado y referencias', mensajes.length === 5
    && existe('justificante', perfil.correo, `Justificante de pago · pedido nº ${pid}`, null, fac.id)
    && ['uno','dos'].every((u) => existe('aviso_pago', u + '@ejemplo.es', `Pedido nº ${pid} pagado`, null, fac.id))
    && existe('cita', perfil.correo, `Cita confirmada · solicitud nº ${sid}`, sid, pre.id)
    && existe('aviso_rechazo', SOCORRO.correo, `Solicitud nº ${otro} rechazada`, otro, null), mensajes);

  const acciones = await filas('SELECT * FROM actividad');
  for (const [accion, id] of [['cliente.registrar',cid],['cliente.entrar',cid],['cliente.actualizar',cid],
    ['cliente.cambiar_contrasena',cid],['pedido.crear',pid],['pedido.pagar',pid]])
    ok(`actividad del cliente: ${accion}`, acciones.some((r) => r.accion === accion && r.entidad_id === id && r.cliente_id === cid));
  for (const [accion, id] of [['administrador.entrar',1],['solicitud.confirmar',sid],['solicitud.completar',sid],
    ['solicitud.rechazar',otro],['encuesta.publicar',eid],['encuesta.ocultar',eid],['documento.emitir',pre.id]])
    ok(`actividad del administrador: ${accion}`, acciones.some((r) => r.accion === accion && r.entidad_id === id && r.administrador_id === 1));
  ok('actividad de emisión automática', acciones.some((r) => r.accion === 'documento.emitir' && r.entidad_id === fac.id));
  const cobrar = async () => {
    const v = nuevo();
    const p = await pedidoDe(v);
    return (await pagar(v, p.pedido_id))[0];
  };
  ok('segunda factura tras el presupuesto', await cobrar() === 201 && numero((await documentos())[2],'FAC',2));
  const codigos = await Promise.all([cobrar(), cobrar()]);
  const ultimas = (await documentos()).slice(3).sort((a,b) => a.secuencia-b.secuencia);
  ok('dos pagos concurrentes tienen dos números correlativos distintos', igual(codigos,[201,201]) && ultimas.length === 2
    && numero(ultimas[0],'FAC',3) && numero(ultimas[1],'FAC',4) && ultimas[0].pedido_id !== ultimas[1].pedido_id);
  ok('el contador separa tipo y año', igual(await filas('SELECT tipo, ultimo FROM contador_documento ORDER BY anio, CAST(tipo AS CHAR)'),
    [{ tipo:'factura',ultimo:37 }, { tipo:'factura',ultimo:4 }, { tipo:'presupuesto',ultimo:1 }]));
  const privados = [...Object.values(perfil), 'Ana', 'Beto', 'Carla', '600111222', '600123456', '600 123 456', '@', CLAVE, 'nueva-clave-2'];
  ok('ningún detalle de actividad contiene datos personales', (await filas('SELECT detalle FROM actividad')).every(
    (r) => privados.every((dato) => !(r.detalle || '').toLowerCase().includes(dato.toLowerCase()))));

  // Esperar a que terminen los tres envíos por cada factura adicional antes de retirar la tabla.
  ok('registradas las otras tres facturas y sus avisos', await a.hasta(async () => await n('SELECT COUNT(*) FROM correo_enviado') === 14));
  const carpeta = path.join(a.carpetaDeSubidas(), 'correos');
  const antes = new Set(fs.readdirSync(carpeta));
  await filas('RENAME TABLE correo_enviado TO correos_apartados');
  try {
    const [codigo, respuesta] = await nuevo().pedir('POST', '/contacto', CONTACTO);
    ok('sin registro, la API responde igual y ambos avisos llegan al disco', codigo === 201 && respuesta.data.id > 0
      && await a.hasta(() => fs.readdirSync(carpeta).filter((f) => !antes.has(f) && f.endsWith('.eml')).length === 2));
    ok('el error se registra y la aplicación sigue disponible', await a.hasta(() => servidor.texto.includes('ER_NO_SUCH_TABLE'))
      && await nuevo().estado('GET','/salud') === 200);
  } finally { await filas('RENAME TABLE correos_apartados TO correo_enviado'); }
}

async function restriccionesV2() {
  const app = a.usuarioDeLaApp();
  ok('se prueban los CHECK con el usuario de permisos mínimos', app.minimo);
  if (!app.minimo) return;
  const db = await a.conectar({ user: app.user, password: app.password, database: BD });
  try {
    for (const [regla, sql] of [
      ['ck_encuesta_puntuacion', 'INSERT INTO encuesta (servicio_id,puntuacion) VALUES (2,6)'],
      ['ck_pago_importe', "INSERT INTO pago (pedido_id,importe,estado) VALUES (1,0,'aceptado')"],
      ['ck_solicitud_desglose', 'UPDATE solicitud SET importe = importe_base + 1 WHERE id=1']
    ]) {
      let error;
      await db.beginTransaction();
      try { await db.query(sql); } catch (e) { error = e; }
      finally { await db.rollback(); }
      ok(`la base rechaza el dato por ${regla}`, error?.errno === 4025 && error.message.includes(regla), error?.message);
    }
  } finally { await db.end(); }
}

async function accesoDeClientes() {
  seccion('Acceso de clientes: tope por equipo y por cuenta (C3)');
  await arrancar();
  const intento = (correo, contrasena, extra) => nuevo().estado('POST', '/auth/login', { correo, contrasena }, { extra });
  const r = await veces(9, (i) => intento('beto@ejemplo.es', `mala-${i}-clave`));
  r.push(await intento('ana@ejemplo.es', CLAVE), await intento('beto@ejemplo.es', 'mala-9-clave'), await intento('ana@ejemplo.es', CLAVE));
  ok('desde un equipo: entrar en la cuenta propia no borra los fallos contra otra (9 + acierto + 1, y el siguiente 429)',
    igual(r, [...Array(9).fill(401), 200, 401, 429]), r);

  await arrancar({ PROXY: '1' }); // cada intento, desde un equipo distinto (X-Forwarded-For)
  const desde = (i) => ({ 'X-Forwarded-For': `203.0.113.${i}` });
  const cuenta = await veces(11, (i) => intento('beto@ejemplo.es', i === 10 ? CLAVE : `mala-${i}-clave`, desde(i + 1)));
  ok('una cuenta probada desde muchos equipos se frena a los 10 fallos, aunque después llegue la contraseña buena',
    igual(cuenta, [...Array(10).fill(401), 429]), cuenta);
  ok('variantes del mismo correo no dan intentos nuevos', await intento('BETO@Ejemplo.ES', CLAVE, desde(20)) === 429);
  const sinCuenta = await veces(11, (i) => intento('nadie@ejemplo.es', `mala-${i}-clave`, desde(30 + i)));
  ok('un correo sin cuenta se frena igual (el 429 no delata qué correos tienen cuenta)',
    igual(sinCuenta, [...Array(10).fill(401), 429]), sinCuenta);
  ok('otra cuenta, desde otro equipo, entra sin problema', await intento('carla@ejemplo.es', CLAVE, desde(50)) === 200);
}

async function cambioDeContrasena() {
  seccion('Cambio de contraseña: cierra las demás sesiones y tiene tope (M4)');
  await arrancar();
  const aqui = await entrar('ana@ejemplo.es'), otra = await entrar('ana@ejemplo.es'), beto = await entrar('beto@ejemplo.es');
  ok('cambiar la contraseña', await aqui.estado('PUT', '/mi/contrasena', { actual: CLAVE, nueva: 'otra-clave-2' }) === 200);
  ok('la otra sesión de la misma cuenta se cierra', await otra.estado('GET', '/mi/datos') === 401);
  ok('la sesión desde la que se cambia sigue abierta', await aqui.estado('GET', '/mi/datos') === 200);
  ok('las sesiones de otras cuentas no se tocan', await beto.estado('GET', '/mi/datos') === 200);
  const fallos = await veces(6, (i) => aqui.estado('PUT', '/mi/contrasena', { actual: `mala-${i}-clave`, nueva: 'tercera-clave-3' }));
  ok('con la contraseña actual mal: 5 intentos y el sexto 429', igual(fallos, [...Array(5).fill(400), 429]), fallos);
  ok('y entonces tampoco con la buena', await aqui.estado('PUT', '/mi/contrasena', { actual: 'otra-clave-2', nueva: 'tercera-clave-3' }) === 429);

  await arrancar({ SESIONES: 'memoria' }); // sesiones en memoria (desarrollo sin la tabla de sesiones)
  const aqui2 = await entrar('ana@ejemplo.es', 'otra-clave-2'), otra2 = await entrar('ana@ejemplo.es', 'otra-clave-2');
  ok('con las sesiones en memoria, igual: la otra se cierra y esta sigue',
    await aqui2.estado('PUT', '/mi/contrasena', { actual: 'otra-clave-2', nueva: 'tercera-clave-3' }) === 200
    && await otra2.estado('GET', '/mi/datos') === 401 && await aqui2.estado('GET', '/mi/datos') === 200);
}

async function caducidadDeSesiones() {
  seccion('Caducidad máxima de las sesiones: 7 días el cliente, 12 horas el administrador (M4)');
  await arrancar();
  const cliente = await entrar('beto@ejemplo.es'), adm = await admin();
  const HORA = 60 * 60 * 1000;
  const empezoHace = (c, ms) => filas("UPDATE sesion SET datos = JSON_SET(datos, '$.inicio', ?) WHERE id = ?", [Date.now() - ms, c.sesion]);
  await empezoHace(cliente, 6 * 24 * HORA);
  ok('un cliente que entró hace 6 días sigue dentro', await cliente.estado('GET', '/mi/datos') === 200);
  await empezoHace(cliente, 8 * 24 * HORA);
  ok('a los 8 días tiene que volver a entrar, aunque haya usado la web', await cliente.estado('GET', '/mi/datos') === 401);
  await empezoHace(adm, 11 * HORA);
  ok('un administrador que entró hace 11 horas sigue dentro', await adm.estado('GET', '/admin/solicitudes') === 200);
  await empezoHace(adm, 13 * HORA);
  ok('a las 13 horas tiene que volver a entrar', await adm.estado('GET', '/admin/solicitudes') === 401);
}

async function sesionesPagosYConfirmaciones() {
  seccion('Sesión nueva al entrar, importe del pago, archivos falsos y confirmaciones a la vez (I6)');
  await arrancar();
  const con = (galleta, ruta) => nuevo().estado('GET', ruta, undefined, { extra: { Cookie: galleta } });
  const v = nuevo();
  await v.pedir('POST', '/carrito', LINEA);
  const antes = galletas(v);
  await v.pedir('POST', '/auth/login', { correo: 'carla@ejemplo.es', contrasena: CLAVE });
  ok('cliente: al entrar cambia la cookie y la de antes ya no vale',
    galletas(v) !== antes && await con(antes, '/mi/datos') === 401 && await v.estado('GET', '/mi/datos') === 200);
  const w = nuevo();
  await w.pedir('POST', '/carrito', LINEA);
  const antesAdm = galletas(w);
  await w.pedir('POST', '/auth/admin/login', { usuario: 'admin', contrasena: a.claveDeAdmin() });
  ok('administrador: igual',
    galletas(w) !== antesAdm && await con(antesAdm, '/admin/solicitudes') === 401 && await w.estado('GET', '/admin/solicitudes') === 200);

  const x = nuevo();
  const pedido = await pedidoDe(x);
  let [e, r] = await pagar(x, pedido.pedido_id, { importe: '0.01', total: '0.01' });
  ok('I6c: un importe manipulado no se cobra ni se registra',
    e === 409 && r.importe === pedido.total && pedido.total === '50.00'
    && await n('SELECT COUNT(*) FROM pago WHERE pedido_id = ?', [pedido.pedido_id]) === 0, r);

  const [y, ly] = await conLinea();
  [e, r] = await subir(y, ly, unArchivo(Buffer.from('<html><script>alert(1)</script></html>'), 'image/png', 'foto.png'));
  ok('un archivo que no es una imagen, aunque diga .png, se rechaza', e === 400 && campos(r).fotos === 'Solo se admiten imágenes JPG, PNG o WebP.', r);

  const adm = await admin();
  const z = nuevo();
  const pz = (await pedidoDe(z)).pedido_id;
  await pagar(z, pz);
  const sid = (await pendientes(adm)).find((f) => f.pedido_id === pz).id;
  const codigos = await aLaVez(2, () => adm.estado('PATCH', `/admin/solicitudes/${sid}/confirmar`, { fecha_hora: `${enDias(10)}T10:00` }));
  ok('dos confirmaciones a la vez: una entra y la otra 409', igual(codigos, { 200: 1, 409: 1 }), codigos);
  ok('y queda un solo documento de la cita', await n("SELECT COUNT(*) FROM documento WHERE solicitud_id = ? AND tipo = 'presupuesto'", [sid]) === 1);
}

// Solo en la base temporal. Se restaura el catálogo incluso si falla la comprobación.
async function conImporteDePrueba(importe, trabajo) {
  const [{ importe_fijo }] = await filas('SELECT importe_fijo FROM servicio WHERE id = ?', [LINEA.servicio_id]);
  const cambiar = (valor) => filas('UPDATE servicio SET importe_fijo = ? WHERE id = ?', [valor, LINEA.servicio_id]);
  await cambiar(importe);
  try { return await trabajo(); }
  finally { await cambiar(importe_fijo); }
}

async function importeConfirmado() {
  seccion('El importe confirmado debe coincidir con el total al pagar (C1-a)');
  await arrancar();
  const v = nuevo(), adm = await admin();
  const { pedido_id, total } = await conImporteDePrueba('70.00', () => pedidoDe(v, [LINEA, SOCORRO]));
  const enviar = (datos) => v.pedir('POST', '/pagos', { pedido_id, ...datos });
  for (const datos of [{}, { importe: '' }, { importe: 'abc' }, { importe: -1 }, { importe: '120.001' }]) {
    const [e, r] = await enviar(datos);
    const mensaje = datos.importe ? 'El importe no es válido.' : 'Falta el importe que has confirmado.';
    ok(`importe ausente o inválido: ${JSON.stringify(datos)}`, e === 400 && campos(r).importe === mensaje, r);
  }
  const solicitud = (await pendientes(adm)).find((s) => s.pedido_id === pedido_id && s.servicio_id === SOCORRO.servicio_id);
  ok('se rechaza la línea de 50 € antes del pago', total === '120.00'
    && await adm.estado('PATCH', `/admin/solicitudes/${solicitud.id}/rechazar`) === 200);
  const [e, r] = await enviar({ importe: total });
  ok('el total antiguo da 409 con el nuevo importe', e === 409 && r.importe === '70.00'
    && r.error === 'El importe del pedido ha cambiado: ahora es 70,00 €. Revísalo y vuelve a confirmar el pago.', r);
  ok('sin pago y pendiente de confirmación', await n('SELECT COUNT(*) FROM pago WHERE pedido_id = ?', [pedido_id]) === 0
    && (await v.pedir('GET', `/pedidos/${pedido_id}`))[1].data.estado === 'pendiente_pago');
  const [codigo, pago] = await enviar({ importe: r.importe });
  ok('se cobra al confirmar el nuevo importe', codigo === 201 && pago.data.importe === '70.00', pago);

  await conImporteDePrueba('120.00', async () => {
    for (const importe of ['120', 120, '120.00']) {
      const pedido = await pedidoDe(v);
      const [estado, resp] = await pagar(v, pedido.pedido_id, { importe });
      ok(`se acepta ${JSON.stringify(importe)}`, estado === 201 && resp.data.importe === '120.00', resp);
    }
  });
}

// Texto de un PDF generado por logica/pdf.js (cadenas hexadecimales en WinAnsi)
function textoDelPdf(buf) {
  const t = buf.toString('latin1');
  const { leerWin1252 } = require('./win1252');
  return [...t.matchAll(/<([0-9a-f]*)> Tj/g)].map((m) => leerWin1252(Buffer.from(m[1], 'hex'))).join('\n');
}

async function justificanteConservaLoCobrado() {
  seccion('El justificante y el histórico conservan lo cobrado (C1-b)');
  await arrancar();
  const adm = await admin();
  for (const despues of [true, false]) {
    const v = nuevo();
    const { pedido_id } = await conImporteDePrueba('70.00', () => pedidoDe(v, [LINEA, SOCORRO]));
    const s = (await pendientes(adm)).find((f) => f.pedido_id === pedido_id && f.servicio_id === SOCORRO.servicio_id);
    const rechazar = () => adm.estado('PATCH', `/admin/solicitudes/${s.id}/rechazar`);
    const momento = despues ? 'después' : 'antes';
    const total = despues ? '120.00' : '70.00';
    if (!despues) ok('rechazo antes del pago', await rechazar() === 200);
    const [codigo, pago] = await pagar(v, pedido_id);
    ok(`pago de ${total} €`, codigo === 201 && pago.data.importe === total, pago);
    if (despues) ok('rechazo después del pago', await rechazar() === 200);
    ok('pago simulado, fecha de pago y línea no rechazada cobrada', await n(
      `SELECT COUNT(*) FROM pedido p JOIN pago a ON a.pedido_id=p.id JOIN solicitud s ON s.pedido_id=p.id
       WHERE p.id=? AND p.fecha_pago IS NOT NULL AND a.simulado=1 AND s.estado<>'rechazada' AND s.cobrada=1`, [pedido_id]) === 1);
    ok(`rechazo ${momento}: fecha, administrador, cobro y actividad`, await n(
      `SELECT COUNT(*) FROM solicitud s JOIN actividad a ON a.entidad_id=s.id AND a.accion='solicitud.rechazar'
       WHERE s.id=? AND s.fecha_confirmacion IS NULL AND s.fecha_rechazo IS NOT NULL AND s.rechazada_por=1
       AND a.administrador_id=1 AND s.cobrada=?`, [s.id, Number(despues)]) === 1);
    const pedido = (await v.pedir('GET', '/pedidos'))[1].data.find((p) => p.id === pedido_id);
    const rechazada = pedido.solicitudes.find((f) => f.id === s.id);
    ok(`rechazo ${momento}: total y solicitudes cobradas`, pedido.total === total && pedido.solicitudes.length === 2
      && rechazada.estado === 'rechazada' && rechazada.cobrada === despues
      && pedido.solicitudes.find((f) => f.id !== s.id).cobrada === true
      && pedido.solicitudes.every((f) => !('fecha_confirmacion' in f)), pedido);
    const documentos = () => filas("SELECT numero, ruta_pdf FROM documento WHERE pedido_id = ? AND tipo = 'factura'", [pedido_id]);
    const [doc] = await documentos();
    const archivo = path.join(a.carpetaDeSubidas(), doc.ruta_pdf);
    fs.unlinkSync(archivo);
    const [e, pdf] = await v.pedir('GET', `/pedidos/${pedido_id}/factura`);
    const texto = e === 200 ? textoDelPdf(pdf) : '';
    const actuales = await documentos();
    ok(`rechazo ${momento}: se regenera el mismo número`, e === 200 && actuales.length === 1
      && actuales[0].numero === doc.numero && texto.includes(doc.numero) && fs.existsSync(archivo));
    ok(`rechazo ${momento}: conceptos y total del PDF`, texto.includes('Reserva de visita técnica')
      && texto.includes('Reserva de socorrista') === despues && texto.includes(`Total (IVA incluido): ${total.replace('.', ',')} €`), texto);
  }
}

async function pedidosYPagos() {
  seccion('Topes de pedidos y pagos, y textos sin enlaces (I1)');
  await arrancar();
  const v = nuevo();
  const pedidos = await veces(6, async () => { await v.pedir('POST', '/carrito', LINEA); return v.estado('POST', '/pedidos', FACTURA); });
  ok('pedidos: 5 por sesión y hora', igual(pedidos, [...Array(5).fill(201), 429]), pedidos);
  const w = nuevo();
  const { pedido_id: pid, total } = await pedidoDe(w);
  const pagos = await veces(11, () => w.estado('POST', '/pagos', { pedido_id: pid, importe: total, resultado: 'rechazado' }));
  ok('pagos: 10 intentos por sesión y hora, también los rechazados', igual(pagos, [...Array(10).fill(201), 429]), pagos);

  const x = nuevo(); // en este mismo arranque: con el tope por equipo ya lleno, todo daría 429
  let [e, r] = await x.pedir('POST', '/carrito', { ...LINEA, nombre: 'Gana dinero en www.estafa.es' });
  ok('el nombre de una solicitud no admite enlaces', e === 400 && /sin enlaces/.test(campos(r).nombre), r);
  await x.pedir('POST', '/carrito', LINEA);
  [e, r] = await x.pedir('POST', '/pedidos', { ...FACTURA, titular: 'AVISO: llame ya a www.estafa.es', domicilio: 'Pague en https://estafa.example' });
  ok('ni el titular ni el domicilio de la factura (salen en el PDF y en el correo)',
    e === 400 && /sin enlaces/.test(campos(r).titular) && /sin enlaces/.test(campos(r).domicilio), r);
  ok('un nombre y una dirección normales, con tildes y signos, sí',
    await x.estado('POST', '/pedidos', { ...FACTURA, titular: 'Comunidad «Mar Azul», Fase 2-B', domicilio: 'C/ Ñandú nº 3, 2ª (Aguadulce)' }) === 201);

  await arrancar();
  const porEquipo = [];
  for (let s = 0; s < 5; s += 1) {
    const c = nuevo();
    porEquipo.push(...await veces(s < 4 ? 5 : 1, async () => { await c.pedir('POST', '/carrito', LINEA); return c.estado('POST', '/pedidos', FACTURA); }));
  }
  ok('pedidos: 20 por equipo y hora, aunque cambie de sesión', igual(contar(porEquipo), { 201: 20, 429: 1 }), contar(porEquipo));
}

async function subidaDeFotos() {
  seccion('Topes de la subida de fotos (I2)');
  await arrancar();
  const [v, l] = await conLinea();
  const rechazadas = await veces(10, async () => (await conFotos(v, l, 6))[0]);
  const [e, r] = await conFotos(v, l, 1);
  ok('las subidas rechazadas también cuentan: 10 envíos de 6 fotos y el siguiente, aunque sea bueno, 429',
    igual(rechazadas, Array(10).fill(400)) && e === 429 && r.error === 'Has subido demasiadas fotos seguidas. Inténtalo más tarde.', [rechazadas, e, r]);
  for (let i = 0; i < 2; i += 1) {
    const [c, lc] = await conLinea();
    await veces(10, () => conFotos(c, lc, 6));
  }
  const [w, lw] = await conLinea();
  ok('por equipo: 30 envíos por hora, aunque cambie de sesión', (await conFotos(w, lw, 1))[0] === 429);

  await arrancar();
  const [c, lc] = await conLinea();
  const lentas = [subidaLenta(c, lc), subidaLenta(c, lc)];
  const otraSubida = async () => { const [d, ld] = await conLinea(); return conFotos(d, ld, 1); };
  let tercera;
  await a.hasta(async () => { tercera = await otraSubida(); return tercera[0] === 429; });
  ok('con dos subidas en marcha desde el mismo equipo, la tercera espera: 429',
    tercera[0] === 429 && tercera[1].error === 'Ya hay otra subida de fotos en marcha. Espera a que termine.', tercera);
  lentas[0].terminar();
  ok('la subida lenta, al terminar, se guarda', await lentas[0].respuesta === 201);
  lentas[1].cortar();
  await lentas[1].respuesta;
  let despues;
  await a.hasta(async () => { despues = await otraSubida(); return despues[0] === 201; });
  ok('al terminar o cortarse las subidas, el equipo vuelve a poder subir', despues[0] === 201, despues);
}

async function privacidadYCondiciones() {
  seccion('Privacidad, condiciones y correos que el servidor de correo acepta (I4, M5)');
  await arrancar();
  let [e, r] = await nuevo().pedir('POST', '/contacto', { nombre: 'Eva', contacto: 'e@b.es', mensaje: 'Hola' });
  ok('contacto sin aceptar la privacidad: 400 junto a la casilla', e === 400 && campos(r).privacidad === 'Debes aceptar la política de privacidad.', r);
  ok('con la casilla a false, igual', campos((await nuevo().pedir('POST', '/contacto', { ...CONTACTO, privacidad: false }))[1]).privacidad === 'Debes aceptar la política de privacidad.');
  ok('aceptada, entra', await nuevo().estado('POST', '/contacto', CONTACTO) === 201);
  const v = nuevo();
  await v.pedir('POST', '/carrito', LINEA);
  [e, r] = await v.pedir('POST', '/pedidos', { ...FACTURA, condiciones: false });
  ok('pedido con las condiciones sin marcar: 400 junto a la casilla', e === 400 && campos(r).condiciones === 'Debes aceptar las condiciones de la reserva.', r);
  ok('con las condiciones marcadas: 201', await v.estado('POST', '/pedidos', { ...FACTURA, condiciones: true }) === 201);
  const [w] = await conLinea();
  const { condiciones, ...sinCasilla } = FACTURA;
  [e, r] = await w.pedir('POST', '/pedidos', sinCasilla);
  ok('sin el campo condiciones: 400 junto a la casilla',
    e === 400 && campos(r).condiciones === 'Debes aceptar las condiciones de la reserva.', r);
  ok('con la casilla del formulario en on: 201', await w.estado('POST', '/pedidos', { ...FACTURA, condiciones: 'on' }) === 201);

  const malos = ['josé@ejemplo.es', 'ana(casa)@ejemplo.es', 'ana@ejemplo', '"a b"@ejemplo.es', 'a@b.es, c@d.es'];
  const errores = await veces(malos.length, async (i) => campos((await nuevo().pedir('POST', '/carrito', { ...LINEA, correo: malos[i] }))[1]).correo);
  ok('correos que el servidor de correo no aceptaría se rechazan en el formulario',
    errores.every((x) => x === 'Escribe un correo válido, por ejemplo nombre@dominio.es.'), errores);
  ok('un correo normal, con puntos, guiones y +, sí', await nuevo().estado('POST', '/carrito', { ...LINEA, correo: 'ana.lopez-gil+obras@mi-empresa.com.es' }) === 201);
}

async function valoraciones() {
  seccion('Resumen de valoraciones: solo cuentan las publicadas (I5)');
  await arrancar();
  const adm = await admin();
  const resumen = async () => (await nuevo().pedir('GET', '/encuestas/resumen'))[1].data;
  const deServicio = (x) => Number((x.por_servicio.find((s) => s.servicio_id === 2) || { total: 0 }).total);
  const antes = await resumen();
  const [e, r] = await nuevo().pedir('POST', '/encuestas', { servicio_id: 2, puntuacion: 1 });
  const despues = await resumen();
  ok('una valoración sin publicar no cambia la nota pública', e === 201 && igual(despues, antes), [antes, despues]);
  await adm.pedir('PATCH', `/admin/encuestas/${r.data.id}`, { publicada: true });
  const publicada = await resumen();
  ok('al publicarla, sí cuenta', Number(publicada.total) === Number(antes.total) + 1 && deServicio(publicada) === deServicio(antes) + 1, [antes, publicada]);
}

async function fechasDeCitas() {
  seccion('Fechas de citas y reservas: ni pasadas ni a más de un año (M3)');
  await arrancar();
  const adm = await admin();
  const v = nuevo();
  const pid = (await pedidoDe(v)).pedido_id;
  await pagar(v, pid);
  const sid = (await pendientes(adm)).find((f) => f.pedido_id === pid).id;
  const confirmar = (fechaHora) => adm.pedir('PATCH', `/admin/solicitudes/${sid}/confirmar`, { fecha_hora: fechaHora });
  const error = async (fechaHora) => campos((await confirmar(fechaHora))[1]).fecha_hora;
  ok('cita en un día que ya ha pasado', await error(`${enDias(-1)}T12:00`) === 'La fecha no puede ser anterior a hoy.');
  ok('cita hoy, a una hora que ya ha pasado', await error(`${enDias(0)}T00:00`) === 'Esa hora de hoy ya ha pasado. Elige una hora posterior.');
  ok('cita a más de un año vista', await error(`${enDias(400)}T12:00`) === 'La cita no puede estar a más de un año vista.');
  const [e, r] = await confirmar(`${dentroDeUnAnio()}T12:00`);
  ok('justo dentro de un año, sí', e === 200, r);
  // M3 en el modelo: la hora de la visita es «datetime». Un «timestamp» la movería según la zona horaria de la
  // conexión y no admitiría fechas después del 19/01/2038.
  const enElPanel = async () => (await adm.pedir('GET', '/admin/solicitudes?estado=confirmada'))[1].data.find((f) => f.id === sid)?.fecha_hora_visita;
  const enUtc = await a.conectar({ database: BD, dateStrings: true });
  try {
    await enUtc.query("SET time_zone = '+00:00'");
    const leerEnUtc = async () => (await enUtc.query('SELECT fecha_hora_visita AS f FROM solicitud_presupuesto WHERE solicitud_id = ?', [sid]))[0][0].f;
    const cita = `${dentroDeUnAnio()} 12:00:00`;
    ok('la hora de la cita se lee igual desde otra zona horaria (UTC)', await enElPanel() === cita && await leerEnUtc() === cita,
      [await enElPanel(), await leerEnUtc()]);
    await filas("UPDATE solicitud_presupuesto SET fecha_hora_visita = '2040-01-15 10:00:00' WHERE solicitud_id = ?", [sid]);
    ok('admite una cita después de 2038, sin cambiarla', await enElPanel() === '2040-01-15 10:00:00' && await leerEnUtc() === '2040-01-15 10:00:00',
      [await enElPanel(), await leerEnUtc()]);
  } finally {
    await enUtc.end();
  }
  let [es, rs] = await nuevo().pedir('POST', '/carrito', { ...SOCORRO, fecha_inicio: enDias(400), fecha_fin: enDias(401) });
  ok('socorrismo a más de un año vista: aviso en las dos fechas', es === 400
    && campos(rs).fecha_inicio === 'La fecha de inicio no puede estar a más de un año vista.'
    && campos(rs).fecha_fin === 'La fecha final no puede estar a más de un año vista.', rs);
  [es, rs] = await nuevo().pedir('POST', '/carrito', { ...SOCORRO, fecha_inicio: enDias(300), fecha_fin: enDias(400) });
  ok('o solo en la final', es === 400 && !campos(rs).fecha_inicio && campos(rs).fecha_fin === 'La fecha final no puede estar a más de un año vista.', rs);
  ok('dentro del año, entra', await nuevo().estado('POST', '/carrito', { ...SOCORRO, fecha_inicio: enDias(300), fecha_fin: dentroDeUnAnio() }) === 201);
}

async function serviciosAdmin() {
  seccion('Servicios del panel, importes de reserva y ofertas');
  await arrancar();
  const ruta = '/admin/servicios', id = LINEA.servicio_id;
  const adm = await admin();
  for (const [c, codigo] of [[nuevo(), 401], [await entrar('carla@ejemplo.es'), 403]]) {
    ok('listar servicios sin permisos: ' + codigo, await c.estado('GET', ruta) === codigo);
    ok('cambiar reserva sin permisos: ' + codigo, await c.estado('PATCH', ruta + '/' + id, { importe_fijo: 50 }) === codigo);
  }
  const cambiar = (importe_fijo, clave = id) => adm.pedir('PATCH', ruta + '/' + clave, { importe_fijo });
  const base = () => n('SELECT importe_fijo FROM servicio WHERE id = ?', [id]);
  const actividad = () => filas("SELECT administrador_id, detalle FROM actividad WHERE accion='servicio.importe' AND entidad='servicio' AND entidad_id=?", [id]);
  const [estado, lista] = await adm.pedir('GET', ruta);
  ok('los tres servicios con sus campos y el recuento', estado === 200 && lista.data.length === 3 &&
    lista.data.every(s => s.id && s.nombre && s.tipo_solicitud && Number(s.importe_fijo) > 0 && Number.isInteger(s.ofertas_activas)), lista);
  ok('id no numérico: 400', (await cambiar(60, 'abc'))[0] === 400);
  ok('servicio inexistente: 404', (await cambiar(60, 999999))[0] === 404);

  await conImporteDePrueba('50.00', async () => {
    for (const valor of [0, -5, 'abc', '1.234', 10000000, '', null, [60]]) {
      const [e, r] = await cambiar(valor);
      ok('importe inválido ' + JSON.stringify(valor), e === 400 && Boolean(campos(r).importe_fijo), r);
    }
    const anterior = await pedidoDe(nuevo());
    const carrito = nuevo();
    ok('se abre otro carrito', await carrito.estado('POST', '/carrito', LINEA) === 201);
    const [codigo, respuesta] = await cambiar('60,50');
    ok('cambio con coma guardado y devuelto', codigo === 200 && respuesta.data.id === id &&
      respuesta.data.importe_fijo === '60.50' && await base() === 60.5, respuesta);
    const registros = await actividad();
    ok('actividad con administrador, importe anterior y nuevo', igual(registros, [{ administrador_id: 1, detalle: '50.00 → 60.50' }]), registros);
    const [s] = await filas('SELECT importe_base, importe FROM solicitud WHERE pedido_id = ?', [anterior.pedido_id]);
    ok('lo ya pedido conserva ambos importes', s.importe_base === '50.00' && s.importe === '50.00', s);
    const [e, pedido] = await carrito.pedir('POST', '/pedidos', FACTURA);
    ok('el carrito abierto toma la reserva nueva al pedir', e === 201 && pedido.data.total === '60.50', pedido);
    for (const valor of [60.5, 999999.99, 60]) {
      ok('se acepta ' + valor, (await cambiar(valor))[0] === 200 && await base() === valor);
    }

    const oferta = { servicio_id: id, titulo: 'Verano', fecha_inicio: enDias(2), fecha_fin: enDias(10), tipo_descuento: 'importe', valor: 40 };
    const [alta, creada] = await adm.pedir('POST', '/admin/ofertas', oferta);
    ok('se programa el descuento', alta === 201, creada);
    const url = '/admin/ofertas/' + creada.data.id;
    try {
      const recuento = async () => (await adm.pedir('GET', ruta))[1].data.find(s => s.id === id).ofertas_activas;
      const antes = lista.data.find(s => s.id === id).ofertas_activas;
      ok('cuenta la programada', await recuento() === antes + 1);
      const total = (await actividad()).length;
      const [error, r] = await cambiar(40);
      ok('rechaza la reserva gratis e identifica oferta y descuento', error === 400 &&
        /Verano.*40,00 €/.test(campos(r).importe_fijo) && await base() === 60 && (await actividad()).length === total, r);
      ok('oferta vigente de porcentaje', await adm.estado('PUT', url, { ...oferta, fecha_inicio: enDias(0), tipo_descuento: 'porcentaje', valor: 99 }) === 200);
      const [c, rechazo] = await cambiar('0,01');
      ok('el porcentaje redondea a cero', c === 400 && /99,00 %/.test(campos(rechazo).importe_fijo) && await base() === 60, rechazo);
      await adm.pedir('PATCH', url + '/activa', { activa: false });
      ok('desactivada no cuenta ni bloquea', await recuento() === antes && (await cambiar('0,01'))[0] === 200);
      const [r409, reactivar] = await adm.pedir('PATCH', url + '/activa', { activa: true });
      ok('no se reactiva si con el importe nuevo dejaría la reserva gratis', r409 === 409 && /gratis/.test(reactivar.error) &&
        await n('SELECT activa FROM oferta WHERE id = ?', [creada.data.id]) === 0, reactivar);
      ok('con un importe mayor sí se reactiva', (await cambiar(60))[0] === 200 &&
        await adm.estado('PATCH', url + '/activa', { activa: true }) === 200);
    } finally { await adm.pedir('DELETE', url); }
  });
}

async function ofertasEImportes() {
  seccion('Ofertas que no dejan la reserva gratis, ofertas desactivadas e importes al céntimo (M1, M2, X1)');
  await arrancar();
  const adm = await admin();
  const OFERTA = { servicio_id: 2, titulo: 'Prueba', fecha_inicio: enDias(0), fecha_fin: enDias(30), tipo_descuento: 'porcentaje', valor: '100' };
  let [e, r] = await adm.pedir('POST', '/admin/ofertas', OFERTA);
  ok('una oferta del 100 % no se crea', e === 400 && campos(r).valor === 'El porcentaje tiene que ser menor que 100: la reserva no puede salir gratis.', r);
  [e, r] = await adm.pedir('POST', '/admin/ofertas', { ...OFERTA, tipo_descuento: 'importe', valor: '50' });
  ok('un descuento igual al importe de la reserva no se crea',
    e === 400 && campos(r).valor === 'El descuento tiene que ser menor que el importe de la reserva (50.00 €): la reserva no puede salir gratis.', r);
  await conImporteDePrueba('0.40', async () => {
    const [codigo, respuesta] = await adm.pedir('POST', '/admin/ofertas', { ...OFERTA, valor: '99.99' });
    ok('C1-c: el 99,99 % sobre 0,40 € redondea a cero y se rechaza',
      codigo === 400 && campos(respuesta).valor === 'Con este descuento la reserva quedaría en 0,00 €: no puede salir gratis.', respuesta);
  });
  ok('uno de 49,99 € sí', await adm.estado('POST', '/admin/ofertas', { ...OFERTA, tipo_descuento: 'importe', valor: '49.99', fecha_inicio: enDias(60), fecha_fin: enDias(61) }) === 201);
  [e, r] = await adm.pedir('POST', '/admin/ofertas', { ...OFERTA, valor: '33.33' });
  const oferta = r.data;
  ok('una del 33,33 % también', e === 201, r);
  const pedido = await pedidoDe(nuevo());
  ok('y el pedido redondea al céntimo: 50 € − 33,33 % = 33,34 €', pedido.total === '33.34', pedido);

  await adm.pedir('PATCH', `/admin/ofertas/${oferta.id}/activa`, { activa: false });
  [e, r] = await adm.pedir('PUT', `/admin/ofertas/${oferta.id}`, { ...OFERTA, valor: '20', titulo: 'Prueba editada' });
  ok('editar una oferta desactivada sin mandar «activa» la deja desactivada', e === 200 && !r.data.activa && r.data.titulo === 'Prueba editada', r);
  ok('y no sale entre las ofertas públicas', !(await nuevo().pedir('GET', '/ofertas/activas'))[1].data.some((o) => o.id === oferta.id));
  [e, r] = await adm.pedir('PUT', `/admin/ofertas/${oferta.id}`, { ...OFERTA, valor: '20', activa: true });
  ok('mandando activa: true, se activa', e === 200 && Boolean(r.data.activa), r);
  await adm.pedir('PATCH', `/admin/ofertas/${oferta.id}/activa`, { activa: false }); // que no cambie el resto de pruebas

  const w = nuevo();
  const cero = (await pedidoDe(w)).pedido_id;
  await filas('UPDATE solicitud SET importe = 0, descuento = importe_base WHERE pedido_id = ?', [cero]);
  [e, r] = await pagar(w, cero);
  ok('un pedido que suma 0,00 € no se cobra: 409 y sin pago',
    e === 409 && r.error.includes('0,00 €') && await n('SELECT COUNT(*) FROM pago WHERE pedido_id = ?', [cero]) === 0, r);
}

async function chatAlEntrar() {
  seccion('El chat anónimo pasa a la cuenta también al iniciar sesión (M10)');
  await arrancar();
  const carla = await n("SELECT id FROM cliente WHERE correo = 'carla@ejemplo.es'");
  const suyas = () => n('SELECT COUNT(*) FROM conversacion WHERE cliente_id = ?', [carla]);
  const v = nuevo();
  await v.pedir('POST', '/chat/mensajes', { nombre: 'Carla', contenido: 'Hola, ¿hacéis piscinas en Vícar?' });
  ok('antes de entrar, la conversación no es de nadie', await suyas() === 0);
  ok('al entrar, pasa a su cuenta', await v.estado('POST', '/auth/login', { correo: 'carla@ejemplo.es', contrasena: CLAVE }) === 200 && await suyas() === 1);
  const otro = await entrar('carla@ejemplo.es');
  ok('y la ve desde otro navegador', (await otro.pedir('GET', '/chat/mensajes'))[1].data.mensajes.some((m) => m.contenido.includes('Vícar')));
}

async function variasPeticionesALaVez() {
  seccion('Varias peticiones a la vez sobre el mismo carrito (M11)');
  await arrancar();
  const rondas = await veces(5, async () => {
    const [c, l1] = await conLinea();
    const l2 = (await c.pedir('POST', '/carrito', LINEA))[1].data.id;
    const codigos = (await Promise.all([conFotos(c, l1), conFotos(c, l2)])).map(([e]) => e);
    return { codigos, fotos: (await c.pedir('GET', '/carrito'))[1].data.lineas.map((l) => l.total_fotos) };
  });
  ok('dos subidas a la vez a dos solicitudes: se guardan las dos (5 de 5 veces)',
    rondas.every((x) => igual(x.codigos, [201, 201]) && igual(x.fotos, [1, 1])), rondas);
  const altas = await veces(5, async () => {
    const c = nuevo();
    await c.pedir('POST', '/carrito', LINEA); // primero una, para que la sesión ya exista
    await Promise.all([1, 2, 3].map(() => c.pedir('POST', '/carrito', LINEA)));
    return (await c.pedir('GET', '/carrito'))[1].data.total_lineas;
  });
  ok('tres altas a la vez en el carrito: entran las tres (5 de 5 veces)', igual(altas, Array(5).fill(4)), altas);
}

async function pedidosSinPagar() {
  seccion('Pedidos sin pagar en 7 días: se cancelan y se borran sus fotos (M12)');
  await arrancar();
  const pedidoConFoto = async () => {
    const [c, lid] = await conLinea();
    await conFotos(c, lid, 1);
    const p = (await c.pedir('POST', '/pedidos', FACTURA))[1].data.pedido_id;
    return { c, p, s: await n('SELECT id FROM solicitud WHERE pedido_id = ?', [p]) };
  };
  const viejo = await pedidoConFoto(), reciente = await pedidoConFoto(), pagado = await pedidoConFoto();
  await pagar(pagado.c, pagado.p);
  await filas('UPDATE pedido SET fecha = fecha - INTERVAL 8 DAY WHERE id IN (?)', [[viejo.p, pagado.p]]);
  await filas('UPDATE pedido SET fecha = fecha - INTERVAL 6 DAY WHERE id = ?', [reciente.p]);
  const carpeta = (x) => path.join(a.carpetaDeSubidas(), 'solicitudes', String(x.s));
  ok('antes de reiniciar, las tres fotos están guardadas', [viejo, reciente, pagado].every((x) => fs.existsSync(carpeta(x))));
  await arrancar(); // al arrancar se cancelan los que tocan (y después, cada hora)
  const adm = await admin();
  const estado = async (x) => (await filas('SELECT estado FROM pedido WHERE id = ?', [x.p]))[0].estado;
  const fotos = (x) => n('SELECT COUNT(*) FROM foto_solicitud WHERE solicitud_id = ?', [x.s]);
  ok('el de hace 8 días sin pagar queda cancelado, sin fotos en la base ni en el disco',
    await estado(viejo) === 'cancelado' && await fotos(viejo) === 0 && !fs.existsSync(carpeta(viejo)));
  ok('cancelación fechada, con motivo y actividad sin usuario', await n(
    `SELECT COUNT(*) FROM pedido p JOIN actividad a ON a.entidad_id=p.id AND a.accion='pedido.cancelar_sin_pagar'
     WHERE p.id=? AND p.fecha_cancelacion IS NOT NULL AND p.motivo_cancelacion='sin_pagar'
       AND a.cliente_id IS NULL AND a.administrador_id IS NULL`, [viejo.p]) === 1);
  ok('ya no sale en el panel y no se puede pagar', !(await pendientes(adm)).some((f) => f.pedido_id === viejo.p) && (await pagar(viejo.c, viejo.p))[0] === 409);
  ok('el de hace 6 días sigue igual y se puede pagar', await estado(reciente) === 'pendiente_pago' && await fotos(reciente) === 1
    && fs.existsSync(carpeta(reciente)) && (await pagar(reciente.c, reciente.p))[0] === 201);
  ok('un pedido pagado no se toca aunque sea antiguo', await estado(pagado) === 'pagado' && await fotos(pagado) === 1 && fs.existsSync(carpeta(pagado)));
}

async function fotosSinMetadatos() {
  seccion('Fotos sin metadatos: ni GPS, ni textos, ni fecha; se conservan la orientación y el color (M13)');
  await arrancar();
  const [v, lid] = await conLinea();
  const carpeta = path.join(a.carpetaDeSubidas(), 'pendientes', lid);
  const ultima = () => fs.readFileSync(path.join(carpeta, fs.readdirSync(carpeta).sort().at(-1)));
  let [e, r] = await subir(v, lid, unArchivo(jpgConMetadatos(), 'image/jpeg', 'movil.jpg'));
  ok('JPG de móvil: se guarda sin GPS, XMP, IPTC, comentarios ni lo de después del final; con la orientación, el color y la imagen intactos',
    e === 201 && jpgLimpio(ultima()), [e, r]);
  const cortada = jpgConMetadatos().subarray(0, -(COLA.length + 2)); // sin el final de la imagen
  [e, r] = await subir(v, lid, unArchivo(cortada, 'image/jpeg', 'cortada.jpg'));
  let guardada = ultima();
  ok('JPG cortado (le falta el final): también se limpia y se guarda lo que hay', e === 201 && !guardada.includes('SECRETO')
    && igual(exifDe(guardada), [[0x0112, 6]]) && guardada.subarray(guardada.length - IMAGEN_JPG.length + 2).equals(IMAGEN_JPG.subarray(0, -2)), [e, r]);
  [e, r] = await subir(v, lid, unArchivo(pngConMetadatos(), 'image/png', 'captura.png'));
  guardada = ultima();
  ok('PNG: sin textos ni fecha, el EXIF solo con la orientación y la imagen intacta', e === 201 && !guardada.includes('SECRETO')
    && !guardada.includes('tIME') && igual(exifDe(guardada), [[0x0112, 8]]) && guardada.subarray(0, 33).equals(PNG.subarray(0, 33))
    && guardada.subarray(guardada.length - (PNG.length - 33)).equals(PNG.subarray(33)), [e, r]);
  [e, r] = await subir(v, lid, unArchivo(pngConMetadatos().subarray(0, -17), 'image/png', 'cortada.png'));
  guardada = ultima();
  ok('PNG cortado: también sin textos', e === 201 && !guardada.includes('SECRETO') && igual(exifDe(guardada), [[0x0112, 8]]), [e, r]);

  const adm = await admin();
  [e, r] = await adm.pedir('POST', '/admin/obras', undefined,
    { crudo: unArchivo(jpgConMetadatos(), 'image/jpeg', 'obra.jpg', { servicio_id: 2, titulo: 'Reforma de piscina', anio: 2025 }) });
  const [ei, publica] = e === 201 ? await nuevo().pedir('GET', r.data.fotos[0].url, undefined, { rutaCompleta: true }) : [e, null];
  ok('foto de una obra realizada (es pública): se publica sin GPS ni textos', e === 201 && ei === 200 && jpgLimpio(publica), [e, r]);
}

async function peticionesDeOtrasWebs() {
  seccion('Envíos lanzados desde otra web (M14)');
  await arrancar();
  const PROPIA = `http://localhost:${a.PUERTO}`;
  const salir = (cabeceras) => nuevo().pedir('POST', '/auth/logout', undefined, { extra: cabeceras });
  const [e, r] = await salir({ 'Sec-Fetch-Site': 'cross-site' });
  ok('Sec-Fetch-Site: cross-site → 403 con su mensaje', e === 403 && r.error === RECHAZO, r);
  ok('same-site (un subdominio hermano del hosting) → 403', (await salir({ 'Sec-Fetch-Site': 'same-site' }))[0] === 403);
  ok('same-origin (la propia web) y none (escrita a mano) → pasan',
    (await salir({ 'Sec-Fetch-Site': 'same-origin' }))[0] === 200 && (await salir({ 'Sec-Fetch-Site': 'none' }))[0] === 200);
  ok('sin Sec-Fetch-Site, un Origin ajeno o «null» → 403',
    (await salir({ Origin: 'http://otra.web' }))[0] === 403 && (await salir({ Origin: 'null' }))[0] === 403);
  ok('con el Origin propio → pasa', (await salir({ Origin: PROPIA }))[0] === 200);
  ok('sin ninguna de las dos (curl, herramientas) → pasa', (await salir({}))[0] === 200);
  ok('las consultas (GET) no se tocan', await nuevo().estado('GET', '/servicios', undefined, { extra: { 'Sec-Fetch-Site': 'cross-site' } }) === 200);
  const v = nuevo();
  ok('un envío ajeno no llega a guardar nada', (await v.pedir('POST', '/carrito', LINEA, { extra: { 'Sec-Fetch-Site': 'cross-site' } }))[0] === 403
    && (await v.pedir('GET', '/carrito'))[1].data.total_lineas === 0);
  await arrancar({ PROXY: '1' });
  const tras = (origen) => nuevo().estado('POST', '/auth/logout', undefined, { extra: { Origin: origen, 'X-Forwarded-Proto': 'https' } });
  ok('detrás de un proxy con HTTPS vale https://… y no http://…', await tras(`https://localhost:${a.PUERTO}`) === 200 && await tras(PROPIA) === 403);
}

async function facturaConDosProcesos() {
  seccion('Factura pedida a la vez a dos procesos, con las claves únicas del modelo (M15)');
  try {
    const uno = await arrancar();
    const otro = new a.Servidor(BD, { PUERTO: String(a.PUERTO + 1) });
    servidores.push(otro);
    if (!await otro.esperar()) throw new Error(`el segundo servidor no arranca: ${otro.texto}`);
    const rondas = await veces(5, async () => {
      const v = nuevo();
      const pid = (await pedidoDe(v)).pedido_id;
      await pagar(v, pid);
      await filas("DELETE FROM documento WHERE pedido_id = ? AND tipo = 'factura'", [pid]); // que los dos la tengan que emitir
      const w = nuevo();
      w.base = `http://localhost:${a.PUERTO + 1}`;
      w.cookies = new Map(v.cookies); // la misma sesión (está en la base), en el otro proceso
      const codigos = await Promise.all([v.estado('GET', `/pedidos/${pid}/factura`), w.estado('GET', `/pedidos/${pid}/factura`)]);
      return { codigos, facturas: await n("SELECT COUNT(*) FROM documento WHERE pedido_id = ? AND tipo = 'factura'", [pid]) };
    });
    ok('los dos procesos responden con la factura y solo queda una (5 de 5 veces)',
      rondas.every((x) => igual(x.codigos, [200, 200]) && x.facturas === 1), rondas);
    ok('sin errores en el registro de ninguno', !uno.texto.includes('Error') && !otro.texto.includes('Error'), uno.texto + otro.texto);

    // Las claves del modelo, directamente en la base: una factura por pedido y un presupuesto por solicitud
    let secuencia = 900000;
    const meter = async (tipo, numero, columna, id) => {
      try {
        await filas(`INSERT INTO documento (tipo, numero, ${columna}, ruta_pdf, anio, secuencia) VALUES (?, ?, ?, 'documentos/prueba.pdf', 2001, ?)`, [tipo, numero, id, ++secuencia]);
        return 'entra';
      } catch (e) { return e.code; }
    };
    const [factura] = await filas("SELECT pedido_id FROM documento WHERE tipo = 'factura' AND pedido_id IS NOT NULL LIMIT 1");
    ok('la base no admite una segunda factura del mismo pedido', await meter('factura', 'PRUEBA-M15-1', 'pedido_id', factura.pedido_id) === 'ER_DUP_ENTRY');
    const [s1, s2] = await filas(
      'SELECT id FROM solicitud WHERE id NOT IN (SELECT solicitud_id FROM documento WHERE solicitud_id IS NOT NULL) ORDER BY id LIMIT 2');
    ok('ni un segundo presupuesto de la misma solicitud', await meter('presupuesto', 'PRUEBA-M15-2', 'solicitud_id', s1.id) === 'entra'
      && await meter('presupuesto', 'PRUEBA-M15-3', 'solicitud_id', s1.id) === 'ER_DUP_ENTRY');
    ok('pero sí presupuestos de solicitudes distintas (los dos sin pedido)', await meter('presupuesto', 'PRUEBA-M15-4', 'solicitud_id', s2.id) === 'entra');
  } finally {
    await parar();
    await filas("DELETE FROM documento WHERE numero LIKE 'PRUEBA-M15-%'");
  }
}

async function administradorAntiguo() {
  seccion('Administrador con la contraseña de la antigua semilla (M16)');
  const hash = /HASH_SEMILLA_ANTIGUA = '([^']+)'/.exec(fs.readFileSync(path.join(a.CONTROLADOR, 'servidor.js'), 'utf8'))[1];
  await filas('INSERT INTO administrador (usuario, contrasena_hash) VALUES (?, ?)', ['antiguo', hash]);
  try {
    const s = await arrancar();
    ok('en desarrollo arranca y avisa de qué administrador es',
      s.texto.includes('Aviso: el administrador antiguo tiene la contraseña de la antigua semilla'), s.texto);
    await parar();
    const p = new a.Servidor(BD, { NODE_ENV: 'production', SESION_SECRETO: SECRETO_LARGO, PASARELA: 'simulada', PROXY: '1' });
    servidores.push(p);
    ok('en producción no arranca', !await p.esperar() && p.texto.includes('No se ha podido arrancar') && p.texto.includes('antigua semilla'), p.texto);
  } finally {
    await filas("DELETE FROM administrador WHERE usuario = 'antiguo'");
  }
  ok('cambiada, arranca sin ese aviso', !(await arrancar()).texto.includes('antigua semilla'));
}

async function buscadores() {
  seccion('Buscadores: «%» y «_» se buscan como letras (M17)');
  await arrancar();
  const adm = await admin();
  const v = nuevo();
  const pid = (await pedidoDe(v, [{ ...LINEA, nombre: 'Rosa Cobos' }], { ...FACTURA, titular: 'Rosa Cobos' })).pedido_id;
  await pagar(v, pid);
  await v.pedir('POST', '/chat/mensajes', { nombre: 'Rosa Cobos', contenido: 'Hola' });
  const cuantos = async (ruta) => {
    const [e, r] = await adm.pedir('GET', ruta);
    if (e !== 200) return `error ${e}`;
    if (Array.isArray(r.data)) return r.data.length;
    return r.data.chats ? r.data.chats.length : r.data.total;
  };
  const RUTAS = ['/admin/solicitudes?estado=pendiente', '/admin/chats', '/admin/historicos/pagos', '/admin/historicos/presupuestos'];
  const buscar = (q) => Promise.all(RUTAS.map((ruta) => cuantos(`${ruta}${ruta.includes('?') ? '&' : '?'}q=${encodeURIComponent(q)}`)));
  const todos = await Promise.all(RUTAS.map(cuantos));
  ok('sin texto, cada buscador devuelve resultados', todos.every((x) => x > 0), todos);
  const porcentaje = await buscar('%'), guion = await buscar('_'), normal = await buscar('Rosa C');
  ok('«%» no lo devuelve todo', igual(porcentaje, [0, 0, 0, 0]), porcentaje);
  ok('«_» tampoco', igual(guion, [0, 0, 0, 0]), guion);
  ok('un texto normal sigue encontrando', normal.every((x) => x > 0), normal);
}

async function registrosSinDatos() {
  seccion('Los errores de la base se registran sin datos personales (X2)');
  const s = await arrancar();
  // Un disparador que imita un error de la base cuyo mensaje lleva el dato (como un «Duplicate entry»)
  await filas(`CREATE TRIGGER prueba_x2 BEFORE INSERT ON mensaje_contacto FOR EACH ROW
    IF NEW.contacto = 'privado.x2@ejemplo.es' THEN
      SIGNAL SQLSTATE '23000' SET MESSAGE_TEXT = 'Duplicate entry ''privado.x2@ejemplo.es'' for key ''contacto''', MYSQL_ERRNO = 1062;
    END IF`);
  try {
    const e = await nuevo().estado('POST', '/contacto', { ...CONTACTO, contacto: 'privado.x2@ejemplo.es', mensaje: 'Mensaje privado' });
    await a.hasta(() => s.texto.includes('Error de la base'));
    ok('un fallo de la base da 500', e === 500, e);
    ok('el registro dice qué error ha sido', /Error de la base: ER_DUP_ENTRY \(errno 1062, sqlState 23000\)/.test(s.texto), s.texto);
    ok('pero no el correo, el mensaje ni la consulta',
      !s.texto.includes('privado.x2') && !s.texto.includes('Mensaje privado') && !/INSERT INTO/i.test(s.texto), s.texto);
  } finally {
    await filas('DROP TRIGGER IF EXISTS prueba_x2');
  }
}

async function zonaHoraria() {
  seccion('La base usa la hora de la web, no la de su propio servidor (M9)');
  await arrancar({ TZ: 'Atlantic/Azores' }); // en diciembre, dos horas menos que Madrid (la zona de MariaDB aquí)
  const v = nuevo();
  const pid = (await pedidoDe(v)).pedido_id;
  const [e, r] = await v.pedir('GET', `/pedidos/${pid}`);
  const esperada = new Date().toLocaleString('sv-SE', { timeZone: 'Atlantic/Azores' });
  const minutos = (t) => Date.parse(`${String(t).replace(' ', 'T').slice(0, 19)}Z`) / 60000;
  ok('con TZ=Atlantic/Azores, la fecha del pedido sale en hora de las Azores',
    e === 200 && Math.abs(minutos(r.data.fecha) - minutos(esperada)) <= 2, [r.data && r.data.fecha, esperada]);
}

async function piezasSueltas() {
  seccion('Correo, PDF, importes y .env.ejemplo, sin servidor (M5, M6, X1, M18)');
  const correo = require('../logica/correo');
  const remitente = (nombre) => /^From: (.*)$/m.exec(correo.construir({ de: 'web@monfergra.test', nombre, para: ['a@b.es'], asunto: 'x', texto: 'x' }))[1];
  const codificado = remitente('Señalización, S.L.');
  const m = /^=\?UTF-8\?B\?([A-Za-z0-9+/=]+)\?= <web@monfergra\.test>$/.exec(codificado);
  ok('remitente con tildes y coma: va codificado y se lee entero', Boolean(m) && Buffer.from(m[1], 'base64').toString('utf8') === 'Señalización, S.L.', codificado);
  ok('remitente con coma y sin tildes: entre comillas', remitente('Monfergra, S.L.') === '"Monfergra, S.L." <web@monfergra.test>', remitente('Monfergra, S.L.'));
  ok('las comillas del nombre no rompen la cabecera', remitente('Pepe "el" <x>') === '"Pepe el <x>" <web@monfergra.test>', remitente('Pepe "el" <x>'));

  const { Pdf, Maquetador, anchoTexto } = require('../logica/pdf');
  const palabra = 'a'.repeat(20000);
  const inicio = performance.now();
  const trozos = new Maquetador(new Pdf()).lineas(palabra, 300, 10, false);
  const ms = Math.round(performance.now() - inicio);
  ok('una palabra de 20.000 letras se parte en menos de 1 s (antes, 2.000 letras tardaban 0,7 s)',
    ms < 1000 && trozos.join('') === palabra && trozos.every((l) => anchoTexto(l, 10, false) <= 300), { ms, lineas: trozos.length });

  const { aplicarMejorOferta, importeConOferta, sumar } = require('../logica/importes');
  ok('1,15 € con un 50 % son 0,58 € (antes 0,57)', aplicarMejorOferta('1.15', [{ id: 1, tipo_descuento: 'porcentaje', valor: '50' }]).importe === '0.58');
  ok('las sumas no arrastran decimales binarios', sumar(['0.10', '0.20']) === '0.30' && sumar(['33.34', '33.33', '33.33']) === '100.00');
  ok('un descuento mayor que el importe deja 0, nunca negativo', importeConOferta('50.00', { tipo_descuento: 'importe', valor: '60' }) === 0);

  const usadas = new Set();
  const recorrer = (carpeta) => {
    for (const e of fs.readdirSync(carpeta, { withFileTypes: true })) {
      const ruta = path.join(carpeta, e.name);
      if (e.isDirectory()) { if (!['node_modules', 'pruebas', 'subidas', '.git'].includes(e.name)) recorrer(ruta); }
      else if (e.name.endsWith('.js')) for (const [, v] of fs.readFileSync(ruta, 'utf8').matchAll(/process\.env\.([A-Z0-9_]+)/g)) usadas.add(v);
    }
  };
  recorrer(a.CONTROLADOR);
  const ejemplo = fs.readFileSync(path.join(a.CONTROLADOR, '.env.ejemplo'), 'utf8');
  const faltan = [...usadas].filter((v) => !new RegExp(`^#?\\s*${v}=`, 'm').test(ejemplo));
  ok(`.env.ejemplo explica todas las variables que lee el código (${usadas.size})`, usadas.size > 10 && faltan.length === 0, faltan);
  const paquete = JSON.parse(fs.readFileSync(path.join(a.CONTROLADOR, 'package.json'), 'utf8'));
  ok('package.json dice qué Node necesita', paquete.engines && paquete.engines.node === '>=22.2', paquete.engines);
}

async function devoluciones() {
  seccion('Devolución externa de una solicitud rechazada y cobrada');
  await arrancar();
  const adm = await admin(), otro = await admin(), c = nuevo();
  await c.pedir('POST', '/auth/registro', { nombre: 'Inés', correo: 'ines.devolucion@ejemplo.es', privacidad: true, contrasena: CLAVE });
  const { pedido_id: pid } = await pedidoDe(c, [LINEA, SOCORRO, { ...LINEA, localidad: 'Almería' }]);
  const [sin, primera, doble] = await filas('SELECT id, importe FROM solicitud WHERE pedido_id=? ORDER BY id', [pid]);
  const ruta = (s) => `/admin/solicitudes/${s.id}/devolver`;
  const rechazar = (s) => adm.estado('PATCH', `/admin/solicitudes/${s.id}/rechazar`);
  const conflicto = async (s, mensaje = 'Solo se puede devolver una solicitud rechazada y cobrada') => {
    const [codigo, r] = await adm.pedir('PATCH', ruta(s));
    return codigo === 409 && r.error === mensaje;
  };
  ok('sin sesión da 401 y como cliente da 403', await nuevo().estado('PATCH', ruta(primera)) === 401
    && await c.estado('PATCH', ruta(primera)) === 403);
  ok('una solicitud inexistente da 404', await adm.estado('PATCH', ruta({ id: 2147483647 })) === 404);
  ok('rechazo previo al pago', await rechazar(sin) === 200);
  ok('pago de las otras dos líneas', (await pagar(c, pid))[0] === 201);
  ok('una pendiente cobrada da 409', await conflicto(primera));
  ok('una rechazada sin cobrar da 409', await conflicto(sin));
  for (const id of [primera.id, sin.id]) {
    let error;
    await consultas.beginTransaction();
    try { await filas('UPDATE solicitud SET devuelta_en=NOW(), devuelta_por=1 WHERE id=?', [id]); }
    catch (e) { error = e; }
    finally { await consultas.rollback(); }
    ok('el CHECK impide una devolución inválida', error?.errno === 4025 && error.message.includes('ck_solicitud_devolucion'), error?.message);
  }
  ok('rechazo tras pagar', await rechazar(primera) === 200 && await rechazar(doble) === 200);
  const pdf = async () => (await c.pedir('GET', `/pedidos/${pid}/factura`))[1];
  const original = await pdf();
  const factura = async () => (await filas('SELECT id, numero, importe FROM documento WHERE pedido_id=?', [pid]))[0];
  const antes = await factura();
  const correos = () => n('SELECT COUNT(*) FROM correo_enviado WHERE pedido_id=?', [pid]);
  ok('constan el justificante y los tres avisos de rechazo', await a.hasta(async () => await correos() === 4));
  const [codigo, r] = await adm.pedir('PATCH', ruta(primera));
  ok('primera devolución 200 con fecha, responsable y cobro original', codigo === 200 && r.data.id === primera.id
    && r.data.devuelta_en && r.data.devuelta_por === 1 && r.data.cobrada === true && r.data.importe === primera.importe, r);
  ok('segunda devolución 409', await conflicto(primera, 'La solicitud ya consta como devuelta'));
  const dos = await Promise.all([adm, otro].map((a) => a.pedir('PATCH', ruta(doble))));
  ok('dos sesiones concurrentes dan un 200 y un 409', igual(dos.map(([e]) => e).sort(), [200,409])
    && dos.find(([e]) => e === 409)[1].error === 'La solicitud ya consta como devuelta', dos);
  for (const s of [primera,doble]) {
    const registros = await filas("SELECT administrador_id, detalle FROM actividad WHERE accion='solicitud.devolver' AND entidad='solicitud' AND entidad_id=?", [s.id]);
    ok('una sola actividad con administrador e importe', igual(registros, [{ administrador_id: 1, detalle: s.importe }]), registros);
  }
  const panel = (await adm.pedir('GET','/admin/solicitudes?estado=rechazada'))[1].data.find((s) => s.id === primera.id);
  const mia = (await c.pedir('GET','/mi/solicitudes'))[1].data.items.find((s) => s.id === primera.id);
  ok('fecha en ambos listados y responsable solo en el panel', panel.devuelta_por === 1 && panel.devuelta_en
    && panel.devuelta_en === mia.devuelta_en && !('devuelta_por' in mia));
  ok('la devolución conserva el PDF y el importe y no genera avisos',
    Buffer.isBuffer(original) && original.equals(await pdf()) && igual(antes, await factura()) && await correos() === 4);
}

async function numeroAnulado() {
  seccion('Fallo al guardar el PDF y anulación del número');
  const raiz = fs.mkdtempSync(path.join(a.carpetaDeSubidas(), 'fallo-pdf-'));
  const obstaculo = path.join(raiz, 'documentos');
  // Un archivo en lugar del directorio fuerza el error incluso con permisos de administrador.
  fs.writeFileSync(obstaculo, 'prueba');
  await arrancar({ CARPETA_SUBIDAS: raiz });
  const c = nuevo(), { pedido_id: id } = await pedidoDe(c);
  const ultimo = () => n("SELECT ultimo FROM contador_documento WHERE tipo='factura' AND anio=YEAR(NOW())");
  const perdido = await ultimo() + 1;
  const anio = await n('SELECT YEAR(NOW())');
  const numero = (i) => `FAC-${anio}-${String(i).padStart(6,'0')}`;
  try {
    ok('el pago se acepta sin dejar documento huérfano', (await pagar(c,id))[0] === 201
      && await n('SELECT COUNT(*) FROM documento WHERE pedido_id=?',[id]) === 0 && await ultimo() === perdido);
    ok('queda constancia del número y del motivo en la misma entidad emitida', await n(
      `SELECT COUNT(*) FROM actividad a JOIN actividad e ON e.entidad_id=a.entidad_id AND e.entidad=a.entidad
       WHERE a.accion='documento.anular' AND e.accion='documento.emitir' AND a.entidad='documento' AND a.detalle=?`,
      [`numero=${numero(perdido)} motivo=fallo_pdf`]) === 1);
  } finally { fs.unlinkSync(obstaculo); }
  const [estado, pdf] = await c.pedir('GET', `/pedidos/${id}/factura`);
  ok('al reemitir usa el número siguiente y el total con IVA incluido', estado === 200
    && textoDelPdf(pdf).includes(numero(perdido + 1)) && textoDelPdf(pdf).includes('Total (IVA incluido):')
    && await ultimo() === perdido + 1);
}

async function conservacion() {
  seccion('Conservación al arrancar, ficheros y segunda pasada');
  await arrancar();
  const adm = await admin();
  const [v, lid] = await conLinea();
  await conFotos(v, lid);
  const pid = (await v.pedir('POST','/pedidos',FACTURA))[1].data.pedido_id;
  const sid = await n('SELECT id FROM solicitud WHERE pedido_id=?',[pid]);
  const ruta = `/admin/solicitudes/${sid}`;
  ok('preparar un pedido con dos PDF, pago y foto', (await pagar(v,pid))[0] === 201
    && await adm.estado('PATCH', ruta + '/confirmar', { fecha_hora: enDias(3) + 'T09:00' }) === 200
    && await adm.estado('PATCH', ruta + '/completar') === 200);
  const docs = await filas('SELECT id, ruta_pdf FROM documento WHERE pedido_id=? OR solicitud_id=?',[pid,sid]);
  const rutas = docs.map((d) => path.join(a.carpetaDeSubidas(),d.ruta_pdf));
  const carpeta = path.join(a.carpetaDeSubidas(),'solicitudes',String(sid));
  ok('los archivos existen antes del borrado', rutas.length === 2 && rutas.every((p) => fs.existsSync(p)) && fs.readdirSync(carpeta).length > 0);
  await parar();
  await filas('UPDATE pedido SET fecha=NOW()-INTERVAL 7 YEAR, fecha_pago=NOW()-INTERVAL 7 YEAR WHERE id=?',[pid]);
  await filas('UPDATE solicitud SET fecha_confirmacion=NOW()-INTERVAL 7 YEAR, fecha_completada=NOW()-INTERVAL 7 YEAR WHERE id=?',[sid]);
  const crear = async (estado, cambio = '', cancelado = false) => {
    const p = await filas(`INSERT INTO pedido (fecha,estado,factura_nombre,factura_correo,factura_direccion)
      VALUES (NOW()-INTERVAL 7 YEAR,?,'Ana','a@b.es','C/ Sol')`, [cancelado ? 'cancelado' : 'pagado']);
    const s = await filas(`INSERT INTO solicitud (pedido_id,servicio_id,importe_base,importe,estado,cobrada,contacto_nombre,contacto_correo,contacto_telefono)
      VALUES (?,2,50,50,?,?,'Ana','a@b.es','600123456')`,[p.insertId,estado,cancelado ? 0 : 1]);
    if (cambio) await filas('UPDATE solicitud SET ' + cambio + ' WHERE id=?',[s.insertId]);
    return p.insertId;
  };
  const cancelado = await crear('rechazada','',true);
  const impago = async (anios) => {
    const id = await crear('pendiente','fecha_solicitud=NOW()-INTERVAL 7 YEAR',true);
    await filas("UPDATE pedido SET motivo_cancelacion='sin_pagar', fecha_cancelacion=NOW()-INTERVAL ? YEAR WHERE id=?", [anios,id]);
    return id;
  };
  const impagoAntiguo = await impago(7), impagoReciente = await impago(2);
  const conservar = [await crear('confirmada','fecha_confirmacion=NOW()-INTERVAL 7 YEAR'), await crear('pendiente'),
    await crear('completada','fecha_completada=NOW()-INTERVAL 1 YEAR'),
    await crear('rechazada','devuelta_en=NOW()-INTERVAL 1 YEAR, devuelta_por=1'),
    await crear('rechazada','fecha_rechazo=NOW()-INTERVAL 1 YEAR'), await crear('completada','fecha_confirmacion=NOW()-INTERVAL 1 YEAR')];
  const pagado = await crear('completada'), reciente = await crear('rechazada','',true);
  await filas('UPDATE pedido SET fecha_pago=NOW()-INTERVAL 1 YEAR WHERE id=?',[pagado]);
  await filas('UPDATE pedido SET fecha_cancelacion=NOW()-INTERVAL 1 YEAR WHERE id=?',[reciente]);
  conservar.push(pagado,reciente);
  const contacto = async () => (await filas(`INSERT INTO mensaje_contacto (nombre,contacto,mensaje,fecha)
    VALUES ('Ana','a@b.es','Prueba',NOW()-INTERVAL 13 MONTH)`)).insertId;
  const antiguo = await contacto(), atendido = await contacto();
  await filas("UPDATE mensaje_contacto SET estado='respondido', fecha_respuesta=NOW(), atendido_por=1 WHERE id=?", [atendido]);
  const chat = async () => (await filas('INSERT INTO conversacion (fecha_inicio) VALUES (NOW()-INTERVAL 13 MONTH)')).insertId;
  const vacio = await chat(), viejo = await chat(), activo = await chat();
  await filas(`INSERT INTO mensaje_chat (conversacion_id,emisor,contenido,fecha)
    VALUES (?,'visitante','1',NOW()-INTERVAL 13 MONTH),(?,'visitante','2',NOW()-INTERVAL 13 MONTH),(?,'visitante','3',NOW())`,
    [viejo,activo,activo]);
  const accion = await filas("INSERT INTO actividad (fecha,accion,entidad) VALUES (NOW()-INTERVAL 2 YEAR,'prueba','sistema'),(NOW(),'reciente','sistema')");
  const anular = async (anios) => (await filas(
    "INSERT INTO actividad (fecha,accion,entidad) VALUES (NOW()-INTERVAL ? YEAR,'documento.anular','documento')", [anios])).insertId;
  const anulacionReciente = await anular(2), anulacionAntigua = await anular(7);
  const correo = await filas(`INSERT INTO correo_enviado (fecha,tipo,destinatario,asunto,modo,enviado)
    VALUES (NOW()-INTERVAL 13 MONTH,'otro','a@b.es','Prueba','archivo',1)`);
  const ligado = await filas(`INSERT INTO correo_enviado (tipo,destinatario,asunto,modo,enviado,pedido_id,solicitud_id,documento_id)
    VALUES ('otro','a@b.es','Prueba','archivo',1,?,?,?)`,[pid,sid,docs[0].id]);
  const recuentos = async () => Promise.all(['cliente','administrador','obra_realizada','encuesta'].map((t) => n('SELECT COUNT(*) FROM ' + t)));
  const antes = await recuentos();
  const resumen = () => filas("SELECT entidad, entidad_id, detalle FROM actividad WHERE accion='retencion.borrar'");
  const espera = [{ entidad: 'sistema', entidad_id: null, detalle: 'pedidos=3 contactos=1 chats=2 actividad=2 correos=1' }];
  await arrancar();
  ok('se retiran el pagado cerrado y el cancelado antiguos y sus dependencias',
    await n('SELECT COUNT(*) FROM pedido WHERE id IN (?)',[[pid,cancelado]]) === 0
    && await n('SELECT COUNT(*) FROM documento WHERE pedido_id=? OR solicitud_id=?',[pid,sid]) === 0
    && await n('SELECT COUNT(*) FROM pago WHERE pedido_id=?',[pid]) === 0
    && await n('SELECT COUNT(*) FROM solicitud WHERE id=?',[sid]) === 0
    && await n('SELECT COUNT(*) FROM foto_solicitud WHERE solicitud_id=?',[sid]) === 0);
  ok('se borran los dos PDF y la carpeta de fotos', rutas.every((p) => !fs.existsSync(p)) && !fs.existsSync(carpeta));
  ok('se borra el pedido cancelado por impago hace siete años aunque tenga una solicitud pendiente',
    await n('SELECT COUNT(*) FROM pedido WHERE id=?',[impagoAntiguo]) === 0);
  ok('se conserva el pedido cancelado por impago hace dos años',
    await n('SELECT COUNT(*) FROM pedido WHERE id=?',[impagoReciente]) === 1);
  ok('se conservan las solicitudes abiertas de pedidos pagados y todas las fechas recientes',
    await n('SELECT COUNT(*) FROM pedido WHERE id IN (?)',[conservar]) === conservar.length);
  ok('se respeta la última respuesta del contacto', await n('SELECT COUNT(*) FROM mensaje_contacto WHERE id=?',[antiguo]) === 0
    && await n('SELECT COUNT(*) FROM mensaje_contacto WHERE id=?',[atendido]) === 1);
  ok('chat vacío y antiguo borrados, chat activo intacto', await n('SELECT COUNT(*) FROM conversacion WHERE id IN (?)',[[vacio,viejo]]) === 0
    && await n('SELECT COUNT(*) FROM mensaje_chat WHERE conversacion_id=?',[viejo]) === 0
    && await n('SELECT COUNT(*) FROM mensaje_chat WHERE conversacion_id=?',[activo]) === 2);
  ok('se conserva la anulación de hace dos años y se borra la de hace siete',
    await n('SELECT COUNT(*) FROM actividad WHERE id=?',[anulacionReciente]) === 1
    && await n('SELECT COUNT(*) FROM actividad WHERE id=?',[anulacionAntigua]) === 0);
  ok('se borra la actividad ordinaria de hace dos años y el correo reciente pierde sus referencias',
    await n('SELECT COUNT(*) FROM actividad WHERE id=?',[accion.insertId]) === 0
    && await n("SELECT COUNT(*) FROM actividad WHERE accion='reciente'") === 1
    && await n('SELECT COUNT(*) FROM correo_enviado WHERE id=?',[correo.insertId]) === 0
    && await n('SELECT COUNT(*) FROM correo_enviado WHERE id=? AND pedido_id IS NULL AND solicitud_id IS NULL AND documento_id IS NULL',[ligado.insertId]) === 1);
  ok('cuentas, obras y encuestas intactas', igual(antes,await recuentos()));
  ok('una sola actividad con los recuentos exactos', igual(await resumen(),espera),await resumen());
  const cuenta = async () => Promise.all(['pedido','documento','pago','solicitud','actividad','correo_enviado','mensaje_contacto','conversacion','mensaje_chat'].map((t) => n('SELECT COUNT(*) FROM '+t)));
  const tras = await cuenta();
  await arrancar();
  ok('la segunda pasada no borra ni anota nada', igual(tras,await cuenta()) && igual(await resumen(),espera));
}

async function quitarDevoluciones(sql) {
  await sql('ALTER TABLE solicitud DROP FOREIGN KEY fk_solicitud_devuelta_por');
  await sql('ALTER TABLE solicitud DROP CONSTRAINT ck_solicitud_devolucion');
  await sql('ALTER TABLE solicitud DROP KEY idx_solicitud_devuelta_por, DROP COLUMN devuelta_por, DROP COLUMN devuelta_en');
}

async function actualizarDevoluciones() {
  seccion('Actualización de una v2 anterior al 16/12');
  await parar();
  const archivo = path.join(a.RAIZ,'modelo','actualizar_16-12.sql');
  const script = a.guion(archivo, BD);
  const con = await a.conectar({ database: BD, multipleStatements: true, dateStrings: true });
  const sql = async (q) => (await con.query(q))[0];
  const estructura = async () => (await sql('SHOW CREATE TABLE solicitud'))[0]['Create Table'];
  const datos = () => sql('SELECT * FROM solicitud ORDER BY id');
  try {
    await quitarDevoluciones(sql);
    const previas = await datos();
    const s = await arrancar();
    ok('v2 anterior pide la actualización del 16/12 sin repetir la migración', s.texto.includes('Importa modelo/actualizar_16-12.sql.')
      && !s.texto.includes('actualizar_18-12.sql') && !s.texto.includes('migrar_a_v2.sql'), s.texto);
    await parar();
    await sql(script);
    const ddl = await estructura(), despues = await datos();
    ok('la actualización añade ambas columnas a NULL sin perder datos',
      igual(despues, previas.map((r) => ({ ...r, devuelta_en: null, devuelta_por: null }))));
    ok('crea el índice, la clave externa y el CHECK', ['idx_solicitud_devuelta_por','fk_solicitud_devuelta_por','ck_solicitud_devolucion']
      .every((k) => ddl.includes(k)) && await n(`SELECT COUNT(*) FROM information_schema.REFERENTIAL_CONSTRAINTS
        WHERE CONSTRAINT_SCHEMA=DATABASE() AND CONSTRAINT_NAME='fk_solicitud_devuelta_por'
        AND REFERENCED_TABLE_NAME='administrador' AND DELETE_RULE='RESTRICT'`) === 1);
    let error;
    try { await sql(script); } catch (e) { error = e; }
    ok('segunda importación bloqueada sin alterar esquema ni datos', error?.errno === 4025
      && error.message.includes('ck_ya_existe_devuelta_en') && await estructura() === ddl && igual(await datos(),despues), error?.message);
    const actualizado = await arrancar();
    ok('el servidor ya no pide actualizar la v2', !actualizado.texto.includes('actualizar_16-12.sql') && !actualizado.texto.includes('migrar_a_v2.sql'));
  } finally { await con.end(); }
}

async function actualizarContacto() {
  seccion('Actualización de la persona de contacto en una v2 anterior al 18/12');
  await parar();
  const script = nombre => a.guion(path.join(a.RAIZ, 'modelo', nombre), BD);
  const contacto = script('actualizar_18-12.sql');
  const con = await a.conectar({ database: BD, multipleStatements: true, dateStrings: true });
  const sql = async q => (await con.query(q))[0];
  const datos = () => sql('SELECT * FROM cliente ORDER BY id');
  const estructura = async () => (await sql('SHOW CREATE TABLE cliente'))[0]['Create Table'];
  try {
    await sql('ALTER TABLE cliente DROP COLUMN persona_contacto');
    const previas = await datos();
    ok('hay cuentas con datos para comprobar la actualización', previas.some(c => c.nombre && c.correo));
    const s = await arrancar();
    ok('si solo falta el contacto pide el 18/12', s.texto.includes('Importa modelo/actualizar_18-12.sql.')
      && !s.texto.includes('actualizar_16-12.sql') && !s.texto.includes('migrar_a_v2.sql'), s.texto);
    await parar();
    const p = new a.Servidor(BD, { NODE_ENV: 'production', SESION_SECRETO: SECRETO_LARGO, PROXY: '1' });
    servidores.push(p);
    ok('en producción no arranca sin persona de contacto', !await p.esperar() && p.p.exitCode === 1
      && p.texto.includes('cliente.persona_contacto') && p.texto.includes('Importa modelo/actualizar_18-12.sql.'), p.texto);
    await parar();

    await quitarDevoluciones(sql);
    const ambas = await arrancar();
    ok('sin las dos actualizaciones pide ambas en orden', ambas.texto.includes('Importa modelo/actualizar_16-12.sql y después modelo/actualizar_18-12.sql.')
      && !ambas.texto.includes('migrar_a_v2.sql'), ambas.texto);
    await parar();
    await sql(script('actualizar_16-12.sql'));
    await sql(contacto);
    const columnas = await sql('SHOW COLUMNS FROM cliente');
    const campo = columnas[columnas.findIndex(c => c.Field === 'nombre') + 1];
    ok('persona_contacto tras nombre, varchar(100) opcional y NULL por defecto', campo?.Field === 'persona_contacto'
      && campo.Type === 'varchar(100)' && campo.Null === 'YES' && campo.Default === null, campo);
    const ddl = await estructura(), despues = await datos();
    ok('todas las cuentas conservan sus datos y tienen el contacto a NULL',
      igual(despues, previas.map(c => ({ ...c, persona_contacto: null }))));
    let error;
    try { await sql(contacto); } catch (e) { error = e; }
    ok('segunda importación bloqueada antes del ALTER sin modificar cuentas ni estructura', error?.errno === 4025
      && error.message.includes('ck_ya_existe_persona_contacto') && await estructura() === ddl
      && igual(await datos(), despues), error?.message);
    const actualizado = await arrancar();
    ok('la v2 actualizada arranca sin avisos de esquema', !/actualizar_|migrar_a_v2|la base de datos no está al día/.test(actualizado.texto), actualizado.texto);
  } finally { await con.end(); }
}

module.exports = async function bateriaDeArreglos() {
  const subidasDelRepositorio = path.join(a.CONTROLADOR, 'subidas');
  const antes = a.contenido(subidasDelRepositorio);
  await a.crearBase(BD);
  try {
    consultas = await a.conectar({ database: BD });
    const todas = [cuentasDePrueba, datosV2, restriccionesV2, accesoDeClientes, cambioDeContrasena, caducidadDeSesiones, sesionesPagosYConfirmaciones,
      importeConfirmado, justificanteConservaLoCobrado,
      pedidosYPagos, subidaDeFotos, privacidadYCondiciones, valoraciones, fechasDeCitas, serviciosAdmin, ofertasEImportes, chatAlEntrar,
      variasPeticionesALaVez, pedidosSinPagar, fotosSinMetadatos, peticionesDeOtrasWebs, facturaConDosProcesos,
      administradorAntiguo, buscadores, registrosSinDatos, zonaHoraria, piezasSueltas,
      devoluciones, numeroAnulado, conservacion, actualizarDevoluciones, actualizarContacto];
    const pedidas = (process.env.PRUEBAS_PARTES || '').split(',').filter(Boolean);
    const desconocidas = pedidas.filter((n) => !todas.some((p) => p.name === n));
    if (desconocidas.length) ok(`PRUEBAS_PARTES solo nombra partes que existen`, false, desconocidas);
    for (const parte of todas.filter((p) => !pedidas.length || p === cuentasDePrueba || pedidas.includes(p.name))) {
      try { await parte(); } catch (e) { ok(`no se ha podido completar «${parte.name}»`, false, e.stack); }
    }
  } finally {
    await parar();
    ok('las pruebas no han tocado controlador/subidas', igual(a.contenido(subidasDelRepositorio), antes));
    if (consultas) await consultas.end();
    await a.borrarBase(BD);
  }
};
