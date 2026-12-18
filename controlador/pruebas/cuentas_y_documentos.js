// Batería de lo añadido el 09/12: contacto por solicitud, varios pedidos por sesión, facturas y citas en PDF,
// correo, cuentas de cliente, rechazar/completar, suma del histórico de pagos y comprobaciones de arranque.
// Desde el 14/12, también los datos de facturación de cada pedido y las fechas de aceptación (C4 e I4) y la
// migración de la base con migrar_a_v2.sql.
// Usa una base temporal, una carpeta de subidas temporal y un servidor SMTP falso en este mismo proceso.
// PRUEBAS_PARTES=facturacionEnElPedido,arranqueYConfiguracion pasa solo esas partes (lo usa pruebas/mutaciones.js).
// La migración usa una segunda base temporal con datos v1.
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
  const { leerWin1252 } = require('./win1252');
  return [...t.matchAll(/<([0-9a-f]*)> Tj/g)].map((m) => leerWin1252(Buffer.from(m[1], 'hex'))).join('\n');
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

// Espera a que aparezca un correo que cumpla la condición (los avisos de rechazo se envían después de responder)
async function esperarCorreo(condicion, ms = 5000) {
  const limite = Date.now() + ms;
  for (;;) {
    const encontrado = correos().find(condicion);
    if (encontrado || Date.now() > limite) return encontrado;
    await new Promise((r) => setTimeout(r, 50));
  }
}

// ---------- servidor SMTP falso (solo para las pruebas) ----------
function servidorSmtp({ ofrece = [], rechazarRcpt = false, mudo = false, pausa } = {}) {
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
          if (linea === '.') {
            enDatos = false;
            recibido.mensajes.push(datos.join('\r\n'));
            datos = [];
            const aceptar = () => socket.write('250 2.0.0 aceptado\r\n');
            if (pausa) pausa.then(aceptar); else aceptar();
          }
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
    && texto.includes('C/ Mar 3, Aguadulce') && texto.includes('Total (IVA incluido): 100,00 €'), texto);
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
  const aviso2 = await esperarCorreo((c) => c.asunto === `Solicitud nº ${rechazable.id} rechazada`);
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
    && textoP2.includes(`Total (IVA incluido): ${Number(queda).toFixed(2).replace('.', ',')} €`), textoP2);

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

  // Sin servidor web, el transporte no abre la base. Un fallo del registro no cambia el resultado.
  falso = await servidorSmtp();
  const entorno = { CORREO_MODO: 'smtp', SMTP_HOST: '127.0.0.1', SMTP_PUERTO: String(falso.puerto),
    SMTP_SEGURO: 'false', SMTP_USUARIO: '', SMTP_CLAVE: '', CORREO_DE: 'web@monfergra.test' };
  const originales = Object.entries(entorno).map(([k]) => [k, process.env[k]]);
  const anotados = [];
  const salida = console.error, errores = [];
  try {
    Object.assign(process.env, entorno);
    console.error = (...args) => errores.push(args.join(' '));
    correo.alEnviar(async (dato) => {
      anotados.push(dato);
      if (anotados.length === 1) throw new Error('registro de prueba no disponible');
    });
    const resultado = await correo.enviar({ para: ['a@b.es', 'c@d.es'], asunto: 'Prueba', texto: 'Hola' });
    ok('aunque falle el registro, el envío devuelve éxito y se intenta anotar cada destinatario',
      igual(resultado, { enviado: true, modo: 'smtp' }) && falso.recibido.mensajes.length === 1
      && igual(anotados.map((r) => [r.tipo, r.destinatario]), [['otro','a@b.es'], ['otro','c@d.es']])
      && errores.some((t) => t.includes('registro de prueba no disponible')));
    ok('enviar por sí solo no carga la conexión', !require.cache[require.resolve('../modelos/conexion')]);
  } finally {
    console.error = salida;
    correo.alEnviar(null);
    for (const [k,v] of originales) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    await falso.cerrar();
  }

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
  ok('el fallo SMTP queda registrado con motivo', await a.hasta(async () => await n(
    "SELECT COUNT(*) FROM correo_enviado WHERE pedido_id = ? AND tipo = 'justificante' AND modo = 'smtp' AND enviado = 0 AND LENGTH(motivo) > 0", [pid3]) === 1));

  // El documento desaparece entre DATA y la confirmación del SMTP. Forzamos la carrera de M15.
  let aceptar;
  const pausa = new Promise((resolver) => { aceptar = resolver; });
  falso = await servidorSmtp({ pausa });
  try {
    const s = await arrancar({ CORREO_MODO: 'smtp', SMTP_HOST: '127.0.0.1', SMTP_PUERTO: String(falso.puerto),
      SMTP_SEGURO: 'false', CORREO_DE: 'web@monfergra.test' });
    const invitado = nuevo();
    const id = (await pedidoDe(invitado, [LINEA], { ...FACTURA, emailfactura: 'origen@ejemplo.es' })).pedido_id;
    const pago = pagar(invitado, id);
    const recibido = await a.hasta(() => falso.recibido.mensajes.length === 1);
    const borrado = await filas('DELETE FROM documento WHERE pedido_id = ?', [id]);
    aceptar();
    ok('un documento borrado durante el envío no impide registrar el correo',
      (await pago)[0] === 201 && recibido && borrado.affectedRows === 1 && await a.hasta(async () => await n(
        `SELECT COUNT(*) FROM correo_enviado WHERE tipo='justificante' AND destinatario='origen@ejemplo.es'
         AND pedido_id IS NULL AND solicitud_id IS NULL AND documento_id IS NULL AND enviado=1 AND modo='smtp'`) === 1)
      && !s.texto.includes('ER_NO_REFERENCED_ROW_2'), s.texto);
  } finally { aceptar(); await falso.cerrar(); }
}

// Ejecuta una herramienta de herramientas/ sin bloquear este proceso (el servidor SMTP falso vive aquí)
function ejecutarHerramienta(archivo, argumentos, entornoDelProceso, entrada = '') {
  return new Promise((resolver) => {
    const p = spawn(process.execPath, [archivo, ...argumentos], { cwd: a.CONTROLADOR, env: entornoDelProceso });
    p.stdin.end(entrada);
    let salida = '';
    for (const flujo of [p.stdout, p.stderr]) flujo.setEncoding('utf8').on('data', (t) => { salida += t; });
    const reloj = setTimeout(() => p.kill(), 30000);
    p.on('close', (codigo) => { clearTimeout(reloj); resolver({ codigo, salida }); });
  });
}

async function correoAdministrador() {
  seccion('Correo del administrador en el alta y en /auth/yo');
  await arrancar();
  const usuario = 'gestion', correo = "o'neal@ejemplo.es";
  const clave = () => require('crypto').randomBytes(18).toString('hex');
  const crear = (pass, ...args) => ejecutarHerramienta('herramientas/crear_admin.js', args, a.entorno(BD),
    [usuario, pass, pass, ''].join('\n'));
  const guardado = async () => (await filas('SELECT correo FROM administrador WHERE usuario = ?', [usuario]))[0]?.correo;
  const primera = clave();
  const alta = await crear(primera, '--correo', correo);
  const adm = nuevo();
  await adm.pedir('POST', '/auth/admin/login', { usuario, contrasena: primera });
  const [estado, yo] = await adm.pedir('GET', '/auth/yo');
  ok('crear-admin --correo guarda el correo y /auth/yo lo devuelve al administrador',
    alta.codigo === 0 && await guardado() === correo && estado === 200 && yo.data?.correo === correo, yo);
  const sinCorreo = async (c) => {
    const [codigo, cuerpo] = await c.pedir('GET', '/auth/yo');
    // La serialización incluye las claves y los valores de todos los niveles.
    return codigo === 401 && !/correo/i.test(JSON.stringify(cuerpo)) && !JSON.stringify(cuerpo).includes(correo);
  };
  ok('/auth/yo sin sesión da 401 sin correo', await sinCorreo(nuevo()));
  ok('/auth/yo tras salir del panel da 401 sin correo',
    await adm.estado('POST', '/auth/logout') === 200 && await sinCorreo(adm));
  const [sin, respuesta] = await (await admin()).pedir('GET', '/auth/yo');
  ok('el administrador sin correo recibe correo: null', sin === 200 && respuesta.data?.correo === null, respuesta);

  const cliente = nuevo();
  const [, registro] = await cliente.pedir('POST', '/auth/registro',
    { nombre: 'Elena', correo: 'elena@ejemplo.es', contrasena: primera + 'a1', privacidad: true });
  // Forzamos que exista un administrador con el mismo id que el cliente.
  await filas(`INSERT INTO administrador (id, usuario, contrasena_hash, correo)
    SELECT ?, 'coincidente', contrasena_hash, ? FROM administrador WHERE usuario = ?
    ON DUPLICATE KEY UPDATE correo = ?`, [registro.data.id, 'coincidente@ejemplo.es', usuario, 'coincidente@ejemplo.es']);
  const [codigo, cuenta] = await cliente.pedir('GET', '/auth/yo');
  ok('/auth/yo del cliente no incluye el correo de un administrador con el mismo id',
    codigo === 200 && cuenta.data?.rol === 'cliente' && !('correo' in cuenta.data), cuenta);

  const segunda = clave();
  const cambio = await crear(segunda);
  ok('cambiar solo la contraseña conserva el correo', cambio.codigo === 0 && await guardado() === correo
    && await nuevo().estado('POST', '/auth/admin/login', { usuario, contrasena: segunda }) === 200);
  const invalido = await crear(clave(), '--correo', 'sin-dominio@');
  ok('crear-admin rechaza un correo no válido', invalido.codigo !== 0 && /correo/i.test(invalido.salida)
    && await guardado() === correo);
  const emitir = async (direccion) => {
    const sql = await crear(clave(), '--sql', '--correo', direccion);
    const sentencias = sql.salida.split(/\r?\n/).filter((l) => /^(UPDATE administrador SET|INSERT INTO administrador )/.test(l));
    const escapado = "'" + direccion.replaceAll("'", "''") + "'";
    ok('--sql --correo incluye el correo escapado en el alta y lo actualiza si ya existe',
      sql.codigo === 0 && sentencias.length === 2 && sentencias.every((l) => l.includes(escapado)));
    for (const sentencia of sentencias) await filas(sentencia);
  };
  await filas('DELETE FROM administrador WHERE usuario = ?', [usuario]);
  await emitir(correo);
  ok('el SQL de alta se importa y conserva el apóstrofo', await guardado() === correo);
  await emitir("d'iaz@ejemplo.es");
  ok('el SQL actualiza el correo sin duplicar la cuenta', await guardado() === "d'iaz@ejemplo.es"
    && await n('SELECT COUNT(*) FROM administrador WHERE usuario = ?', [usuario]) === 1);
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
  ok('el lector de PDF de las pruebas convierte 0x80 en € y 0x93/0x94 en comillas, en cualquier versión de Node',
    textoDelPdf(Buffer.from('<809394> Tj')) === '€“”');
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
  ok('el total suma todas las líneas', texto.includes('Total (IVA incluido): 3000,00 €'));
  ok('una palabra interminable se parte en vez de salirse de la página', estructuraValida(largo) && texto.includes('Ñandú Ñ'));
  ok('un pedido que no es simulado no lleva el aviso', !texto.includes('Pago simulado'));
  const unaLinea = { ...base, pago: { ...base.pago, importe: '50.00' }, solicitudes: lineas.slice(0, 1) };
  const unica = justificante(unaLinea);
  ok('con una sola línea cabe en una página', paginasDelPdf(unica) === 1 && textoDelPdf(unica).includes('Total (IVA incluido): 50,00 €'));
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
  ok('el pedido sin cuenta guarda su teléfono y no tiene dueño',
    await n('SELECT COUNT(*) FROM pedido WHERE id = ? AND cliente_id IS NULL AND telefono = ?', [guest.pedido_id, LINEA.telefono]) === 1);
  await v.pedir('POST', '/chat/mensajes', { nombre: 'Beto', contenido: 'Hola, ¿venís por Aguadulce?' });
  [e, r] = await v.pedir('POST', '/auth/registro', { ...REGISTRO, nombre: 'Beto Ríos', correo: 'beto@ejemplo.es' });
  const beto = await filas('SELECT * FROM cliente WHERE correo = ?', ['beto@ejemplo.es']);
  ok('al registrarse, su pedido anterior pasa a la cuenta', e === 201 && await n('SELECT cliente_id FROM pedido WHERE id = ?', [guest.pedido_id]) === beto[0].id);
  ok('el perfil aprovecha el NIF y la dirección del pedido sin cambiar su factura',
    igual((await filas('SELECT nif, direccion FROM cliente WHERE id = ?', [beto[0].id]))[0], { nif: 'B12345678', direccion: 'C/ Luna 5' })
    && await n("SELECT COUNT(*) FROM pedido WHERE id = ? AND factura_nombre = 'Beto Ríos' AND factura_nif = 'B12345678' AND factura_direccion = 'C/ Luna 5'", [guest.pedido_id]) === 1);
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
  ok('Mi área: sus datos, sin identificadores', e === 200 && igual(Object.keys(r.data).sort(), ['correo', 'direccion', 'fecha_alta', 'nif', 'nombre', 'persona_contacto', 'telefono'])
    && r.data.correo === 'ana@ejemplo.es' && r.data.persona_contacto === null, r);
  const guardarContacto = persona_contacto => c2.pedir('PUT', '/mi/datos', { nombre: 'Ana López', persona_contacto });
  for (const [valor, aviso] of [['a'.repeat(101), 'Máximo 100 caracteres.'], [{}, 'Escribe el nombre de la persona de contacto.']]) {
    const [codigo, respuesta] = await guardarContacto(valor);
    ok('persona de contacto inválida: ' + aviso, codigo === 400 && respuesta.campos?.persona_contacto === aviso, respuesta);
  }
  [e, r] = await guardarContacto('a'.repeat(100));
  ok('se aceptan 100 caracteres de contacto', e === 200 && r.data.persona_contacto === 'a'.repeat(100), r);
  [e, r] = await guardarContacto('  Ana López  ');
  ok('el PUT y la lectura posterior dan el contacto sin espacios exteriores', e === 200 && r.data.persona_contacto === 'Ana López'
    && (await c2.pedir('GET', '/mi/datos'))[1].data.persona_contacto === 'Ana López', r);
  [e, r] = await guardarContacto('');
  ok('vaciar el contacto lo deja a NULL', e === 200 && r.data.persona_contacto === null
    && (await c2.pedir('GET', '/mi/datos'))[1].data.persona_contacto === null, r);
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
  const clientesAntes = await n('SELECT COUNT(*) FROM cliente');
  const pedidoAna = await pedidoDe(ana, [lineaAna, { ...SOCORRO, nombre: 'Ana López', correo: 'ana@ejemplo.es' }],
    { titular: 'Ana López S.L.', domicilio: 'C/ Sol 9', emailfactura: 'facturas@ana.es', nif: 'B87654321' });
  const [anaFila] = await filas('SELECT id FROM cliente WHERE correo = ?', ['ana@ejemplo.es']);
  ok('el pedido de un cliente queda en su cuenta, sin crear otro cliente', await n('SELECT cliente_id FROM pedido WHERE id = ?', [pedidoAna.pedido_id]) === anaFila.id
    && await n('SELECT COUNT(*) FROM cliente') === clientesAntes);
  ok('sus datos de facturación quedan en el pedido', igual((await filas('SELECT factura_nombre, factura_correo, factura_nif, factura_direccion FROM pedido WHERE id = ?', [pedidoAna.pedido_id]))[0],
    { factura_nombre: 'Ana López S.L.', factura_correo: 'facturas@ana.es', factura_nif: 'B87654321', factura_direccion: 'C/ Sol 9' }));
  ok('sin pago aún: Mi área no tiene documentos', igual((await ana.pedir('GET', '/mi/documentos'))[1].data, []));
  await pagar(ana, pedidoAna.pedido_id);
  [e, r] = await ana.pedir('GET', '/mi/documentos');
  ok('tras pagar: su factura en Mi área, con su URL', e === 200 && r.data.length === 1 && r.data[0].tipo === 'factura' && r.data[0].pedido_id === pedidoAna.pedido_id
    && r.data[0].url === `/api/mi/documentos/${r.data[0].id}/pdf` && !('ruta_pdf' in r.data[0]), r);
  ok('el justificante incluye los dos servicios en orden', igual(r.data[0].servicios, ['Piscinas', 'Socorrismo']), r);
  const [ed, pdf] = await ana.pedir('GET', r.data[0].url, undefined, { rutaCompleta: true });
  ok('la descarga es un PDF con sus datos', ed === 200 && textoDelPdf(pdf).includes('Ana López S.L.') && textoDelPdf(pdf).includes(r.data[0].numero));
  const [, solicitudes] = await ana.pedir('GET', '/mi/solicitudes');
  ok('Mi área: sus solicitudes, sin datos internos', solicitudes.data.total === 2 && solicitudes.data.items.length === 2
    && solicitudes.data.items.every((s) => !('confirmada_por' in s) && !('fotos' in s) && s.total_fotos === 0 && s.visitante_correo === 'ana@ejemplo.es'), solicitudes);
  ok('con filtros y paginación', (await ana.pedir('GET', '/mi/solicitudes?limite=1&offset=1'))[1].data.items.length === 1
    && (await ana.pedir('GET', '/mi/solicitudes?estado=confirmada'))[1].data.total === 0 && await ana.estado('GET', '/mi/solicitudes?estado=otro') === 400);
  const dia = enDias(-1);
  await filas(`UPDATE solicitud SET fecha_solicitud = CASE WHEN servicio_id = 2 THEN ? ELSE ? END WHERE pedido_id = ?`,
    [dia + ' 00:00:00', dia + ' 23:59:59', pedidoAna.pedido_id]);
  const filtrar = async (cliente, filtros) => (await cliente.pedir('GET', '/mi/solicitudes?' + filtros))[1].data;
  const rango = 'desde=' + dia + '&hasta=' + dia;
  const extremos = await filtrar(ana, rango);
  ok('incluye ambos extremos del día, ordenados del último al primero', extremos.total === 2 &&
    igual(extremos.items.map(s => s.servicio_id), [3, 2]), extremos);
  ok('excluye las fechas fuera del intervalo', (await filtrar(ana, 'desde=' + enDias(0))).total === 0 &&
    (await filtrar(ana, 'hasta=' + enDias(-2))).total === 0);
  const pagina = await filtrar(ana, rango + '&estado=pendiente&limite=1&offset=1');
  ok('el total filtrado no se recorta al paginar', pagina.total === 2 && pagina.items.length === 1 && pagina.items[0].servicio_id === 2, pagina);
  const piscina = await filtrar(ana, rango + '&servicio=2&estado=pendiente&limite=1');
  ok('servicio, fechas y estado juntos', piscina.total === 1 && piscina.items[0].servicio_id === 2 &&
    (await filtrar(ana, rango + '&servicio=2&estado=confirmada')).total === 0, piscina);
  ok('un servicio inexistente devuelve cero', (await filtrar(ana, 'servicio=999999')).total === 0);
  ok('Beto no ve el socorrismo de Ana al filtrar', (await filtrar(otroNavegador, rango + '&servicio=3')).total === 0);
  for (const [filtro, campo] of [['servicio=abc', 'servicio'], ['desde=2026-02-30', 'desde'],
    ['hasta=2026-13-01', 'hasta'], ['desde=2026-12-02&hasta=2026-12-01', 'hasta']]) {
    const [codigo, respuesta] = await ana.pedir('GET', '/mi/solicitudes?' + filtro);
    ok('filtro no válido: ' + filtro, codigo === 400 && Boolean(respuesta.campos?.[campo]), respuesta);
  }
  const [, pedidosAna] = await ana.pedir('GET', '/mi/pedidos');
  ok('Mi área: sus pedidos con el total', pedidosAna.data.length === 1 && pedidosAna.data[0].estado === 'pagado' && pedidosAna.data[0].total === pedidoAna.total);
  const sid = (await pendientes(adm)).find((f) => f.pedido_id === pedidoAna.pedido_id && f.tipo_solicitud === 'presupuesto').id;
  await adm.pedir('PATCH', `/admin/solicitudes/${sid}/confirmar`, { fecha_hora: `${enDias(5)}T12:00` });
  const [, despues] = await ana.pedir('GET', '/mi/documentos');
  ok('al confirmarse la cita aparece su documento', despues.data.length === 2 && despues.data.some((d) => d.tipo === 'presupuesto' && d.solicitud_id === sid), despues);
  const cita = despues.data.find((d) => d.tipo === 'presupuesto');
  ok('la cita solo trae su servicio y ningún documento revela la ruta', igual(cita.servicios, ['Piscinas']) &&
    despues.data.every(d => !('ruta_pdf' in d)), despues);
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

  // Dos reservas del mismo servicio y una de otro que se rechaza antes del cobro.
  const parcial = await pedidoDe(ana, [lineaAna, { ...lineaAna, localidad: 'Aguadulce' }, SOCORRO]);
  const sinCobrar = (await pendientes(adm)).find(s => s.pedido_id === parcial.pedido_id && s.servicio_id === 3);
  ok('se rechaza socorrismo antes de pagar', await adm.estado('PATCH', `/admin/solicitudes/${sinCobrar.id}/rechazar`) === 200);
  await pagar(ana, parcial.pedido_id);
  const justificante = (await ana.pedir('GET', '/mi/documentos'))[1].data.find(d => d.pedido_id === parcial.pedido_id);
  ok('el justificante no repite Piscinas ni incluye lo no cobrado', igual(justificante?.servicios, ['Piscinas']), justificante);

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

// C4: cada pedido guarda sus datos de facturación; ni el registro ni pedir para otro cambian los de otro pedido
// ni el perfil del cliente. I4: queda la fecha en que se aceptaron la privacidad y las condiciones.
async function facturacionEnElPedido() {
  seccion('Datos de facturación en cada pedido y fechas de aceptación (C4 e I4)');
  await arrancar({ CORREO_MODO: 'archivo', CORREO_DE: 'web@monfergra.test', CORREO_AVISOS: 'equipo@monfergra.test' });
  const adm = await admin();
  const archivosDeCorreo = () => (fs.existsSync(carpetaDeCorreos()) ? fs.readdirSync(carpetaDeCorreos()) : []);
  const correosDesde = (antes) => archivosDeCorreo().filter((f) => !antes.has(f))
    .map((f) => leerEml(fs.readFileSync(path.join(carpetaDeCorreos(), f), 'utf8')));
  const registro = (nombre, correo) => ({ nombre, correo, telefono: '600333444', contrasena: 'clave-segura-1', privacidad: true });
  const pdfDe = async (c, pid) => textoDelPdf((await c.pedir('GET', `/pedidos/${pid}/factura`))[1]);

  // 1. Invitado que pide para una comunidad y después se registra con su propio nombre
  const v = nuevo();
  const dunas = { titular: 'Comunidad Las Dunas', domicilio: 'Av. de las Dunas 4', emailfactura: 'presidente@dunas.es', nif: 'H04111222' };
  const pid = (await pedidoDe(v, [LINEA], dunas)).pedido_id;
  let [e, r] = await v.pedir('POST', '/auth/registro', registro('Juana Pérez', 'juana@ejemplo.es'));
  const juana = (await filas('SELECT id FROM cliente WHERE correo = ?', ['juana@ejemplo.es']))[0];
  ok('se registra y el pedido pasa a su cuenta', e === 201 && Boolean(juana)
    && await n('SELECT cliente_id FROM pedido WHERE id = ?', [pid]) === juana.id, r);
  const antes = new Set(archivosDeCorreo());
  [e, r] = await pagar(v, pid);
  ok('paga el pedido', e === 201 && r.data.estado === 'aceptado', r);
  const texto = await pdfDe(v, pid);
  ok('el justificante sale a nombre de la comunidad, con su NIF, domicilio y correo, no a nombre de la cuenta',
    ['Comunidad Las Dunas', 'H04111222', 'Av. de las Dunas 4', 'presidente@dunas.es'].every((x) => texto.includes(x))
    && !texto.includes('Juana') && !texto.includes('juana@ejemplo.es'), texto);
  await a.hasta(() => correosDesde(antes).length >= 2);
  const nuevos = correosDesde(antes);
  const justificante = nuevos.find((c) => c.asunto.startsWith('Justificante de pago'));
  ok('el correo con el justificante va a la comunidad, no a la cuenta', justificante?.para === 'presidente@dunas.es'
    && justificante.texto.includes('Hola Comunidad Las Dunas') && !nuevos.some((c) => (c.para || '').includes('juana@ejemplo.es')),
    nuevos.map((c) => [c.para, c.asunto]));
  ok('el aviso al equipo nombra a la comunidad', nuevos.some((c) => c.para === 'equipo@monfergra.test' && c.texto.includes('Comunidad Las Dunas')),
    nuevos.map((c) => [c.para, c.texto]));

  // 2. Cliente con su perfil completo que pide para otra comunidad, sin NIF
  const c = nuevo();
  await c.pedir('POST', '/auth/registro', registro('Pedro Gil', 'pedro@ejemplo.es'));
  await c.pedir('PUT', '/mi/datos', { nombre: 'Pedro Gil', telefono: '600444555', nif: 'B11111111', direccion: 'Mi casa 1' });
  const perfilAntes = (await c.pedir('GET', '/mi/datos'))[1].data;
  const pinos = { titular: 'Comunidad Los Pinos', domicilio: 'C/ Pinos 2', emailfactura: 'pinos@comunidad.es' };
  const pidPinos = (await pedidoDe(c, [{ ...LINEA, nombre: 'Pedro Gil', correo: 'pedro@ejemplo.es' }], pinos)).pedido_id;
  const perfilDespues = (await c.pedir('GET', '/mi/datos'))[1].data;
  ok('pedir para otra comunidad no cambia el perfil del cliente', igual(perfilDespues, perfilAntes)
    && perfilDespues.nif === 'B11111111' && perfilDespues.direccion === 'Mi casa 1' && perfilDespues.correo === 'pedro@ejemplo.es',
    [perfilAntes, perfilDespues]);
  ok('el pedido guarda sus propios datos de facturación', igual((await filas(
    'SELECT factura_nombre, factura_correo, factura_nif, factura_direccion FROM pedido WHERE id = ?', [pidPinos]))[0],
    { factura_nombre: 'Comunidad Los Pinos', factura_correo: 'pinos@comunidad.es', factura_nif: null, factura_direccion: 'C/ Pinos 2' }));
  await pagar(c, pidPinos);
  const textoPinos = await pdfDe(c, pidPinos);
  ok('su justificante lleva los datos del pedido, sin el NIF ni la dirección del perfil', textoPinos.includes('Comunidad Los Pinos')
    && textoPinos.includes('C/ Pinos 2') && !textoPinos.includes('B11111111') && !textoPinos.includes('Mi casa 1'), textoPinos);

  // 3. Panel: reproducimos el contacto que materializa la migración si no había contacto propio.
  const [sol] = await filas('SELECT id FROM solicitud WHERE pedido_id = ?', [pidPinos]);
  await filas(`UPDATE solicitud s JOIN pedido p ON p.id = s.pedido_id SET s.contacto_nombre = p.factura_nombre,
    s.contacto_correo = p.factura_correo WHERE s.id = ?`, [sol.id]);
  const vieja = (await pendientes(adm)).find((f) => f.id === sol.id);
  ok('una solicitud sin contacto propio enseña el titular y el correo del pedido, no los del perfil',
    vieja?.visitante_nombre === 'Comunidad Los Pinos' && vieja.visitante_correo === 'pinos@comunidad.es', vieja);
  const halladas = (await adm.pedir('GET', `/admin/solicitudes?estado=pendiente&q=${encodeURIComponent('Los Pinos')}`))[1].data;
  ok('el buscador del panel la encuentra por el titular del pedido', halladas.some((f) => f.id === sol.id), halladas);
  const [, pagos] = await adm.pedir('GET', `/admin/historicos/pagos?q=${encodeURIComponent('Los Pinos')}`);
  ok('el histórico de pagos enseña y busca el titular del pedido', pagos.data.items.length === 1
    && pagos.data.items[0].pedido_id === pidPinos && pagos.data.items[0].visitante_nombre === 'Comunidad Los Pinos'
    && pagos.data.items[0].visitante_correo === 'pinos@comunidad.es', pagos.data);
  ok('y no la encuentra por el nombre del perfil', (await adm.pedir('GET', `/admin/historicos/pagos?q=${encodeURIComponent('Pedro Gil')}`))[1].data.items.length === 0);

  // 4. I4: fechas de aceptación
  const reciente = (columna, tabla, id) => n(
    `SELECT COUNT(*) FROM ${tabla} WHERE id = ? AND ${columna} IS NOT NULL AND ABS(TIMESTAMPDIFF(SECOND, ${columna}, NOW())) < 300`, [id]);
  ok('contacto: guarda cuándo se aceptó la privacidad', await nuevo().estado('POST', '/contacto',
    { nombre: 'Eva', contacto: 'eva@ejemplo.es', mensaje: 'Hola', privacidad: true }) === 201
    && await reciente('fecha_acepta_privacidad', 'mensaje_contacto', await n('SELECT MAX(id) FROM mensaje_contacto')) === 1);
  ok('registro: guarda cuándo se aceptó la privacidad',
    await reciente('fecha_acepta_privacidad', 'cliente', await n('SELECT id FROM cliente WHERE correo = ?', ['pedro@ejemplo.es'])) === 1);
  ok('pedido: guarda cuándo se aceptaron las condiciones', await reciente('fecha_acepta_condiciones', 'pedido', pidPinos) === 1);
  const visitante = nuevo();
  for (const linea of [LINEA, SOCORRO]) {
    const [codigo, respuesta] = await visitante.pedir('POST', '/carrito', linea);
    if (codigo !== 201) throw new Error(`no se añade la línea: ${codigo} ${respuesta.error}`);
  }
  // DATETIME guarda segundos enteros. Separar las dos acciones permite distinguir sus fechas.
  await new Promise((resolver) => setTimeout(resolver, 1200));
  const [estado, pedido] = await visitante.pedir('POST', '/pedidos', { ...FACTURA, condiciones: true });
  if (estado !== 201) throw new Error(`no se crea el pedido: ${estado} ${pedido.error}`);
  const solicitudes = await filas(
    `SELECT s.id, s.fecha_acepta_privacidad < p.fecha_acepta_condiciones AS antes FROM solicitud s
     JOIN pedido p ON p.id = s.pedido_id WHERE s.pedido_id = ?`, [pedido.data.pedido_id]);
  ok('las dos solicitudes guardan una aceptación reciente y estrictamente anterior al pedido',
    solicitudes.length === 2 && solicitudes.every((s) => Number(s.antes) === 1)
    && (await Promise.all(solicitudes.map((s) => reciente('fecha_acepta_privacidad', 'solicitud', s.id)))).every((x) => x === 1), solicitudes);
  ok('la hora de aceptación no sale en el carrito', await (async () => {
    const x = nuevo();
    const [, linea] = await x.pedir('POST', '/carrito', LINEA);
    const [, carrito] = await x.pedir('GET', '/carrito');
    return !('privacidad_ms' in linea.data) && carrito.data.lineas.every((l) => !('privacidad_ms' in l));
  })());
}

// Se importa el SQL publicado, sin sustituir el nombre de la base dentro de la migración.
async function probarMigracion(intenta) {
  const bd = a.nombreDeBase('migracion');
  const db = await a.conectar({ multipleStatements: true, dateStrings: true });
  const sql = async (q, args) => (await db.query(q, args))[0];
  let creada = false, s;
  try {
    await sql(`CREATE DATABASE ${bd} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    creada = true;
    await sql(a.guion(path.join(__dirname, 'v1', 'monfergra.sql'), bd));
    await sql(a.guion(path.join(a.RAIZ, 'modelo', 'sesiones.sql'), bd));
    await sql(a.guion(path.join(__dirname, 'v1', 'semilla_local.sql'), bd));
    const hash = require('bcryptjs').hashSync(a.claveDeAdmin(), 10);
    await sql("SET time_zone = IF(CONVERT_TZ('2026-07-01 12:00:00', 'Europe/Madrid', '+00:00') IS NULL, '+01:00', 'Europe/Madrid')");
    await sql("INSERT INTO administrador (usuario, correo, contrasena_hash) VALUES ('admin', 'admin@ejemplo.es', ?)", [hash]);
    await sql("INSERT INTO visitante (nombre, correo, nif, direccion, telefono) VALUES ('Pedro Gil','pedro@ejemplo.es','B11111111','Mi casa 1','600111222')");
    await sql("INSERT INTO cliente (visitante_id, nombre, correo, contrasena_hash) VALUES (1,'Pedro Gil','pedro@ejemplo.es',?)", [hash]);
    await sql(`INSERT INTO pedido (visitante_id, estado, factura_nombre, factura_correo, factura_nif, factura_direccion)
      VALUES (1,'pagado','Comunidad Los Pinos','pinos@comunidad.es','H04111222','C/ Pinos 2'), (1,'pagado',NULL,NULL,NULL,NULL)`);
    await sql(`INSERT INTO solicitud (pedido_id, servicio_id, importe, estado, fecha_confirmacion, confirmada_por) VALUES
      (1,2,70,'pendiente',NULL,NULL),(1,2,50,'rechazada','2026-03-01 11:00:00',1),
      (2,2,70,'pendiente',NULL,NULL),(2,2,50,'rechazada',NULL,NULL);
      INSERT INTO solicitud_presupuesto (solicitud_id, localidad, fecha_hora_visita)
        VALUES (1,'Roquetas','2027-07-15 10:30:00'),(2,'Roquetas',NULL),(3,'Roquetas',NULL),(4,'Roquetas',NULL);
      INSERT INTO pago (pedido_id, numero_operacion, importe, estado, fecha) VALUES
        (1,'MIG-1',120,'aceptado','2026-03-01 10:00:00'),(2,'MIG-2',70,'aceptado','2026-03-01 10:00:00')`);
    let x = await intenta({}, false, bd);
    ok('v1 en desarrollo arranca y pide solo la migración', x.arranco && x.texto.includes('Importa modelo/migrar_a_v2.sql')
      && x.texto.includes('tabla visitante') && !x.texto.includes('actualizar_'), x.texto);
    x = await intenta({ NODE_ENV: 'production', SESION_SECRETO: SECRETO_LARGO }, false, bd);
    ok('v1 en producción no arranca y pide solo la migración', !x.arranco && x.codigo === 1
      && x.texto.includes('Importa modelo/migrar_a_v2.sql.') && !x.texto.includes('actualizar_'), x.texto);
    await sql('ALTER TABLE pedido DROP COLUMN fecha_acepta_condiciones');
    x = await intenta({}, false, bd);
    ok('si falta una columna del 14/12 pide los tres scripts en orden', x.arranco && x.texto.includes('pedido.fecha_acepta_condiciones')
      && /actualizar_09-12\.sql.*actualizar_14-12\.sql.*migrar_a_v2\.sql/.test(x.texto)
      && !x.texto.includes('actualizar_18-12.sql'), x.texto);
    x = await intenta({ NODE_ENV: 'production', SESION_SECRETO: SECRETO_LARGO }, false, bd);
    ok('sin la columna del 14/12 tampoco arranca en producción', !x.arranco && x.codigo === 1
      && x.texto.includes('actualizar_14-12.sql') && x.texto.includes('migrar_a_v2.sql'), x.texto);
    const migrar = fs.readFileSync(path.join(a.RAIZ, 'modelo', 'migrar_a_v2.sql'), 'utf8');
    if (require('../herramientas/sql_hosting').nombraUnaBase(migrar)) throw new Error('La migración elige una base');
    const falla = async (motivo) => {
      try { await sql(migrar); return false; } catch (e) { return e.errno === 4025 && e.message.includes(motivo); }
    };
    ok('la migración incompleta se detiene antes del renombrado', await falla('ck_falta_actualizar_14_12'));
    await sql('ALTER TABLE pedido ADD fecha_acepta_condiciones datetime DEFAULT NULL');
    await sql(migrar);
    ok('se importa sobre otra base y deja copia de los pedidos', (await sql('SELECT DATABASE() AS bd'))[0].bd === bd
      && (await sql('SELECT * FROM v1_pedido')).length === 2);
    const migrados = await sql('SELECT persona_contacto FROM cliente');
    ok('la migración deja la persona de contacto a NULL', migrados.length > 0 && migrados.every(c => c.persona_contacto === null));
    ok('la visita conserva la hora', (await sql('SELECT fecha_hora_visita AS fecha FROM solicitud_presupuesto WHERE solicitud_id=1'))[0].fecha === '2027-07-15 10:30:00');
    ok('conserva el correo del administrador', (await sql('SELECT correo FROM administrador'))[0].correo === 'admin@ejemplo.es');
    ok('si no había factura propia se aprovecha la ficha', igual((await sql(
      'SELECT factura_nombre, factura_correo, factura_nif, factura_direccion, telefono FROM pedido WHERE id=2'))[0],
      { factura_nombre: 'Pedro Gil', factura_correo: 'pedro@ejemplo.es', factura_nif: 'B11111111', factura_direccion: 'Mi casa 1', telefono: '600111222' }));
    const rechazos = await sql("SELECT * FROM solicitud WHERE estado='rechazada' ORDER BY id");
    ok('el marcador v1 pasa a fecha de rechazo y cobrada, nunca a confirmación',
      rechazos.every((r) => r.fecha_confirmacion === null) && rechazos[0].fecha_rechazo === '2026-03-01 11:00:00'
      && rechazos[0].rechazada_por === 1 && rechazos[0].cobrada === 1 && rechazos[1].fecha_rechazo === null && rechazos[1].cobrada === 0);
    s = new a.Servidor(bd, { CARPETA_SUBIDAS: path.join(a.carpetaDeSubidas(), 'migracion') });
    ok('con la base migrada arranca sin avisos', await s.esperar() && !s.texto.includes('Aviso'), s.texto);
    const cliente = nuevo();
    ok('entra la cuenta migrada', await cliente.estado('POST','/auth/login',{ correo: 'pedro@ejemplo.es', contrasena: a.claveDeAdmin() }) === 200);
    for (const [id, total] of [[1,120],[2,70]]) {
      const [estado, r] = await cliente.pedir('GET', `/pedidos/${id}`);
      ok(`pedido migrado de ${total} € con sus líneas cobradas`, estado === 200 && Number(r.data.total) === total
        && r.data.solicitudes.length === 2 && r.data.solicitudes.every((l) => l.cobrada === (id === 1 || l.estado !== 'rechazada')), r);
    }
    const [codigo, pdf] = await cliente.pedir('GET', '/pedidos/1/factura');
    const texto = codigo === 200 ? textoDelPdf(pdf) : '';
    ok('el justificante migrado mantiene la factura y las líneas cobradas', codigo === 200
      && ['Comunidad Los Pinos','H04111222','C/ Pinos 2','pinos@comunidad.es','Total (IVA incluido): 120,00 €'].every((t) => texto.includes(t))
      && !texto.includes('Pedro Gil'), texto);
    ok('Mi área conserva los pedidos, solicitudes, perfil y justificante',
      igual((await cliente.pedir('GET','/mi/pedidos'))[1].data.map((p) => p.id), [2,1])
      && (await cliente.pedir('GET','/mi/solicitudes'))[1].data.total === 4
      && (await cliente.pedir('GET','/mi/datos'))[1].data.nombre === 'Pedro Gil'
      && (await cliente.pedir('GET','/mi/documentos'))[1].data.some((d) => d.pedido_id === 1));
    const antigua = (await pendientes(await admin())).find((r) => r.id === 1);
    ok('el contacto ausente se toma de la factura al migrar', antigua?.visitante_nombre === 'Comunidad Los Pinos'
      && antigua.visitante_correo === 'pinos@comunidad.es' && antigua.visitante_telefono === '600111222');
    await s.parar();
    const foto = async () => {
      const tablas = await sql('SHOW TABLES');
      const datos = {};
      for (const tabla of tablas.map((r) => Object.values(r)[0]).sort())
        datos[tabla] = (await sql('SELECT * FROM `' + tabla + '`')).map((r) => JSON.stringify(r)).sort();
      return datos;
    };
    const antes = await foto();
    ok('una segunda importación falla sin cambiar ninguna tabla ni fila', await falla('ck_ya_existe_copia_v1') && igual(antes, await foto()));
  } finally {
    if (s) await s.parar();
    await db.end();
    if (creada) await a.borrarBase(bd);
  }
}

async function arranqueYConfiguracion() {
  seccion('Arranque: base desactualizada, pagos de demostración, puerto y cabeceras');
  await parar();
  const intenta = async (extra, probarSesion = false, bd = BD) => {
    const s = new a.Servidor(bd, extra);
    const arranco = await s.esperar();
    if (arranco && probarSesion) {
      try {
        const [estado, yo] = await (await admin()).pedir('GET', '/auth/yo');
        ok('en desarrollo sin administrador.correo, /auth/yo responde 200 con correo: null',
          estado === 200 && yo.data?.correo === null, yo);
      } catch (error) { await s.parar(); throw error; }
    }
    const codigo = s.p.exitCode;
    const texto = s.texto;
    await s.parar();
    return { arranco, codigo, texto };
  };
  await probarMigracion(intenta);
  // Conservamos también la respuesta de /auth/yo y las comprobaciones de tipo e índices.
  const enPropia = filas;
  await filas('ALTER TABLE administrador DROP COLUMN correo');
  let x;
  try {
    x = await intenta({}, true);
    ok('se detecta la columna de correo ausente', x.arranco && x.texto.includes('administrador.correo'), x.texto);
  } finally {
    await filas('ALTER TABLE administrador ADD correo varchar(150) DEFAULT NULL, ADD UNIQUE KEY uq_administrador_correo (correo)');
  }
  await filas('ALTER TABLE documento DROP KEY uq_documento_pedido');
  try {
    x = await intenta({});
    ok('el arranque exige la clave de pedido', x.arranco && x.texto.includes('documento: clave uq_documento_pedido'), x.texto);
  } finally { await filas('ALTER TABLE documento ADD UNIQUE KEY uq_documento_pedido (tipo, pedido_id)'); }
  // Evitar la conversión de fechas de pruebas que pudieran quedar fuera del intervalo de timestamp.
  await filas('ALTER TABLE solicitud_presupuesto CHANGE fecha_hora_visita guardada datetime DEFAULT NULL, ADD fecha_hora_visita timestamp NULL DEFAULT NULL');
  try {
    x = await intenta({});
    ok('el arranque exige datetime para la visita', x.arranco && x.texto.includes('solicitud_presupuesto.fecha_hora_visita (datetime)'), x.texto);
  } finally { await filas('ALTER TABLE solicitud_presupuesto DROP COLUMN fecha_hora_visita, CHANGE guardada fecha_hora_visita datetime DEFAULT NULL'); }
  {
    for (const definicion of ['KEY uq_documento_solicitud (tipo, solicitud_id)',
      'UNIQUE KEY uq_documento_solicitud (tipo, solicitud_id, numero)']) {
      await enPropia(`ALTER TABLE documento DROP KEY uq_documento_solicitud, ADD ${definicion}`);
      x = await intenta({});
      ok(`avisa de la definición incorrecta: ${definicion}`, x.arranco
        && x.texto.includes('documento: clave uq_documento_solicitud')
        && x.texto.includes('bórralo y vuelve a importar') && !x.texto.includes('uq_documento_pedido'), x.texto);
    }
    await enPropia('ALTER TABLE documento DROP KEY uq_documento_solicitud');
    await enPropia('ALTER TABLE documento ADD UNIQUE KEY uq_documento_solicitud (tipo, solicitud_id)');
    x = await intenta({});
    ok('tras restaurar la clave única arranca sin avisos',
      x.arranco && !x.texto.includes('Aviso'), x.texto);
  }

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
    const todas = [contactoYVariosPedidos, documentosYCorreo, sinCorreo, enviosPorSmtp, herramientaProbarCorreo,
      documentosLargos, cuentasDeCliente, facturacionEnElPedido, correoAdministrador, arranqueYConfiguracion];
    const pedidas = (process.env.PRUEBAS_PARTES || '').split(',').filter(Boolean);
    const desconocidas = pedidas.filter((x) => !todas.some((p) => p.name === x));
    if (desconocidas.length) ok('PRUEBAS_PARTES solo nombra partes que existen', false, desconocidas);
    for (const parte of todas.filter((p) => !pedidas.length || pedidas.includes(p.name))) {
      try { await parte(); } catch (e) { ok(`no se ha podido completar «${parte.name}»`, false, e.stack); }
    }
  } finally {
    await parar();
    ok('las pruebas no han tocado controlador/subidas', igual(a.contenido(subidasDelRepositorio), antes));
    if (consultas) await consultas.end();
    await a.borrarBase(BD);
  }
};
