// Batería de lo añadido el 09/12: contacto por solicitud, varios pedidos por sesión, facturas y citas en PDF,
// correo, cuentas de cliente, rechazar/completar, suma del histórico de pagos y comprobaciones de arranque.
// Usa una base temporal, una carpeta de subidas temporal y un servidor SMTP falso en este mismo proceso.
const { spawn } = require('child_process');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const a = require('./arnes');
const { ok, seccion, igual, contar } = a;

const BD = a.nombreDeBase('cuentas');
const SECRETO_LARGO = 'x'.repeat(40);
let servidores = [];
let consultas;

function enDias(dias) {
  const f = new Date();
  f.setDate(f.getDate() + dias);
  const dos = (x) => String(x).padStart(2, '0');
  return `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;
}
const aES = (iso) => iso.split('-').reverse().join('/');
// Fecha de hoy como la escribe el PDF. Se calcula antes y después de cada paso: si la medianoche cae en medio,
// valen las dos.
const hoy = () => { const f = new Date(); const d = (x) => String(x).padStart(2, '0'); return `${d(f.getDate())}/${d(f.getMonth() + 1)}/${f.getFullYear()}`; };

const LINEA = { nombre: 'Ana', telefono: '600123456', correo: 'a@b.es', privacidad: true,
  servicio_id: 2, localidad: 'Roquetas', descripcion: 'x' };
const SOCORRO = { nombre: 'Ana', telefono: '+34 600 123 456', correo: 'a@b.es', privacidad: true, servicio_id: 3,
  direccion_piscina: 'C/ Mar', fecha_inicio: enDias(200), fecha_fin: enDias(201), horario: '10-20' };
const FACTURA = { condiciones: true, titular: 'Ana', domicilio: 'C/ Sol', emailfactura: 'a@b.es' };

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
const aLaVez = async (veces, funcion) => contar(await Promise.all(Array.from({ length: veces }, () => funcion())));
async function filas(sql, valores) { return (await consultas.query(sql, valores))[0]; }
async function n(sql, valores) {
  const [fila] = await filas(sql, valores);
  return Number(fila ? Object.values(fila)[0] : 0);
}
// Crea un pedido con las líneas dadas y devuelve { pedido_id, total, ... }
async function pedidoDe(cliente, lineas = [LINEA], factura = FACTURA) {
  for (const l of lineas) {
    const [e, r] = await cliente.pedir('POST', '/carrito', l);
    if (e !== 201) throw new Error(`no se añade la línea: ${e} ${JSON.stringify(r)}`);
  }
  const [e, r] = await cliente.pedir('POST', '/pedidos', { condiciones: true, ...factura });
  if (e !== 201) throw new Error(`no se crea el pedido: ${e} ${JSON.stringify(r)}`);
  return r.data;
}
async function pagar(cliente, pedidoId, resultado) {
  const [, pedido] = await cliente.pedir('GET', `/pedidos/${pedidoId}`);
  return cliente.pedir('POST', '/pagos', { pedido_id: pedidoId, importe: pedido.data.total, resultado });
}
const pendientes = async (adm) => (await adm.pedir('GET', '/admin/solicitudes?estado=pendiente'))[1].data;

// Texto de un PDF generado por logica/pdf.js (cadenas hexadecimales en WinAnsi)
function textoDelPdf(buf) {
  const t = buf.toString('latin1');
  const decodificador = new TextDecoder('windows-1252');
  return [...t.matchAll(/<([0-9a-f]*)> Tj/g)].map((m) => decodificador.decode(Buffer.from(m[1], 'hex'))).join('\n');
}
// La tabla xref apunta a los objetos y startxref a la tabla: así lo abre cualquier lector
function estructuraValida(buf) {
  const t = buf.toString('latin1');
  const inicio = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(t)?.[1]);
  if (!t.startsWith('%PDF-1.4') || !Number.isInteger(inicio) || t.slice(inicio, inicio + 4) !== 'xref') return false;
  const m = /^xref\n0 (\d+)\n([\s\S]*?)trailer/.exec(t.slice(inicio));
  const lineas = m[2].trim().split('\n');
  return lineas.length === Number(m[1])
    && lineas.slice(1).every((l, i) => t.slice(Number(l.slice(0, 10))).startsWith(`${i + 1} 0 obj`));
}
const paginasDelPdf = (buf) => Number(/\/Count (\d+)/.exec(buf.toString('latin1'))[1]);

// ---------- correos guardados como .eml (CORREO_MODO=archivo) ----------
const carpetaDeCorreos = () => path.join(a.carpetaDeSubidas(), 'correos');
function leerEml(texto) {
  const [cab, ...resto] = texto.split('\r\n\r\n');
  const leerCabeceras = (bloque) => {
    const salida = {};
    for (const linea of bloque.replace(/\r\n[ \t]+/g, ' ').split('\r\n')) {
      const i = linea.indexOf(':');
      if (i > 0) salida[linea.slice(0, i).toLowerCase()] = linea.slice(i + 1).trim();
    }
    return salida;
  };
  const cabeceras = leerCabeceras(cab);
  const decodificar = (cuerpo, c) => (c['content-transfer-encoding'] === 'base64' ? Buffer.from(cuerpo.replace(/\s/g, ''), 'base64') : Buffer.from(cuerpo));
  const asunto = (cabeceras.subject || '').replace(/=\?UTF-8\?B\?([^?]*)\?=\s*/g, (_, b) => Buffer.from(b, 'base64').toString('utf8'));
  let cuerpoTexto = '';
  const adjuntos = [];
  const tipo = cabeceras['content-type'] || '';
  if (tipo.startsWith('multipart/')) {
    const frontera = /boundary="([^"]+)"/.exec(tipo)[1];
    for (const parte of resto.join('\r\n\r\n').split(`--${frontera}`).slice(1, -1)) {
      const limpia = parte.replace(/^\r\n/, '');
      const corte = limpia.indexOf('\r\n\r\n');
      const c = leerCabeceras(limpia.slice(0, corte));
      const contenido = decodificar(limpia.slice(corte + 4), c);
      if ((c['content-disposition'] || '').startsWith('attachment')) {
        adjuntos.push({ nombre: /filename="([^"]+)"/.exec(c['content-disposition'])[1], tipo: c['content-type'].split(';')[0], contenido });
      } else cuerpoTexto = contenido.toString('utf8');
    }
  } else cuerpoTexto = decodificar(resto.join('\r\n\r\n'), cabeceras).toString('utf8');
  return { cabeceras, para: cabeceras.to, de: cabeceras.from, asunto, texto: cuerpoTexto, adjuntos };
}
const correos = () => (fs.existsSync(carpetaDeCorreos()) ? fs.readdirSync(carpetaDeCorreos()).sort() : [])
  .map((f) => leerEml(fs.readFileSync(path.join(carpetaDeCorreos(), f), 'utf8')));

// ---------- servidor SMTP falso (solo para las pruebas) ----------
function servidorSmtp({ ofrece = [], rechazarRcpt = false, mudo = false } = {}) {
  const recibido = { comandos: [], mensajes: [] };
  const conexiones = new Set();
  const servidor = net.createServer((socket) => {
    let buffer = '', enDatos = false, datos = [];
    conexiones.add(socket);
    socket.on('close', () => conexiones.delete(socket));
    if (!mudo) socket.write('220 prueba ESMTP\r\n');
    socket.on('error', () => {});
    socket.on('data', (d) => {
      buffer += d.toString('latin1');
      let i;
      while ((i = buffer.indexOf('\r\n')) >= 0) {
        const linea = buffer.slice(0, i);
        buffer = buffer.slice(i + 2);
        if (enDatos) {
          if (linea === '.') { enDatos = false; recibido.mensajes.push(datos.join('\r\n')); datos = []; socket.write('250 2.0.0 aceptado\r\n'); }
          else datos.push(linea.startsWith('..') ? linea.slice(1) : linea);
          continue;
        }
        recibido.comandos.push(linea);
        const orden = linea.split(' ')[0].toUpperCase();
        if (orden === 'EHLO') socket.write(`${['250-prueba', ...ofrece.map((x) => `250-${x}`), '250 8BITMIME'].join('\r\n')}\r\n`);
        else if (orden === 'MAIL') socket.write('250 ok\r\n');
        else if (orden === 'RCPT') socket.write(rechazarRcpt ? '550 5.1.1 no existe\r\n' : '250 ok\r\n');
        else if (orden === 'DATA') { enDatos = true; socket.write('354 adelante\r\n'); }
        else if (orden === 'AUTH') socket.write('235 ok\r\n');
        else if (orden === 'QUIT') { socket.write('221 adios\r\n'); socket.end(); }
        else socket.write('502 no\r\n');
      }
    });
  });
  return new Promise((bien) => servidor.listen(0, '127.0.0.1', () => bien({
    puerto: servidor.address().port, recibido,
    cerrar: () => new Promise((r) => { servidor.close(r); for (const s of conexiones) s.destroy(); })
  })));
}

// ---------- pruebas ----------
async function contactoYVariosPedidos() {
  seccion('Contacto de cada solicitud y varios pedidos por sesión');
  await arrancar();
  const adm = await admin();
  const v = nuevo();
  const lucia = { ...LINEA, nombre: 'Lucía Pérez', correo: 'lucia@ejemplo.es', telefono: '611222333' };
  const marta = { ...SOCORRO, nombre: 'Marta Gil', correo: 'marta@ejemplo.es', telefono: '622333444' };
  const p1 = (await pedidoDe(v, [lucia, marta], { titular: 'Comunidad Mar', domicilio: 'C/ Mar 1', emailfactura: 'admin@comunidad.es' })).pedido_id;

  const guardadas = await filas('SELECT contacto_nombre, contacto_correo, contacto_telefono FROM solicitud WHERE pedido_id = ? ORDER BY id', [p1]);
  ok('cada solicitud guarda su propio contacto', igual(guardadas.map((x) => x.contacto_nombre), ['Lucía Pérez', 'Marta Gil'])
    && igual(guardadas.map((x) => x.contacto_correo), ['lucia@ejemplo.es', 'marta@ejemplo.es']), guardadas);
  const del = (await pendientes(adm)).filter((f) => f.pedido_id === p1);
  const presupuesto = del.find((f) => f.tipo_solicitud === 'presupuesto');
  const socorrismo = del.find((f) => f.tipo_solicitud === 'socorrismo');
  ok('el panel enseña el contacto de cada solicitud y no el de facturación',
    presupuesto.visitante_nombre === 'Lucía Pérez' && presupuesto.visitante_correo === 'lucia@ejemplo.es'
    && socorrismo.visitante_nombre === 'Marta Gil' && socorrismo.visitante_telefono === '622333444', del);
  const buscar = async (q) => (await adm.pedir('GET', `/admin/solicitudes?estado=pendiente&q=${encodeURIComponent(q)}`))[1].data
    .filter((f) => f.pedido_id === p1).map((f) => f.tipo_solicitud);
  ok('el buscador encuentra por el contacto de la solicitud', igual(await buscar('marta@ejemplo'), ['socorrismo']));
  ok('y también por el titular de la factura', igual((await buscar('Comunidad Mar')).sort(), ['presupuesto', 'socorrismo']));
  ok('las solicitudes antiguas, sin contacto propio, siguen mostrando el del visitante',
    (await pendientes(adm)).every((f) => f.visitante_nombre && f.visitante_correo));

  const p2 = (await pedidoDe(v)).pedido_id;
  ok('un segundo pedido no deja sin efecto el primero', p2 !== p1);
  const [e, r] = await v.pedir('GET', '/pedidos');
  ok('GET /pedidos lista los dos, el más reciente primero', e === 200 && igual(r.data.map((p) => p.id), [p2, p1]), r);
  ok('cada pedido trae su total y sus solicitudes, sin identificadores internos',
    r.data[1].solicitudes.length === 2 && Number(r.data[1].total) === 100 && !('visitante_id' in r.data[0]), r.data);
  ok('el primero se sigue viendo', await v.estado('GET', `/pedidos/${p1}`) === 200);
  const [ep, rp] = await pagar(v, p1);
  ok('y se puede pagar aunque haya otro más reciente', ep === 201 && rp.data.estado === 'aceptado', rp);
  const otro = nuevo();
  ok('otro visitante no ve ninguno', igual((await otro.pedir('GET', '/pedidos'))[1].data, []));
  ok('ni los consulta ni los paga', await otro.estado('GET', `/pedidos/${p2}`) === 404
    && await otro.estado('POST', '/pagos', { pedido_id: p2 }) === 404);
}

async function documentosYCorreo() {
  seccion('Facturas y confirmaciones en PDF, y su envío por correo');
  await arrancar({ CORREO_MODO: 'archivo', CORREO_DE: 'web@monfergra.test', CORREO_AVISOS: 'equipo@monfergra.test',
    EMPRESA_NOMBRE: 'MONFERGRA S.L.', EMPRESA_NIF: 'B04123456', EMPRESA_TELEFONO: '950 123 456' });
  const adm = await admin();
  const v = nuevo();
  const lucia = { ...LINEA, nombre: 'Lucía Pérez', correo: 'lucia@ejemplo.es', localidad: 'Roquetas de Mar', descripcion: 'Filtración en el vaso' };
  const marta = { ...SOCORRO, nombre: 'Marta Gil', correo: 'marta@ejemplo.es', direccion_piscina: 'C/ Mar 3, Aguadulce' };
  const facturacion = { titular: 'Comunidad Mar', domicilio: 'C/ Mar 1, Roquetas de Mar', emailfactura: 'admin@comunidad.es', nif: 'H04123456' };
  const pid = (await pedidoDe(v, [lucia, marta], facturacion)).pedido_id;
  const facturas = () => n('SELECT COUNT(*) FROM documento WHERE pedido_id = ?', [pid]);

  ok('sin pago no hay factura', await v.estado('GET', `/pedidos/${pid}/factura`) === 409 && await facturas() === 0);
  let [e, r] = await pagar(v, pid, 'rechazado');
  ok('un pago rechazado no emite factura, ni da su URL, ni envía correo', e === 201 && r.data.estado === 'rechazado' && !('factura_url' in r.data)
    && await facturas() === 0 && correos().length === 0, r);
  const antesDelPago = hoy();
  [e, r] = await pagar(v, pid);
  const fechas = [antesDelPago, hoy()];
  ok('el pago aceptado devuelve la URL de la factura', e === 201 && r.data.factura_url === `/api/pedidos/${pid}/factura`, r);
  const [ef, pdf] = await v.pedir('GET', r.data.factura_url, undefined, { rutaCompleta: true });
  ok('la factura se descarga como PDF',
    ef === 200 && Buffer.isBuffer(pdf) && v.cabeceras.get('content-type') === 'application/pdf'
    && /^inline; filename="FAC-\d{4}-\d{6}\.pdf"$/.test(v.cabeceras.get('content-disposition')), [ef, v.cabeceras.get('content-type')]);
  const [doc] = await filas('SELECT * FROM documento WHERE pedido_id = ?', [pid]);
  ok('queda un documento de tipo factura con su número', Boolean(doc) && doc.tipo === 'factura' && /^FAC-\d{4}-\d{6}$/.test(doc.numero)
    && doc.ruta_pdf === `documentos/${doc.numero}.pdf` && fs.existsSync(path.join(a.carpetaDeSubidas(), doc.ruta_pdf)), doc);
  ok('el PDF está bien formado (tabla xref y cierre)', estructuraValida(pdf));
  const texto = textoDelPdf(pdf);
  ok('lleva número, fecha, operación, titular, domicilio, NIF y correo',
    [doc.numero, 'Comunidad Mar', 'C/ Mar 1, Roquetas de Mar', 'H04123456', 'admin@comunidad.es', `Pedido nº ${pid}`].every((t) => texto.includes(t))
    && fechas.some((f) => texto.includes(f)), texto);
  ok('se titula «Justificante de pago», no «Factura» (no lleva los datos fiscales de una factura)',
    texto.includes(`Justificante de pago ${doc.numero}`) && !/factura/i.test(texto)
    && pdf.toString('latin1').includes(`/Title <feff${Buffer.from(`Justificante de pago ${doc.numero}`, 'utf16le').swap16().toString('hex')}>`), texto);
  ok('detalla cada solicitud con su importe en euros y el total',
    texto.includes('Reserva de visita técnica') && texto.includes('Roquetas de Mar') && texto.includes('Reserva de socorrista')
    && texto.includes('C/ Mar 3, Aguadulce') && texto.includes('Total: 100,00 €'), texto);
  ok('lleva los datos de la empresa del .env', texto.includes('B04123456') && texto.includes('Tel. 950 123 456'), texto);
  ok('avisa de que el pago es simulado', texto.includes('Pago simulado'), texto);

  const [, otra] = await v.pedir('GET', `/pedidos/${pid}/factura`);
  ok('pedirla otra vez da el mismo documento, sin crear otro', igual(otra, pdf) && await facturas() === 1);
  ok('el administrador la descarga también', await adm.estado('GET', `/admin/pedidos/${pid}/factura`) === 200);
  ok('otro visitante no', await nuevo().estado('GET', `/pedidos/${pid}/factura`) === 404);
  ok('pedido que no existe: 404', await adm.estado('GET', '/admin/pedidos/99999/factura') === 404);
  ok('un visitante no entra en la ruta del administrador', await v.estado('GET', `/admin/pedidos/${pid}/factura`) === 401);

  const archivo = path.join(a.carpetaDeSubidas(), doc.ruta_pdf);
  fs.unlinkSync(archivo);
  const [er, regenerada] = await v.pedir('GET', `/pedidos/${pid}/factura`);
  ok('si falta el archivo se vuelve a generar con el mismo número',
    er === 200 && textoDelPdf(regenerada).includes(doc.numero) && await facturas() === 1 && fs.existsSync(archivo));
  fs.unlinkSync(archivo);
  await filas('DELETE FROM documento WHERE pedido_id = ?', [pid]);
  const respuestas = await aLaVez(5, () => v.estado('GET', `/pedidos/${pid}/factura`));
  ok('5 peticiones a la vez de una factura aún sin emitir: un solo documento', igual(respuestas, { 200: 5 }) && await facturas() === 1, respuestas);

  const enviados = correos();
  const justificante = enviados.find((c) => c.asunto.startsWith('Justificante de pago'));
  ok('al pagar se envía un correo con el justificante', enviados.filter((c) => c.asunto.startsWith('Justificante')).length === 1
    && justificante.para === 'admin@comunidad.es' && justificante.asunto === `Justificante de pago · pedido nº ${pid}`, enviados.map((c) => c.asunto));
  ok('el correo lleva el PDF adjunto', justificante.adjuntos.length === 1 && justificante.adjuntos[0].tipo === 'application/pdf'
    && /^FAC-\d{4}-\d{6}\.pdf$/.test(justificante.adjuntos[0].nombre) && justificante.adjuntos[0].contenido.subarray(0, 5).toString() === '%PDF-');
  ok('y avisa de que es un pago de pruebas', justificante.texto.includes('Hola Comunidad Mar') && justificante.texto.includes('pago de pruebas'), justificante.texto);
  ok('el remitente sale del .env', justificante.de === 'MONFERGRA <web@monfergra.test>', justificante.de);
  const aviso = enviados.find((c) => c.para === 'equipo@monfergra.test' && c.asunto.includes('pagado'));
  ok('el equipo recibe el aviso del pago (CORREO_AVISOS)', Boolean(aviso) && aviso.texto.includes('Comunidad Mar'), enviados.map((c) => [c.para, c.asunto]));

  // Cita de presupuesto y reserva de socorrista
  const lista = (await pendientes(adm)).filter((f) => f.pedido_id === pid);
  const presupuesto = lista.find((f) => f.tipo_solicitud === 'presupuesto');
  const socorrismo = lista.find((f) => f.tipo_solicitud === 'socorrismo');
  ok('una solicitud sin confirmar no tiene documento', await adm.estado('GET', `/admin/solicitudes/${presupuesto.id}/documento`) === 409);
  const cita = enDias(3);
  [e, r] = await adm.pedir('PATCH', `/admin/solicitudes/${presupuesto.id}/confirmar`, { fecha_hora: `${cita}T10:30` });
  ok('confirmar la cita', e === 200 && r.data.estado === 'confirmada', r);
  const [docCita] = await filas('SELECT * FROM documento WHERE solicitud_id = ?', [presupuesto.id]);
  ok('queda un documento de presupuesto emitido por el administrador',
    Boolean(docCita) && docCita.tipo === 'presupuesto' && /^PRE-\d{4}-\d{6}$/.test(docCita.numero) && docCita.emitido_por === 1, docCita);
  const [ec, pdfCita] = await adm.pedir('GET', `/admin/solicitudes/${presupuesto.id}/documento`);
  const textoCita = textoDelPdf(pdfCita);
  ok('el PDF de la cita lleva el contacto de la solicitud, la fecha, la hora y la localidad', ec === 200 && estructuraValida(pdfCita)
    && ['Confirmación de cita', docCita.numero, 'Lucía Pérez', 'lucia@ejemplo.es', aES(cita), 'a las 10:30', 'Roquetas de Mar', 'Filtración en el vaso']
      .every((t) => textoCita.includes(t)), textoCita);
  const correoCita = correos().find((c) => c.asunto.startsWith('Cita confirmada'));
  ok('la cita se envía al contacto de esa solicitud, no al de facturación',
    correoCita?.para === 'lucia@ejemplo.es' && correoCita.adjuntos[0]?.nombre === `${docCita.numero}.pdf`
    && correoCita.texto.includes('10:30') && correoCita.texto.includes(aES(cita)), correoCita);
  [e, r] = await adm.pedir('PATCH', `/admin/solicitudes/${socorrismo.id}/confirmar`, {});
  ok('confirmar el socorrista', e === 200, r);
  const [, pdfReserva] = await adm.pedir('GET', `/admin/solicitudes/${socorrismo.id}/documento`);
  const textoReserva = textoDelPdf(pdfReserva);
  ok('el PDF de la reserva lleva la piscina y las fechas', ['Confirmación de reserva de socorrista', 'Marta Gil', 'C/ Mar 3, Aguadulce',
    aES(SOCORRO.fecha_inicio), aES(SOCORRO.fecha_fin), '10-20'].every((t) => textoReserva.includes(t)), textoReserva);
  ok('y se envía a Marta', correos().some((c) => c.para === 'marta@ejemplo.es' && c.asunto.startsWith('Reserva confirmada')));
  const emitidos = await n("SELECT COUNT(*) FROM documento WHERE tipo = 'presupuesto'");
  const enviadosHasta = correos().length;
  ok('confirmar otra vez no emite ni envía nada más', await adm.estado('PATCH', `/admin/solicitudes/${socorrismo.id}/confirmar`, {}) === 409
    && await n("SELECT COUNT(*) FROM documento WHERE tipo = 'presupuesto'") === emitidos && correos().length === enviadosHasta, correos().map((c) => c.asunto));

  // Rechazar y completar
  const p2 = (await pedidoDe(v, [{ ...LINEA, nombre: 'Ramón Ruiz', correo: 'ramon@ejemplo.es' }, SOCORRO])).pedido_id;
  const [rechazable, completable] = (await pendientes(adm)).filter((f) => f.pedido_id === p2);
  ok('rechazar una solicitud pendiente', (await adm.pedir('PATCH', `/admin/solicitudes/${rechazable.id}/rechazar`))[1].data?.estado === 'rechazada');
  const aviso2 = correos().find((c) => c.asunto === `Solicitud nº ${rechazable.id} rechazada`);
  ok('el cliente recibe el aviso del rechazo, sin adjunto', aviso2?.para === 'ramon@ejemplo.es' && aviso2.adjuntos.length === 0, aviso2);
  ok('no se puede rechazar dos veces, ni confirmar una rechazada, ni completarla',
    await adm.estado('PATCH', `/admin/solicitudes/${rechazable.id}/rechazar`) === 409
    && await adm.estado('PATCH', `/admin/solicitudes/${rechazable.id}/confirmar`, { fecha_hora: `${cita}T10:30` }) === 409
    && await adm.estado('PATCH', `/admin/solicitudes/${rechazable.id}/completar`) === 409);
  ok('solo se completa lo confirmado', await adm.estado('PATCH', `/admin/solicitudes/${completable.id}/completar`) === 409);

  // Un pedido sin pagar sale en pendientes, marcado, pero no se confirma (C2)
  ok('el panel enseña que su pedido no está pagado', (await pendientes(adm)).find((f) => f.id === completable.id)?.pedido_estado === 'pendiente_pago');
  const correosAntes = correos().length;
  [e, r] = await adm.pedir('PATCH', `/admin/solicitudes/${completable.id}/confirmar`, {});
  ok('confirmar una solicitud de un pedido sin pagar: 409, sigue pendiente y sin documento ni correo', e === 409 && /no está pagado/.test(r.error)
    && (await filas('SELECT estado FROM solicitud WHERE id = ?', [completable.id]))[0].estado === 'pendiente'
    && await n('SELECT COUNT(*) FROM documento WHERE solicitud_id = ?', [completable.id]) === 0 && correos().length === correosAntes, r);

  // Pagar después de un rechazo: solo se cobra y se justifica lo no rechazado
  const conceptoDe = (s) => (s.tipo_solicitud === 'presupuesto' ? 'Reserva de visita técnica' : 'Reserva de socorrista');
  const queda = (await filas('SELECT importe FROM solicitud WHERE id = ?', [completable.id]))[0].importe;
  ok('el total del pedido ya no cuenta la solicitud rechazada', (await v.pedir('GET', `/pedidos/${p2}`))[1].data?.total === queda);
  [e, r] = await pagar(v, p2);
  ok('el pago cobra solo la solicitud no rechazada', e === 201 && r.data.estado === 'aceptado' && r.data.importe === queda, r);
  const textoP2 = textoDelPdf((await v.pedir('GET', `/pedidos/${p2}/factura`))[1]);
  ok('el justificante no lista la rechazada y su total es lo cobrado',
    textoP2.includes(conceptoDe(completable)) && !textoP2.includes(conceptoDe(rechazable))
    && textoP2.includes(`Total: ${Number(queda).toFixed(2).replace('.', ',')} €`), textoP2);

  // Ya pagado: se confirma y se completa
  ok('pagado el pedido, ya se confirma', (await adm.pedir('PATCH', `/admin/solicitudes/${completable.id}/confirmar`, {}))[1].data?.estado === 'confirmada');
  ok('completar una solicitud confirmada', (await adm.pedir('PATCH', `/admin/solicitudes/${completable.id}/completar`))[1].data?.estado === 'completada');
  ok('una completada ya no se rechaza ni se vuelve a completar', await adm.estado('PATCH', `/admin/solicitudes/${completable.id}/rechazar`) === 409
    && await adm.estado('PATCH', `/admin/solicitudes/${completable.id}/completar`) === 409);
  ok('su documento de cita sigue disponible', await adm.estado('GET', `/admin/solicitudes/${completable.id}/documento`) === 200);
  ok('solicitud que no existe: 404', await adm.estado('PATCH', '/admin/solicitudes/99999/rechazar') === 404
    && await adm.estado('PATCH', '/admin/solicitudes/abc/completar') === 404);
  ok('solo el administrador cambia estados', await v.estado('PATCH', `/admin/solicitudes/${rechazable.id}/rechazar`) === 401);
  const p3 = (await pedidoDe(v)).pedido_id;
  const [sola] = (await pendientes(adm)).filter((f) => f.pedido_id === p3);
  await adm.pedir('PATCH', `/admin/solicitudes/${sola.id}/rechazar`);
  [e, r] = await pagar(v, p3);
  ok('un pedido con todo rechazado no se puede pagar: 409 y sin pago',
    e === 409 && /nada que pagar/.test(r.error) && await n('SELECT COUNT(*) FROM pago WHERE pedido_id = ?', [p3]) === 0
    && (await v.pedir('GET', `/pedidos/${p3}`))[1].data?.total === '0.00', r);

  // Pedido cancelado (sin pagar a tiempo): sus solicitudes ya no salen ni se tocan
  const p4 = (await pedidoDe(v)).pedido_id;
  const [deP4] = (await pendientes(adm)).filter((f) => f.pedido_id === p4);
  await filas("UPDATE pedido SET estado = 'cancelado' WHERE id = ?", [p4]);
  ok('las solicitudes de un pedido cancelado no salen en el panel', !(await pendientes(adm)).some((f) => f.pedido_id === p4));
  ok('ni se confirman ni se rechazan: 409', await adm.estado('PATCH', `/admin/solicitudes/${deP4.id}/confirmar`, {}) === 409
    && await adm.estado('PATCH', `/admin/solicitudes/${deP4.id}/rechazar`) === 409
    && (await filas('SELECT estado FROM solicitud WHERE id = ?', [deP4.id]))[0].estado === 'pendiente');

  // Contacto: aviso interno
  const antes = correos().length;
  ok('el formulario de contacto avisa al equipo', await nuevo().estado('POST', '/contacto', { nombre: 'Eva', contacto: 'e@b.es', mensaje: 'Hola', privacidad: true }) === 201);
  const delEquipo = () => correos().slice(antes).find((c) => c.para === 'equipo@monfergra.test');
  await a.hasta(delEquipo);
  const contacto = delEquipo();
  ok('con el mensaje y el contacto', contacto?.asunto === 'Mensaje nuevo de Eva' && contacto.texto.includes('e@b.es') && contacto.texto.includes('Hola'), contacto);

  // Suma del histórico de pagos
  const [rp, pagos] = await adm.pedir('GET', '/admin/historicos/pagos?estado=aceptado&limite=1');
  const sumaReal = await n("SELECT SUM(importe) FROM pago WHERE estado = 'aceptado'");
  ok('el histórico de pagos da la suma de todas las páginas', rp === 200 && pagos.data.items.length === 1 && pagos.data.total >= 1
    && pagos.data.suma === sumaReal.toFixed(2), pagos.data);
  const [, rechazados] = await adm.pedir('GET', '/admin/historicos/pagos?estado=rechazado');
  ok('y solo cuenta los aceptados', rechazados.data.suma === '0.00', rechazados.data);
  ok('el histórico de presupuestos no lleva suma', (await adm.pedir('GET', '/admin/historicos/presupuestos'))[1].data.suma === undefined);
  const todos = (await adm.pedir('GET', '/admin/historicos/presupuestos?limite=200'))[1].data;
  const piscinas = (await adm.pedir('GET', '/admin/historicos/presupuestos?limite=200&servicio=piscinas'))[1].data;
  const obrasYMant = (await adm.pedir('GET', '/admin/historicos/presupuestos?limite=200&servicio=Obras%20y%20mantenimiento'))[1].data;
  ok('el histórico de presupuestos se filtra por servicio (sin distinguir mayúsculas), con su total',
    piscinas.total > 0 && piscinas.total === piscinas.items.length && piscinas.items.every((s) => s.servicio === 'Piscinas')
    && obrasYMant.total > 0 && obrasYMant.items.every((s) => s.servicio === 'Obras y mantenimiento')
    && piscinas.total + obrasYMant.total === todos.total, [todos.total, piscinas.total, obrasYMant.total]);
  ok('un servicio que no existe, o que no es de presupuestos, da una lista vacía; vacío o repetido no filtra',
    (await adm.pedir('GET', '/admin/historicos/presupuestos?servicio=Socorrismo'))[1].data.total === 0
    && (await adm.pedir('GET', '/admin/historicos/presupuestos?servicio=Nada'))[1].data.total === 0
    && (await adm.pedir('GET', '/admin/historicos/presupuestos?limite=200&servicio='))[1].data.total === todos.total
    && await adm.estado('GET', '/admin/historicos/presupuestos?servicio=a&servicio=b') === 200);
}

async function sinCorreo() {
  seccion('Sin correo configurado el pago y la confirmación funcionan igual');
  await arrancar(); // CORREO_MODO=desactivado
  const adm = await admin();
  const v = nuevo();
  const carpeta = carpetaDeCorreos();
  const antes = fs.existsSync(carpeta) ? fs.readdirSync(carpeta).length : 0;
  const pid = (await pedidoDe(v)).pedido_id;
  const [e, r] = await pagar(v, pid);
  ok('el pago se acepta y se emite la factura', e === 201 && await n('SELECT COUNT(*) FROM documento WHERE pedido_id = ?', [pid]) === 1, r);
  const sid = (await pendientes(adm)).find((f) => f.pedido_id === pid).id;
  ok('la cita se confirma', await adm.estado('PATCH', `/admin/solicitudes/${sid}/confirmar`, { fecha_hora: `${enDias(2)}T09:00` }) === 200);
  ok('y no se escribe ningún correo', (fs.existsSync(carpeta) ? fs.readdirSync(carpeta).length : 0) === antes);
}

async function enviosPorSmtp() {
  seccion('Envío por SMTP (servidor falso en este proceso)');
  const smtp = require('../logica/smtp');
  const correo = require('../logica/correo');
  const mensaje = 'Subject: prueba\r\n\r\nlinea\r\n.punto\r\n..dos\r\n';
  let falso = await servidorSmtp();
  await smtp.enviar({ host: '127.0.0.1', puerto: falso.puerto, seguro: false, de: 'web@monfergra.test', para: ['a@b.es', 'c@d.es'], mensaje });
  ok('entrega con MAIL FROM, un RCPT TO por destinatario, DATA y la despedida QUIT',
    igual(falso.recibido.comandos.filter((c) => /^(MAIL|RCPT|DATA|QUIT)/.test(c)),
      ['MAIL FROM:<web@monfergra.test>', 'RCPT TO:<a@b.es>', 'RCPT TO:<c@d.es>', 'DATA', 'QUIT']), falso.recibido.comandos);
  ok('las líneas que empiezan por punto llegan intactas (escape de puntos)', falso.recibido.mensajes[0].split('\r\n').includes('.punto')
    && falso.recibido.mensajes[0].split('\r\n').includes('..dos'), falso.recibido.mensajes);
  await falso.cerrar();

  falso = await servidorSmtp({ ofrece: ['AUTH PLAIN LOGIN'] });
  let error = await smtp.enviar({ host: '127.0.0.1', puerto: falso.puerto, seguro: false, usuario: 'u', clave: 'secreto-no-se-manda',
    de: 'web@monfergra.test', para: ['a@b.es'], mensaje }).then(() => null, (x) => x);
  ok('sin cifrado no se envía la contraseña', /sin cifrar/.test(error?.message) && !falso.recibido.comandos.some((c) => /^AUTH|^MAIL/.test(c)), [error?.message, falso.recibido.comandos]);
  await falso.cerrar();

  falso = await servidorSmtp({ ofrece: ['STARTTLS', 'AUTH PLAIN'] });
  error = await smtp.enviar({ host: '127.0.0.1', puerto: falso.puerto, seguro: false, usuario: 'u', clave: 'secreto-no-se-manda',
    de: 'web@monfergra.test', para: ['a@b.es'], mensaje }).then(() => null, (x) => x);
  ok('si pide STARTTLS y no se puede cifrar, no sigue', Boolean(error) && falso.recibido.comandos.includes('STARTTLS')
    && !falso.recibido.comandos.some((c) => /^AUTH|^MAIL/.test(c)), [error?.message, falso.recibido.comandos]);
  await falso.cerrar();

  falso = await servidorSmtp({ rechazarRcpt: true });
  error = await smtp.enviar({ host: '127.0.0.1', puerto: falso.puerto, seguro: false, de: 'web@monfergra.test', para: ['a@b.es'], mensaje })
    .then(() => null, (x) => x);
  ok('si el servidor rechaza al destinatario, falla con su respuesta', /550/.test(error?.message), error?.message);
  await falso.cerrar();

  error = await smtp.enviar({ host: '127.0.0.1', puerto: 1, seguro: false, de: 'web@monfergra.test', para: ['a b@c.es'], mensaje }).then(() => null, (x) => x);
  ok('una dirección con espacios se rechaza sin conectar', /no válida/.test(error?.message), error?.message);
  error = await smtp.enviar({ host: '127.0.0.1', puerto: 1, seguro: false, de: 'web@monfergra.test', para: ['a@b.es\r\nRCPT TO:<x@y.es>'], mensaje })
    .then(() => null, (x) => x);
  ok('una dirección con salto de línea (inyección de comandos) se rechaza', /no válida/.test(error?.message), error?.message);
  falso = await servidorSmtp({ mudo: true });
  error = await smtp.enviar({ host: '127.0.0.1', puerto: falso.puerto, seguro: false, de: 'web@monfergra.test', para: ['a@b.es'], mensaje, tiempoMs: 400 })
    .then(() => null, (x) => x);
  ok('un servidor que no contesta no cuelga el envío', /tiempo agotado/.test(error?.message), error?.message);
  await falso.cerrar();

  // Construcción del mensaje
  const crudo = correo.construir({ de: 'web@monfergra.test', nombre: 'MONFERGRA', para: ['a@b.es'],
    asunto: 'Cita\r\nBcc: espia@x.es · ñandú', texto: 'Hola', adjuntos: [{ nombre: 'a b/../c.pdf', tipo: 'application/pdf', contenido: Buffer.from('%PDF-prueba') }] });
  ok('un salto de línea en el asunto no puede añadir cabeceras', !/^Bcc:/mi.test(crudo), crudo.slice(0, 400));
  ok('el asunto con tildes va codificado y cada trozo cabe en 75 caracteres',
    /^Subject: =\?UTF-8\?B\?/m.test(crudo) && crudo.split('\r\n').filter((l) => /=\?UTF-8/.test(l)).every((l) => l.length <= 77), crudo.slice(0, 400));
  ok('el nombre del adjunto se limpia', /filename="a_b_.._c\.pdf"/.test(crudo), crudo);
  const leido = leerEml(crudo);
  ok('el mensaje se vuelve a leer: asunto, texto y adjunto', leido.asunto.startsWith('Cita Bcc: espia@x.es · ñandú') && leido.texto === 'Hola'
    && leido.adjuntos[0].contenido.toString() === '%PDF-prueba', leido);
  ok('lleva Date, Message-ID y MIME-Version', /^Date: .+\+0000$/m.test(crudo) && /^Message-ID: <[0-9a-f-]+@monfergra\.test>$/m.test(crudo) && /^MIME-Version: 1\.0$/m.test(crudo));

  // El servidor, de extremo a extremo, contra el SMTP falso
  falso = await servidorSmtp();
  await arrancar({ CORREO_MODO: 'smtp', SMTP_HOST: '127.0.0.1', SMTP_PUERTO: String(falso.puerto), SMTP_SEGURO: 'false', CORREO_DE: 'web@monfergra.test' });
  const v = nuevo();
  const pid = (await pedidoDe(v, [LINEA], { ...FACTURA, emailfactura: 'cliente@ejemplo.es' })).pedido_id;
  const [e] = await pagar(v, pid);
  await a.hasta(() => falso.recibido.mensajes.length > 0);
  ok('el pago envía el correo por SMTP al correo de facturación', e === 201 && falso.recibido.comandos.includes('RCPT TO:<cliente@ejemplo.es>')
    && falso.recibido.mensajes.length === 1 && falso.recibido.mensajes[0].includes('filename="FAC-'), falso.recibido.comandos);
  await falso.cerrar();
  falso = await servidorSmtp({ rechazarRcpt: true });
  await arrancar({ CORREO_MODO: 'smtp', SMTP_HOST: '127.0.0.1', SMTP_PUERTO: String(falso.puerto), CORREO_DE: 'web@monfergra.test' });
  const w = nuevo();
  const pid2 = (await pedidoDe(w)).pedido_id;
  const [e2, r2] = await pagar(w, pid2);
  ok('si el correo falla, el pago sigue siendo válido', e2 === 201 && r2.data.estado === 'aceptado' && await n('SELECT COUNT(*) FROM documento WHERE pedido_id = ?', [pid2]) === 1, r2);
  await falso.cerrar();
  await arrancar({ CORREO_MODO: 'smtp', SMTP_HOST: '127.0.0.1', SMTP_PUERTO: '1', CORREO_DE: 'web@monfergra.test' });
  const x = nuevo();
  const pid3 = (await pedidoDe(x)).pedido_id;
  ok('y también si no hay servidor de correo', (await pagar(x, pid3))[0] === 201);
}

// Ejecuta una herramienta de herramientas/ sin bloquear este proceso (el servidor SMTP falso vive aquí)
function ejecutarHerramienta(archivo, argumentos, entornoDelProceso) {
  return new Promise((resolver) => {
    const p = spawn(process.execPath, [archivo, ...argumentos], { cwd: a.CONTROLADOR, env: entornoDelProceso });
    let salida = '';
    for (const flujo of [p.stdout, p.stderr]) flujo.setEncoding('utf8').on('data', (t) => { salida += t; });
    const reloj = setTimeout(() => p.kill(), 30000);
    p.on('close', (codigo) => { clearTimeout(reloj); resolver({ codigo, salida }); });
  });
}

async function herramientaProbarCorreo() {
  seccion('Herramienta «probar-correo» (npm run probar-correo)');
  const probar = (extra, ...argumentos) => ejecutarHerramienta('herramientas/probar_correo.js', argumentos, a.entorno(BD, extra));
  const sinTraza = (t) => !/^\s+at .+\(.+\)/m.test(t); // el mensaje es para personas: ninguna traza de error
  const CLAVE = 'clave-que-no-debe-salir-por-pantalla';
  const EMPRESA = { EMPRESA_NIF: 'B04123456', EMPRESA_DIRECCION: 'Calle Mar 1, Roquetas de Mar', EMPRESA_TELEFONO: '950 123 456',
    EMPRESA_CORREO: 'info@monfergra.test' };
  const porSmtp = (falso, extra = {}) => ({ CORREO_MODO: 'smtp', SMTP_HOST: '127.0.0.1', SMTP_PUERTO: String(falso.puerto),
    SMTP_SEGURO: 'false', CORREO_DE: 'web@monfergra.test', ...extra });

  let falso = await servidorSmtp();
  let r = await probar(porSmtp(falso, EMPRESA), 'cliente@ejemplo.es');
  ok('entrega el correo de prueba al servidor SMTP y lo cuenta', r.codigo === 0 && r.salida.includes('Correo entregado')
    && !r.salida.includes('sin poner') && falso.recibido.comandos.includes('RCPT TO:<cliente@ejemplo.es>')
    && falso.recibido.mensajes.length === 1, r);
  const eml = falso.recibido.mensajes.length ? leerEml(falso.recibido.mensajes[0]) : { adjuntos: [] };
  const [factura, cita] = eml.adjuntos;
  ok('lleva dos PDF de ejemplo bien formados: justificante y cita', igual(eml.adjuntos.map((x) => x.nombre), ['prueba-justificante.pdf', 'prueba-cita.pdf'])
    && eml.adjuntos.every((x) => x.contenido.subarray(0, 5).toString() === '%PDF-' && estructuraValida(x.contenido)), eml.adjuntos.map((x) => x.nombre));
  const texto = factura ? textoDelPdf(factura.contenido) : '';
  ok('la factura de ejemplo lleva los datos de la empresa del .env y avisa de que es de prueba',
    ['NIF B04123456', 'Calle Mar 1, Roquetas de Mar', 'Tel. 950 123 456', 'info@monfergra.test', 'FAC-PRUEBA', 'Pago simulado'].every((t) => texto.includes(t))
    && Boolean(cita) && textoDelPdf(cita.contenido).includes('PRE-PRUEBA'), texto);

  r = await probar(porSmtp(falso, { CORREO_AVISOS: 'equipo@monfergra.test, otro@monfergra.test' }));
  ok('sin destino usa la primera dirección de CORREO_AVISOS y avisa de los datos de empresa que faltan',
    r.codigo === 0 && r.salida.includes('sin poner: EMPRESA_NIF, EMPRESA_DIRECCION, EMPRESA_TELEFONO, EMPRESA_CORREO')
    && falso.recibido.comandos.includes('RCPT TO:<equipo@monfergra.test>') && !falso.recibido.comandos.includes('RCPT TO:<otro@monfergra.test>'), r);
  await falso.cerrar();

  falso = await servidorSmtp({ rechazarRcpt: true });
  r = await probar(porSmtp(falso), 'noexiste@ejemplo.es');
  ok('si el servidor rechaza la dirección sale con error y dice qué mirar', r.codigo === 1 && r.salida.includes('No se ha enviado:')
    && r.salida.includes('550') && r.salida.includes('Qué mirar:') && sinTraza(r.salida), r);
  await falso.cerrar();

  falso = await servidorSmtp({ ofrece: ['AUTH PLAIN'] });
  r = await probar(porSmtp(falso, { SMTP_USUARIO: 'web@monfergra.test', SMTP_CLAVE: CLAVE }), 'cliente@ejemplo.es');
  ok('sin cifrado no manda la contraseña, no la escribe por pantalla y sugiere el puerto 587 o 465',
    r.codigo === 1 && r.salida.includes('sin cifrar') && r.salida.includes('587') && r.salida.includes('contraseña puesta')
    && !r.salida.includes(CLAVE) && !falso.recibido.comandos.some((c) => /^AUTH|^MAIL/.test(c)), r);
  await falso.cerrar();

  r = await probar(porSmtp({ puerto: 1 }), 'cliente@ejemplo.es');
  ok('si en ese puerto no hay servidor de correo lo dice, sin traza de error', r.codigo === 1 && /ECONNREFUSED/.test(r.salida)
    && r.salida.includes('SMTP_PUERTO') && sinTraza(r.salida), r);
  r = await probar({ CORREO_MODO: 'desactivado' }, 'cliente@ejemplo.es');
  ok('con el correo desactivado explica cómo activarlo', r.codigo === 1 && r.salida.includes('CORREO_MODO=smtp') && sinTraza(r.salida), r);
  r = await probar(porSmtp({ puerto: 1 }));
  ok('sin destino y sin avisos pide una dirección', r.codigo === 1 && r.salida.includes('indica a qué dirección') && sinTraza(r.salida), r);
  r = await probar(porSmtp({ puerto: 1 }), 'a b@c.es');
  ok('una dirección mal escrita se rechaza antes de conectar', r.codigo === 1 && r.salida.includes('no es una dirección de correo válida'), r);

  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'monfergra-pruebas-correo-'));
  try {
    r = await probar({ CORREO_MODO: 'archivo', CORREO_DE: 'web@monfergra.test', CARPETA_SUBIDAS: carpeta, ...EMPRESA }, 'cliente@ejemplo.es');
    const guardados = fs.existsSync(path.join(carpeta, 'correos')) ? fs.readdirSync(path.join(carpeta, 'correos')) : [];
    ok('en modo archivo guarda el .eml con los dos PDF y dice dónde', r.codigo === 0 && guardados.length === 1 && r.salida.includes(guardados[0])
      && leerEml(fs.readFileSync(path.join(carpeta, 'correos', guardados[0]), 'utf8')).adjuntos.length === 2, [r, guardados]);
  } finally { fs.rmSync(carpeta, { recursive: true, force: true }); }
}

async function documentosLargos() {
  seccion('PDF: pedidos largos y textos difíciles');
  const { justificante, cita } = require('../logica/documentos');
  const { anchoTexto } = require('../logica/pdf');
  ok('los anchos de letra son los de Helvetica', Math.abs(anchoTexto('Hola mundo', 10) - 53.91) < 0.01 && Math.abs(anchoTexto('Hola mundo', 10, true) - 57.78) < 0.01,
    [anchoTexto('Hola mundo', 10), anchoTexto('Hola mundo', 10, true)]);
  const lineas = Array.from({ length: 60 }, (_, i) => ({ id: i + 1, servicio: 'Piscinas', tipo_solicitud: 'presupuesto', importe: '50.00',
    localidad: 'Roquetas de Mar', oferta: i % 2 ? 'Oferta de invierno' : null }));
  const base = { numero: 'FAC-2026-000001', fechaEmision: '2026-12-09 10:00:00', pedido: { id: 7 },
    visitante: { nombre: 'Ñandú Ñ', direccion: 'Calle ' + 'larguísima'.repeat(30), nif: 'X1234567L', correo: 'n@e.es' },
    solicitudes: lineas, pago: { importe: '3000.00', numero_operacion: 'SIM-0123456789', fecha: '2026-12-09 10:01:02' }, simulado: false };
  const largo = justificante(base);
  const texto = textoDelPdf(largo);
  ok('60 líneas ocupan varias páginas, con la cabecera de la tabla y el pie en cada una',
    paginasDelPdf(largo) >= 2 && texto.split('Concepto').length - 1 === paginasDelPdf(largo) && texto.includes(`Página ${paginasDelPdf(largo)} de ${paginasDelPdf(largo)}`), paginasDelPdf(largo));
  ok('el total suma todas las líneas', texto.includes('Total: 3000,00 €'));
  ok('una palabra interminable se parte en vez de salirse de la página', estructuraValida(largo) && texto.includes('Ñandú Ñ'));
  ok('un pedido que no es simulado no lleva el aviso', !texto.includes('Pago simulado'));
  const unaLinea = { ...base, pago: { ...base.pago, importe: '50.00' }, solicitudes: lineas.slice(0, 1) };
  const unica = justificante(unaLinea);
  ok('con una sola línea cabe en una página', paginasDelPdf(unica) === 1 && textoDelPdf(unica).includes('Total: 50,00 €'));
  const citaVacia = cita({ numero: 'PRE-2026-000001', fechaEmision: '2026-12-09 10:00:00',
    solicitud: { id: 1, servicio: 'Piscinas', tipo_solicitud: 'presupuesto', visitante_nombre: 'A', visitante_correo: 'a@b.es' } });
  ok('una cita con datos que faltan no rompe el PDF', estructuraValida(citaVacia));
  const raro = justificante({ ...unaLinea, solicitudes: [{ ...lineas[0], localidad: '日本語 — “comillas” €' }] });
  ok('los caracteres que no están en WinAnsi salen como «?» y los típicos (— “ ” €) se conservan',
    textoDelPdf(raro).includes('???') && textoDelPdf(raro).includes('— “comillas” €'), textoDelPdf(raro));
}

async function cuentasDeCliente() {
  seccion('Cuentas de cliente: registro, acceso y Mi área');
  await arrancar();
  const adm = await admin();
  const REGISTRO = { nombre: 'Ana López', correo: 'ana@ejemplo.es', telefono: '600111222', contrasena: 'clave-segura-1', privacidad: true };

  const c = nuevo();
  let [e, r] = await c.pedir('POST', '/auth/registro', {});
  ok('registro vacío: un mensaje por campo', e === 400 && igual(Object.keys(r.campos).sort(), ['contrasena', 'correo', 'nombre', 'privacidad']), r);
  const campo = async (cambio) => (await nuevo().pedir('POST', '/auth/registro', { ...REGISTRO, ...cambio }))[1].campos || {};
  ok('contraseña corta, sin números, sin letras o de más de 72 bytes', (await campo({ contrasena: 'corta1' })).contrasena?.includes('8 caracteres')
    && (await campo({ contrasena: 'solo-letras-largas' })).contrasena?.includes('letras y números')
    && (await campo({ contrasena: '123456789012' })).contrasena?.includes('letras y números')
    && (await campo({ contrasena: `a1${'ñ'.repeat(40)}` })).contrasena?.includes('72'));
  ok('correo, teléfono y privacidad se validan', (await campo({ correo: 'ana@' })).correo && (await campo({ telefono: 'abc' })).telefono
    && (await campo({ privacidad: false })).privacidad === 'Debes aceptar la política de privacidad.');
  ok('el teléfono es opcional', Object.keys(await campo({ correo: 'sin.telefono@ejemplo.es', telefono: '' })).length === 0);
  await filas("DELETE FROM cliente WHERE correo = 'sin.telefono@ejemplo.es'");
  [e, r] = await c.pedir('POST', '/auth/registro', REGISTRO);
  ok('registro correcto: entra con su cuenta', e === 201 && r.data.rol === 'cliente' && r.data.nombre === 'Ana López' && !('visitante_id' in r.data), r);
  const [fila] = await filas('SELECT * FROM cliente WHERE correo = ?', ['ana@ejemplo.es']);
  ok('en la base solo queda el hash de la contraseña', fila.contrasena_hash.startsWith('$2') && !fila.contrasena_hash.includes('clave-segura'));
  ok('/auth/yo no enseña identificadores internos', igual(Object.keys((await c.pedir('GET', '/auth/yo'))[1].data).sort(), ['id', 'nombre', 'rol']));
  [e, r] = await nuevo().pedir('POST', '/auth/registro', { ...REGISTRO, correo: 'ANA@ejemplo.es', nombre: 'Otra' });
  ok('el mismo correo no se registra dos veces (sin distinguir mayúsculas)', e === 400 && r.campos.correo.includes('Ya existe'), r);
  ok('con la sesión abierta no se crea otra cuenta', await c.estado('POST', '/auth/registro', { ...REGISTRO, correo: 'otra@ejemplo.es' }) === 409);

  // Los pedidos hechos antes de registrarse pasan a la cuenta
  const v = nuevo();
  const guest = await pedidoDe(v, [LINEA], { titular: 'Beto Ríos', domicilio: 'C/ Luna 5', emailfactura: 'beto@ejemplo.es', nif: 'B12345678' });
  const viejo = await n('SELECT visitante_id FROM pedido WHERE id = ?', [guest.pedido_id]);
  await v.pedir('POST', '/chat/mensajes', { nombre: 'Beto', contenido: 'Hola, ¿venís por Aguadulce?' });
  [e, r] = await v.pedir('POST', '/auth/registro', { ...REGISTRO, nombre: 'Beto Ríos', correo: 'beto@ejemplo.es' });
  const beto = await filas('SELECT * FROM cliente WHERE correo = ?', ['beto@ejemplo.es']);
  ok('al registrarse, su pedido anterior pasa a la cuenta', e === 201 && await n('SELECT visitante_id FROM pedido WHERE id = ?', [guest.pedido_id]) === beto[0].visitante_id);
  ok('el visitante anterior desaparece y los datos de facturación se aprovechan', await n('SELECT COUNT(*) FROM visitante WHERE id = ?', [viejo]) === 0
    && igual((await filas('SELECT nif, direccion FROM visitante WHERE id = ?', [beto[0].visitante_id]))[0], { nif: 'B12345678', direccion: 'C/ Luna 5' }));
  ok('su conversación de chat pasa a la cuenta', await n('SELECT COUNT(*) FROM conversacion WHERE cliente_id = ?', [beto[0].id]) === 1);
  [e, r] = await v.pedir('GET', '/mi/pedidos');
  ok('Mi área lista ese pedido', e === 200 && r.data.length === 1 && r.data[0].id === guest.pedido_id, r);
  ok('y lo puede pagar', (await pagar(v, guest.pedido_id))[0] === 201);
  const otroNavegador = nuevo();
  await otroNavegador.pedir('POST', '/auth/login', { correo: 'beto@ejemplo.es', contrasena: 'clave-segura-1' });
  ok('desde otro navegador, al entrar, sigue viendo su pedido', (await otroNavegador.pedir('GET', '/mi/pedidos'))[1].data?.[0]?.id === guest.pedido_id);
  const [, mensajes] = await otroNavegador.pedir('GET', '/chat/mensajes');
  ok('y su conversación de chat', mensajes.data.mensajes.length === 1 && mensajes.data.mensajes[0].contenido.includes('Aguadulce'), mensajes);

  // Acceso
  const c2 = nuevo();
  await c2.pedir('POST', '/carrito', LINEA);
  const antes = c2.sesion;
  [e, r] = await c2.pedir('POST', '/auth/login', { correo: 'ANA@Ejemplo.es', contrasena: 'clave-segura-1' });
  ok('entrar (el correo no distingue mayúsculas)', e === 200 && r.data.rol === 'cliente' && r.data.nombre === 'Ana López', r);
  ok('la sesión cambia al entrar y el carrito se conserva', c2.sesion && c2.sesion !== antes
    && (await c2.pedir('GET', '/carrito'))[1].data.total_lineas === 1);
  const mala = await nuevo().pedir('POST', '/auth/login', { correo: 'ana@ejemplo.es', contrasena: 'otra-cosa-1' });
  const inexistente = await nuevo().pedir('POST', '/auth/login', { correo: 'nadie@ejemplo.es', contrasena: 'otra-cosa-1' });
  ok('contraseña mala y correo inexistente dan 401 con el mismo mensaje', mala[0] === 401 && inexistente[0] === 401 && mala[1].error === inexistente[1].error, [mala, inexistente]);
  ok('login vacío: un mensaje por campo', igual(Object.keys((await nuevo().pedir('POST', '/auth/login', {}))[1].campos).sort(), ['contrasena', 'correo']));
  ok('un administrador no entra por el acceso de clientes', await nuevo().estado('POST', '/auth/login', { correo: 'admin', contrasena: a.claveDeAdmin() }) === 401);
  ok('un cliente no entra por el acceso de administrador', await nuevo().estado('POST', '/auth/admin/login', { usuario: 'ana@ejemplo.es', contrasena: 'clave-segura-1' }) === 401);

  // Permisos
  ok('Mi área exige cliente: visitante 401, administrador 403', await nuevo().estado('GET', '/mi/datos') === 401 && await adm.estado('GET', '/mi/datos') === 403
    && await adm.estado('GET', '/mi/pedidos') === 403 && await nuevo().estado('GET', '/mi/documentos') === 401);
  ok('un cliente no entra en administración', await c2.estado('GET', '/admin/solicitudes') === 403 && await c2.estado('GET', '/admin/chats') === 403
    && await c2.estado('PATCH', '/admin/solicitudes/1/rechazar') === 403 && await c2.estado('GET', '/admin/historicos/pagos') === 403);

  // Datos y contraseña
  [e, r] = await c2.pedir('GET', '/mi/datos');
  ok('Mi área: sus datos, sin identificadores', e === 200 && igual(Object.keys(r.data).sort(), ['correo', 'direccion', 'fecha_alta', 'nif', 'nombre', 'telefono']) && r.data.correo === 'ana@ejemplo.es', r);
  [e, r] = await c2.pedir('PUT', '/mi/datos', { nombre: '', telefono: 'abc', nif: '1', direccion: 'x'.repeat(300) });
  ok('guardar datos inválidos: un mensaje por campo', e === 400 && igual(Object.keys(r.campos).sort(), ['direccion', 'nif', 'nombre', 'telefono']), r);
  [e, r] = await c2.pedir('PUT', '/mi/datos', { nombre: 'Ana López Gil', telefono: '', nif: 'B87654321', direccion: 'C/ Sol 9' });
  ok('guardar datos válidos', e === 200 && r.data.nombre === 'Ana López Gil' && r.data.telefono === null && r.data.nif === 'B87654321', r);
  ok('el nombre nuevo se ve ya en la sesión', (await c2.pedir('GET', '/auth/yo'))[1].data.nombre === 'Ana López Gil');
  [e, r] = await c2.pedir('PUT', '/mi/contrasena', { actual: 'incorrecta-1', nueva: 'otra-clave-2' });
  ok('cambiar contraseña con la actual mal escrita', e === 400 && r.campos.actual, r);
  ok('contraseña nueva débil o igual', (await c2.pedir('PUT', '/mi/contrasena', { actual: 'clave-segura-1', nueva: 'corta' }))[1].campos?.nueva
    && (await c2.pedir('PUT', '/mi/contrasena', { actual: 'clave-segura-1', nueva: 'clave-segura-1' }))[1].campos?.nueva?.includes('distinta'));
  ok('cambiar la contraseña', await c2.estado('PUT', '/mi/contrasena', { actual: 'clave-segura-1', nueva: 'otra-clave-2' }) === 200);
  ok('la antigua ya no entra y la nueva sí', await nuevo().estado('POST', '/auth/login', { correo: 'ana@ejemplo.es', contrasena: 'clave-segura-1' }) === 401
    && await nuevo().estado('POST', '/auth/login', { correo: 'ana@ejemplo.es', contrasena: 'otra-clave-2' }) === 200);

  // Pedidos, solicitudes y documentos de la cuenta
  const ana = nuevo();
  await ana.pedir('POST', '/auth/login', { correo: 'ana@ejemplo.es', contrasena: 'otra-clave-2' });
  const lineaAna = { ...LINEA, nombre: 'Ana López', correo: 'ana@ejemplo.es' };
  const visitantesAntes = await n('SELECT COUNT(*) FROM visitante');
  const pedidoAna = await pedidoDe(ana, [lineaAna, { ...SOCORRO, nombre: 'Ana López', correo: 'ana@ejemplo.es' }],
    { titular: 'Ana López S.L.', domicilio: 'C/ Sol 9', emailfactura: 'facturas@ana.es', nif: 'B87654321' });
  const [anaFila] = await filas('SELECT id, visitante_id FROM cliente WHERE correo = ?', ['ana@ejemplo.es']);
  ok('el pedido de un cliente queda en su cuenta, sin crear otro visitante', await n('SELECT visitante_id FROM pedido WHERE id = ?', [pedidoAna.pedido_id]) === anaFila.visitante_id
    && await n('SELECT COUNT(*) FROM visitante') === visitantesAntes);
  ok('y sus datos de facturación se guardan en su perfil', igual((await filas('SELECT nif, direccion FROM visitante WHERE id = ?', [anaFila.visitante_id]))[0], { nif: 'B87654321', direccion: 'C/ Sol 9' }));
  ok('sin pago aún: Mi área no tiene documentos', igual((await ana.pedir('GET', '/mi/documentos'))[1].data, []));
  await pagar(ana, pedidoAna.pedido_id);
  [e, r] = await ana.pedir('GET', '/mi/documentos');
  ok('tras pagar: su factura en Mi área, con su URL', e === 200 && r.data.length === 1 && r.data[0].tipo === 'factura' && r.data[0].pedido_id === pedidoAna.pedido_id
    && r.data[0].url === `/api/mi/documentos/${r.data[0].id}/pdf` && !('ruta_pdf' in r.data[0]), r);
  const [ed, pdf] = await ana.pedir('GET', r.data[0].url, undefined, { rutaCompleta: true });
  ok('la descarga es un PDF con sus datos', ed === 200 && textoDelPdf(pdf).includes('Ana López S.L.') && textoDelPdf(pdf).includes(r.data[0].numero));
  const [, solicitudes] = await ana.pedir('GET', '/mi/solicitudes');
  ok('Mi área: sus solicitudes, sin datos internos', solicitudes.data.total === 2 && solicitudes.data.items.length === 2
    && solicitudes.data.items.every((s) => !('confirmada_por' in s) && !('fotos' in s) && s.total_fotos === 0 && s.visitante_correo === 'ana@ejemplo.es'), solicitudes);
  ok('con filtros y paginación', (await ana.pedir('GET', '/mi/solicitudes?limite=1&offset=1'))[1].data.items.length === 1
    && (await ana.pedir('GET', '/mi/solicitudes?estado=confirmada'))[1].data.total === 0 && await ana.estado('GET', '/mi/solicitudes?estado=otro') === 400);
  const [, pedidosAna] = await ana.pedir('GET', '/mi/pedidos');
  ok('Mi área: sus pedidos con el total', pedidosAna.data.length === 1 && pedidosAna.data[0].estado === 'pagado' && pedidosAna.data[0].total === pedidoAna.total);
  const sid = (await pendientes(adm)).find((f) => f.pedido_id === pedidoAna.pedido_id && f.tipo_solicitud === 'presupuesto').id;
  await adm.pedir('PATCH', `/admin/solicitudes/${sid}/confirmar`, { fecha_hora: `${enDias(5)}T12:00` });
  const [, despues] = await ana.pedir('GET', '/mi/documentos');
  ok('al confirmarse la cita aparece su documento', despues.data.length === 2 && despues.data.some((d) => d.tipo === 'presupuesto' && d.solicitud_id === sid), despues);
  const cita = despues.data.find((d) => d.tipo === 'presupuesto');
  ok('y se descarga', (await ana.pedir('GET', cita.url, undefined, { rutaCompleta: true }))[0] === 200);

  // Otro cliente no ve nada de Ana
  const beto2 = nuevo();
  await beto2.pedir('POST', '/auth/login', { correo: 'beto@ejemplo.es', contrasena: 'clave-segura-1' });
  ok('otro cliente no ve sus pedidos, facturas ni documentos', igual((await beto2.pedir('GET', '/mi/pedidos'))[1].data.map((p) => p.id), [guest.pedido_id])
    && await beto2.estado('GET', `/pedidos/${pedidoAna.pedido_id}`) === 404 && await beto2.estado('GET', `/pedidos/${pedidoAna.pedido_id}/factura`) === 404
    && await beto2.estado('GET', cita.url, undefined, { rutaCompleta: true }) === 404 && await beto2.estado('POST', '/pagos', { pedido_id: pedidoAna.pedido_id }) === 404);
  ok('sus solicitudes tampoco', (await beto2.pedir('GET', '/mi/solicitudes'))[1].data.items.every((s) => s.pedido_id === guest.pedido_id));
  ok('Ana, desde otro navegador, sí ve su factura por la ruta del pedido', await (async () => {
    const otro = nuevo();
    await otro.pedir('POST', '/auth/login', { correo: 'ana@ejemplo.es', contrasena: 'otra-clave-2' });
    return await otro.estado('GET', `/pedidos/${pedidoAna.pedido_id}/factura`) === 200 && (await otro.pedir('GET', '/pedidos'))[1].data.length === 1;
  })());

  // Chat y contacto con cuenta
  [e, r] = await ana.pedir('POST', '/chat/mensajes', { contenido: 'Hola, soy clienta' });
  ok('un cliente chatea sin escribir su nombre', e === 201 && r.data.mensajes.length === 1, r);
  const conv = await filas('SELECT cliente_id, nombre_visitante FROM conversacion WHERE cliente_id = ?', [anaFila.id]);
  ok('la conversación queda en su cuenta', conv.length === 1 && conv[0].nombre_visitante === 'Ana López Gil', conv);
  const otraVez = nuevo();
  await otraVez.pedir('POST', '/auth/login', { correo: 'ana@ejemplo.es', contrasena: 'otra-clave-2' });
  ok('al entrar desde otro sitio recupera la conversación y sigue en ella', (await otraVez.pedir('GET', '/chat/mensajes'))[1].data.mensajes.length === 1
    && (await otraVez.pedir('POST', '/chat/mensajes', { contenido: 'Otro mensaje' }))[1].data.mensajes.length === 2
    && await n('SELECT COUNT(*) FROM conversacion WHERE cliente_id = ?', [anaFila.id]) === 1);
  ok('el administrador ve a la clienta por su nombre', (await adm.pedir('GET', '/admin/chats'))[1].data.chats.some((x) => x.nombre === 'Ana López Gil'));
  ok('el formulario de contacto de un cliente queda en su cuenta', await ana.estado('POST', '/contacto', { nombre: 'Ana', contacto: 'ana@ejemplo.es', mensaje: 'Una duda', privacidad: true }) === 201
    && await n('SELECT COUNT(*) FROM mensaje_contacto WHERE cliente_id IS NOT NULL') === 1);
  ok('salir cierra la sesión', await ana.estado('POST', '/auth/logout') === 200 && await ana.estado('GET', '/mi/datos') === 401);

  // Frenos
  await arrancar();
  const intentos = [];
  for (let i = 0; i < 10; i += 1) intentos.push(await nuevo().estado('POST', '/auth/login', { correo: 'ana@ejemplo.es', contrasena: `mala-${i}-clave` }));
  ok('10 intentos fallidos seguidos: todos 401', intentos.every((x) => x === 401), intentos);
  const bloqueado = nuevo();
  ok('el siguiente se bloquea, aunque la contraseña sea la buena', await bloqueado.estado('POST', '/auth/login', { correo: 'ana@ejemplo.es', contrasena: 'otra-clave-2' }) === 429);
  await arrancar();
  const conErrores = [];
  for (let i = 0; i < 10; i += 1) conErrores.push(await nuevo().estado('POST', '/auth/registro', {}));
  ok('los registros con errores no gastan cupo', conErrores.every((x) => x === 400), conErrores);
  const registros = [];
  for (let i = 0; i < 6; i += 1) registros.push(await nuevo().estado('POST', '/auth/registro', { ...REGISTRO, correo: `lote${i}@ejemplo.es` }));
  ok('el registro se frena a las 5 cuentas por equipo y hora', igual(registros, [201, 201, 201, 201, 201, 429]), registros);
}

async function arranqueYConfiguracion() {
  seccion('Arranque: base desactualizada, pagos de demostración, puerto y cabeceras');
  await parar();
  await filas('ALTER TABLE solicitud DROP COLUMN contacto_nombre, DROP COLUMN contacto_correo, DROP COLUMN contacto_telefono');
  const intenta = async (extra) => {
    const s = new a.Servidor(BD, extra);
    const arranco = await s.esperar();
    const codigo = s.p.exitCode;
    const texto = s.texto;
    await s.parar();
    return { arranco, codigo, texto };
  };
  let x = await intenta({});
  ok('desarrollo con la base desactualizada: arranca y dice qué importar', x.arranco && x.texto.includes('actualizar_09-12.sql') && x.texto.includes('solicitud.contacto_nombre'), x.texto);
  x = await intenta({ NODE_ENV: 'production', SESION_SECRETO: SECRETO_LARGO });
  ok('producción con la base desactualizada: no arranca', !x.arranco && x.codigo === 1 && x.texto.includes('actualizar_09-12.sql'), x.texto);
  const script = a.guion(path.join(a.RAIZ, 'modelo', 'actualizar_09-12.sql'), BD);
  await filas(script);
  await filas(script);
  ok('actualizar_09-12.sql se puede importar dos veces y devuelve las columnas',
    await n("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'solicitud' AND COLUMN_NAME LIKE 'contacto_%'", [BD]) === 3);
  ok('lo que había guardado sigue ahí', await n('SELECT COUNT(*) FROM solicitud') > 0);
  x = await intenta({});
  ok('con la base al día arranca sin avisos', x.arranco && !x.texto.includes('Aviso'), x.texto);

  // Pagos de demostración en producción
  const https = { 'X-Forwarded-Proto': 'https' };
  const produccion = { NODE_ENV: 'production', SESION_SECRETO: SECRETO_LARGO, PROXY: '1' };
  const probarPago = async (extra) => {
    const s = await arrancar({ ...produccion, ...extra });
    const v = nuevo();
    await v.pedir('POST', '/carrito', LINEA, { extra: https });
    const sesion = { ...https, Cookie: v.cabeceras.get('set-cookie').split(';')[0] };
    const [, pedido] = await nuevo().pedir('POST', '/pedidos', FACTURA, { extra: sesion });
    const w = nuevo();
    const [e, r] = await w.pedir('POST', '/pagos', { pedido_id: pedido.data.pedido_id, importe: pedido.data.total }, { extra: sesion });
    return { s, e, r };
  };
  let p = await probarPago({});
  ok('producción sin PASARELA_DEMO: el pago da 501', p.e === 501 && !p.s.texto.includes('PASARELA_DEMO'), p.r);
  p = await probarPago({ PASARELA_DEMO: 'si' });
  ok('producción con PASARELA_DEMO=si: el pago simulado funciona y el arranque avisa', p.e === 201 && p.r.data.numero_operacion.startsWith('SIM-') && p.s.texto.includes('PASARELA_DEMO=si'), [p.e, p.r, p.s.texto]);
  p = await probarPago({ PASARELA_DEMO: 'si', PASARELA: 'redsys' });
  ok('con otra pasarela, PASARELA_DEMO no vale', p.e === 501, p.r);

  // Correo en producción: el arranque avisa si no se va a enviar nada
  const avisoDeCorreo = (texto) => texto.split(/\r?\n/).filter((l) => l.startsWith('Aviso: el correo'));
  let sc = await arrancar({ ...produccion });
  ok('producción con el correo desactivado: el arranque lo avisa y explica cómo activarlo',
    avisoDeCorreo(sc.texto).length === 1 && avisoDeCorreo(sc.texto)[0].includes('«desactivado»') && avisoDeCorreo(sc.texto)[0].includes('CORREO_MODO=smtp'), sc.texto);
  sc = await arrancar({ ...produccion, CORREO_MODO: 'archivo', CORREO_DE: 'web@monfergra.test' });
  ok('producción con el correo en modo archivo: también avisa de que no se envía', avisoDeCorreo(sc.texto).length === 1 && avisoDeCorreo(sc.texto)[0].includes('«archivo»'), sc.texto);
  sc = await arrancar({ ...produccion, CORREO_MODO: 'smtp', SMTP_HOST: '127.0.0.1', CORREO_DE: 'web@monfergra.test' });
  ok('producción con SMTP configurado: ningún aviso de correo', avisoDeCorreo(sc.texto).length === 0, sc.texto);
  sc = await arrancar({ CORREO_MODO: 'archivo', CORREO_DE: 'web@monfergra.test' });
  ok('en desarrollo el correo desactivado o en archivo no avisa', avisoDeCorreo(sc.texto).length === 0, sc.texto);

  // Puerto y cabeceras
  let s = await arrancar({ PUERTO: '', PORT: String(a.PUERTO) });
  const c = nuevo();
  ok('sin PUERTO usa PORT (lo que da el hosting)', await c.estado('GET', '/salud') === 200 && s.texto.includes(`localhost:${a.PUERTO}`), s.texto);
  const csp = (await c.pedir('GET', '/servicios'), c.cabeceras.get('content-security-policy') || '');
  ok('política de contenido estricta: solo este servidor, sin objetos ni marcos ajenos',
    csp.includes("default-src 'self'") && csp.includes("object-src 'none'") && csp.includes("frame-ancestors 'self'") && !csp.includes('unsafe'), csp);
  await c.pedir('GET', '/', undefined, { rutaCompleta: true });
  ok('la misma política llega con la vista', (c.cabeceras.get('content-security-policy') || '') === csp);
  ok('en desarrollo no hay HSTS', !c.cabeceras.get('strict-transport-security'));
  s = await arrancar({ ...produccion });
  await nuevo().pedir('GET', '/servicios', undefined, { extra: https });
  const h = nuevo();
  await h.pedir('GET', '/servicios', undefined, { extra: https });
  ok('en producción y por HTTPS hay HSTS', /max-age=\d+/.test(h.cabeceras.get('strict-transport-security') || ''));
  const sinHttps = nuevo();
  await sinHttps.pedir('GET', '/servicios');
  ok('y por HTTP no', !sinHttps.cabeceras.get('strict-transport-security'));
}

module.exports = async function bateriaDeCuentasYDocumentos() {
  const subidasDelRepositorio = path.join(a.CONTROLADOR, 'subidas');
  const antes = a.contenido(subidasDelRepositorio);
  await a.crearBase(BD);
  try {
    consultas = await a.conectar({ database: BD, multipleStatements: true });
    for (const parte of [contactoYVariosPedidos, documentosYCorreo, sinCorreo, enviosPorSmtp, herramientaProbarCorreo,
      documentosLargos, cuentasDeCliente, arranqueYConfiguracion]) {
      try { await parte(); } catch (e) { ok(`no se ha podido completar «${parte.name}»`, false, e.stack); }
    }
  } finally {
    await parar();
    ok('las pruebas no han tocado controlador/subidas', igual(a.contenido(subidasDelRepositorio), antes));
    if (consultas) await consultas.end();
    await a.borrarBase(BD);
  }
};
