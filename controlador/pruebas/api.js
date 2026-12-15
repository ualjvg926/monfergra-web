// Batería de la API: recorrido completo y cada fallo corregido en la revisión del 04/12.
// Usa una base temporal y una carpeta de fotos temporal.
const fs = require('fs');
const path = require('path');
const a = require('./arnes');
const { ok, seccion, igual, contar, dormir } = a;

const BD = a.nombreDeBase('api');
const SECRETO_LARGO = 'x'.repeat(40);
let servidores = [];
let consultas; // conexión propia a la base temporal, para mirar lo que ha quedado guardado

// Fechas siempre futuras, para que las pruebas no caduquen
function enDias(dias) {
  const f = new Date();
  f.setDate(f.getDate() + dias);
  const dos = (x) => String(x).padStart(2, '0');
  return `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;
}

const LINEA = { nombre: 'Ana', telefono: '600123456', correo: 'a@b.es', privacidad: true,
  servicio_id: 2, localidad: 'Roquetas', descripcion: 'x' };
const SOCORRO = { nombre: 'Ana', telefono: '+34 600 123 456', correo: 'a@b.es', privacidad: true, servicio_id: 3,
  direccion_piscina: 'C/ Mar', fecha_inicio: enDias(200), fecha_fin: enDias(201), horario: '10-20' };
const FACTURA = { condiciones: true, titular: 'Ana', domicilio: 'C/ Sol', emailfactura: 'a@b.es' };
const CONTACTO = { nombre: 'Eva', contacto: 'e@b.es', mensaje: 'Hola', privacidad: true };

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
async function filas(sql, valores) {
  const [r] = await consultas.query(sql, valores);
  return r;
}
async function n(sql, valores) {
  const [fila] = await filas(sql, valores);
  return Number(fila ? Object.values(fila)[0] : 0);
}
const campos = (r) => (r && r.campos) || {};
const errorDeFotos = (r) => campos(r).fotos || '';
const esLaFoto = (x) => Buffer.isBuffer(x) && x.equals(a.png());
const conFoto = (cliente, id, fotos = 1, nombre = 'fotos') =>
  cliente.pedir('POST', `/carrito/${id}/fotos`, undefined, { crudo: a.formulario({}, fotos, nombre) });
function fotoDemasiadoGrande() {
  const f = new FormData();
  f.append('fotos', new Blob([a.png(), Buffer.alloc(5 * 1024 * 1024 + 10)], { type: 'image/png' }), 'g.png');
  return f;
}

// ---------- pruebas ----------
async function recorridoCompleto() {
  seccion('Recorrido completo de la API (sesiones en la base)');
  const s = await arrancar();
  ok('arranca sin avisos con la tabla sesion', !s.texto.includes('Aviso'), s.texto);
  let adm = await admin();
  const v = nuevo();
  ok('catálogo', await v.estado('GET', '/servicios') === 200);
  let [e, r] = await v.pedir('GET', '/carrito');
  ok('mirar el carrito no crea sesión ni cookie', e === 200 && v.sesion === null, [e, v.sesion]);

  const oferta = { servicio_id: 2, titulo: 'Prueba', tipo_descuento: 'porcentaje', valor: 10,
    fecha_inicio: enDias(-30), fecha_fin: enDias(365) };
  [e, r] = await adm.pedir('POST', '/admin/ofertas', oferta);
  ok('alta de oferta', e === 201, r);
  const oid = r.data.id;
  ok('editar oferta', await adm.estado('PUT', `/admin/ofertas/${oid}`, { ...oferta, titulo: 'Prueba 2' }) === 200);
  ok('desactivar y activar oferta',
    await adm.estado('PATCH', `/admin/ofertas/${oid}/activa`, { activa: false }) === 200
    && await adm.estado('PATCH', `/admin/ofertas/${oid}/activa`, { activa: true }) === 200);
  ok('ofertas activas', await v.estado('GET', '/ofertas/activas') === 200);

  [e, r] = await v.pedir('POST', '/carrito', LINEA);
  ok('línea de presupuesto con oferta aplicada',
    e === 201 && Number(r.data.importe) < Number(r.data.importe_original), r);
  const lid = r.data.id;
  [e, r] = await v.pedir('POST', '/carrito', SOCORRO);
  ok('línea de socorrismo (teléfono con +34 y espacios)', e === 201, r);
  ok('subir 2 fotos', (await conFoto(v, lid, 2))[0] === 201);
  [e, r] = await v.pedir('POST', '/carrito', LINEA);
  ok('quitar una línea', await v.estado('DELETE', `/carrito/${r.data.id}`) === 200);
  ok('quitar una línea que no existe', await v.estado('DELETE', '/carrito/abc') === 404);
  [e, r] = await v.pedir('POST', '/pedidos', FACTURA);
  ok('crear pedido', e === 201 && r.data.total_solicitudes === 2, r);
  const pid = r.data.pedido_id;
  const { total } = r.data;
  const desglose = async () => (await filas(
    'SELECT importe_base, descuento, importe, oferta_titulo FROM solicitud WHERE pedido_id = ? AND oferta_id = ?', [pid, oid]))[0];
  const pactado = { importe_base: '50.00', descuento: '5.00', importe: '45.00', oferta_titulo: 'Prueba 2' };
  ok('la solicitud conserva el desglose de la oferta', igual(await desglose(), pactado));
  ok('editar la oferta no altera la reserva', await adm.estado('PUT', `/admin/ofertas/${oid}`,
    { ...oferta, titulo: 'Otra', valor: 15 }) === 200 && igual(await desglose(), pactado));
  ok('restaurar la oferta para el resto del recorrido', await adm.estado('PUT', `/admin/ofertas/${oid}`,
    { ...oferta, titulo: 'Prueba 2' }) === 200);
  ok('el carrito queda vacío', (await v.pedir('GET', '/carrito'))[1].data.total_lineas === 0);
  ok('un segundo envío ya no crea nada', await v.estado('POST', '/pedidos', FACTURA) === 409);
  [e, r] = await v.pedir('GET', `/pedidos/${pid}`);
  ok('ver mi pedido', e === 200 && r.data.total === total, r);
  ok('otro visitante no lo ve', await nuevo().estado('GET', `/pedidos/${pid}`) === 404);
  [e, r] = await v.pedir('POST', '/pagos', { pedido_id: pid, importe: total, resultado: 'rechazado' });
  ok('pago rechazado', e === 201 && r.data.estado === 'rechazado', r);
  [e, r] = await v.pedir('POST', '/pagos', { pedido_id: pid, importe: total });
  ok('reintento aceptado con el importe del pedido', e === 201 && r.data.importe === total, r);
  ok('ver mi pago', await v.estado('GET', `/pagos/${r.data.id}`) === 200);
  ok('pago repetido', await v.estado('POST', '/pagos', { pedido_id: pid, importe: total }) === 409);
  ok('borrar oferta ya usada', await adm.estado('DELETE', `/admin/ofertas/${oid}`) === 409);

  ok('contacto', await v.estado('POST', '/contacto', CONTACTO) === 201);
  [e, r] = await adm.pedir('GET', '/admin/contactos');
  ok('marcar contacto respondido', await adm.estado('PATCH', `/admin/contactos/${r.data[0].id}/respondido`) === 200);
  ok('encuesta', await v.estado('POST', '/encuestas', { servicio_id: 2, puntuacion: 5, comentario: 'Bien' }) === 201);
  const eid = (await adm.pedir('GET', '/admin/encuestas'))[1].data[0].id;
  ok('publicar encuesta', await adm.estado('PATCH', `/admin/encuestas/${eid}`, { publicada: true }) === 200);
  ok('resumen y publicadas', await v.estado('GET', '/encuestas/resumen') === 200
    && (await v.pedir('GET', '/encuestas/publicadas'))[1].data.length >= 1);

  const base = { servicio_id: 2, titulo: 'Obra de prueba', anio: 2025 };
  [e, r] = await adm.pedir('POST', '/admin/obras', undefined, { crudo: a.formulario({ ...base, destacada: 'on' }, 2) });
  ok('alta de obra destacada con 2 fotos', e === 201 && r.data.destacada === true, r);
  const obra = r.data.id;
  let imagen;
  [e, imagen] = await nuevo().pedir('GET', r.data.fotos[0].url, undefined, { rutaCompleta: true });
  ok('la imagen pública de la obra se descarga', e === 200 && esLaFoto(imagen), e);
  r = (await adm.pedir('PUT', `/admin/obras/${obra}`, { ...base, titulo: 'Otro' }))[1].data;
  ok('editar sin enviar destacada la conserva', r.destacada === true);
  r = (await adm.pedir('PUT', `/admin/obras/${obra}`, { ...base, destacada: false }))[1].data;
  ok('editar con destacada=false la quita', r.destacada === false);
  ok('filtrar obras por nombre de servicio', await nuevo().estado('GET', '/obras?servicio=piscinas') === 200);
  ok('la obra conserva fecha y editor', await n('SELECT COUNT(*) FROM obra_realizada WHERE id=? AND actualizada_por=1 AND fecha_actualizacion IS NOT NULL', [obra]) === 1);
  ok('borrar obra', await adm.estado('DELETE', `/admin/obras/${obra}`) === 200);

  ok('chat: mensaje del visitante',
    await v.estado('POST', '/chat/mensajes', { nombre: 'Pepe', contenido: 'Hola' }) === 201);
  const chat = (await adm.pedir('GET', '/admin/chats'))[1].data.chats.find((c) => c.nombre === 'Pepe').id;
  ok('chat: leer y responder', await adm.estado('GET', `/admin/chats/${chat}/mensajes`) === 200
    && await adm.estado('POST', `/admin/chats/${chat}/mensajes`, { contenido: 'Hola' }) === 201);
  ok('chat: el visitante ve la respuesta', (await v.pedir('GET', '/chat/mensajes'))[1].data.mensajes.length === 2);

  seccion('Fotos de las solicitudes en el panel');
  const mias = (await adm.pedir('GET', '/admin/solicitudes?estado=pendiente'))[1].data.filter((f) => f.pedido_id === pid);
  ok('las filas traen pedido_id y pedido_estado', mias.length === 2 && mias[0].pedido_estado === 'pagado', mias);
  const pres = mias.find((f) => f.tipo_solicitud === 'presupuesto');
  ok('la solicitud trae 2 fotos con URL', pres.fotos.length === 2 && pres.fotos[0].url.endsWith('/fotos/1'), pres.fotos);
  const privada = pres.fotos[0].url;
  [e, imagen] = await adm.pedir('GET', privada, undefined, { rutaCompleta: true });
  const tipo = adm.cabeceras.get('content-type');
  ok('el administrador descarga la foto', e === 200 && esLaFoto(imagen) && tipo === 'image/png', [e, tipo]);
  const cache = adm.cabeceras.get('cache-control');
  ok('la foto privada no se guarda en caché', cache === 'no-store', cache);
  ok('sin sesión la foto da 401', await nuevo().estado('GET', privada, undefined, { rutaCompleta: true }) === 401);
  ok('foto inexistente da 404', await adm.estado('GET', `/admin/solicitudes/${pres.id}/fotos/5`) === 404
    && await adm.estado('GET', '/admin/solicitudes/999999/fotos/1') === 404
    && await adm.estado('GET', '/admin/solicitudes/abc/fotos/abc') === 404);
  await filas('INSERT INTO foto_solicitud (solicitud_id, ruta, orden) VALUES (?, ?, 4)', [pres.id, '../../.env']);
  ok('una ruta manipulada en la base no se sirve',
    await adm.estado('GET', `/admin/solicitudes/${pres.id}/fotos/4`) === 404);
  await filas("DELETE FROM foto_solicitud WHERE ruta = '../../.env'");

  const cita = { fecha_hora: `${enDias(90)}T09:00` };
  [e, r] = await adm.pedir('PATCH', `/admin/solicitudes/${pres.id}/confirmar`, cita);
  ok('confirmar la cita', e === 200 && r.data.estado === 'confirmada' && r.data.fotos.length === 2, r);
  ok('confirmar dos veces da 409', await adm.estado('PATCH', `/admin/solicitudes/${pres.id}/confirmar`, cita) === 409);
  [e, r] = await adm.pedir('GET', '/admin/historicos/presupuestos');
  ok('histórico de presupuestos con fotos', e === 200 && r.data.items.some((i) => i.fotos.length > 0), r);
  ok('histórico de pagos', (await adm.pedir('GET', `/admin/historicos/pagos?q=${pid}`))[1].data.total === 2);

  const libre = (await adm.pedir('POST', '/admin/ofertas', { ...oferta, titulo: 'Temporal' }))[1].data;
  ok('borrar una oferta sin solicitudes', await adm.estado('DELETE', `/admin/ofertas/${libre.id}`) === 200);
  const acciones = (await filas('SELECT accion FROM actividad WHERE administrador_id = 1')).map((f) => f.accion);
  for (const accion of ['oferta.crear','oferta.editar','oferta.desactivar','oferta.activar','oferta.borrar',
    'obra.crear','obra.editar','obra.borrar','contacto.responder'])
    ok(`actividad del administrador: ${accion}`, acciones.includes(accion));
  ok('actividad del pago rechazado', await n("SELECT COUNT(*) FROM actividad a JOIN pago p ON a.entidad_id = p.id WHERE a.accion='pago.rechazar' AND p.pedido_id=? AND p.estado='rechazado'", [pid]) === 1);

  seccion('Sesiones guardadas en la base');
  ok('hay filas en la tabla sesion', await n('SELECT COUNT(*) FROM sesion') >= 2);
  const horas = async (cliente) =>
    await n('SELECT TIMESTAMPDIFF(SECOND, NOW(), caduca) FROM sesion WHERE id = ?', [cliente.sesion]) / 3600;
  let h = await horas(adm);
  ok('la del administrador caduca en 8 h', h > 7.9 && h <= 8, h);
  h = await horas(v);
  ok('la del visitante caduca tras 24 h sin actividad', h > 23.9 && h <= 24, h);
  await arrancar();
  ok('tras reiniciar el servidor el administrador sigue dentro', await adm.estado('GET', '/auth/yo') === 200);
  ok('y el visitante conserva su pedido', await v.estado('GET', `/pedidos/${pid}`) === 200);
  await filas('UPDATE sesion SET caduca = NOW() - INTERVAL 1 SECOND WHERE id = ?', [adm.sesion]);
  ok('una sesión caducada ya no vale', await adm.estado('GET', '/admin/solicitudes') === 401);
  adm = await admin();
  const quien = adm.sesion;
  ok('cerrar sesión borra la fila', await adm.estado('POST', '/auth/logout') === 200
    && await n('SELECT COUNT(*) FROM sesion WHERE id = ?', [quien]) === 0);
}

async function cabecerasYCookie() {
  seccion('Cabeceras y cookie');
  await arrancar();
  let c = nuevo();
  await c.pedir('GET', '/servicios');
  const h = c.cabeceras;
  ok('sin X-Powered-By', !h.has('x-powered-by'), [...h]);
  ok('cabeceras de seguridad', h.get('x-content-type-options') === 'nosniff'
    && h.get('x-frame-options') === 'SAMEORIGIN' && h.get('referrer-policy') === 'same-origin', [...h]);
  ok('la API no se guarda en caché', h.get('cache-control') === 'no-store', h.get('cache-control'));
  await c.pedir('GET', '/', undefined, { rutaCompleta: true });
  ok('la vista se sirve con las cabeceras', c.cabeceras.get('x-content-type-options') === 'nosniff', [...c.cabeceras]);
  c = nuevo();
  await c.pedir('POST', '/auth/admin/login', { usuario: 'admin', contrasena: a.claveDeAdmin() });
  const galleta = c.cabeceras.get('set-cookie') || '';
  const atributos = galleta.split(';').slice(1);
  ok('cookie HttpOnly y SameSite=Lax', galleta.includes('HttpOnly') && galleta.includes('SameSite=Lax'), atributos);
  ok('en HTTP no lleva Secure (si no, no funcionaría en local)', !galleta.includes('Secure'), atributos);
  ok('se borra al cerrar el navegador (sin Expires)', !galleta.includes('Expires='), atributos);
  await arrancar({ PROXY: '1' });
  c = nuevo();
  await c.pedir('POST', '/carrito', LINEA, { extra: { 'X-Forwarded-Proto': 'https' } });
  const conProxy = c.cabeceras.get('set-cookie') || '';
  ok('detrás de un proxy con HTTPS la cookie lleva Secure', conProxy.includes('Secure'), conProxy.slice(-60));
}

async function peticionesMalFormadas() {
  seccion('Peticiones mal formadas: nunca 500');
  const s = await arrancar();
  const adm = await admin();
  const sinCuerpo = await nuevo().estado('POST', '/auth/admin/login');
  ok('login sin cuerpo -> 400', sinCuerpo === 400, sinCuerpo);
  const casos = [
    ['carrito {}', await nuevo().estado('POST', '/carrito', {})],
    ['carrito sin cuerpo', await nuevo().estado('POST', '/carrito')],
    ['contacto con JSON roto', await nuevo().estado('POST', '/contacto', undefined,
      { crudo: '{"nombre":', tipo: 'application/json' })],
    ['PATCH encuesta sin cuerpo', await adm.estado('PATCH', '/admin/encuestas/1')],
    ['nombre = objeto raro', await nuevo().estado('POST', '/contacto', { ...CONTACTO, nombre: { toString: 1 } })]
  ];
  for (const [texto, codigo] of casos) ok(`${texto} -> 400`, codigo === 400, codigo);
  ok('cuerpo enorme -> 413', await nuevo().estado('POST', '/contacto', { mensaje: 'x'.repeat(200000) }) === 413);
  ok('GET /pagos/abc -> 404', await nuevo().estado('GET', '/pagos/abc') === 404);
  ok('ruta API desconocida -> 404', await nuevo().estado('GET', '/nada') === 404);
  ok('offset enorme -> 200', await adm.estado('GET', '/admin/historicos/pagos?offset=999999999999999999999') === 200);
  ok('búsqueda 1e400 -> 200', await adm.estado('GET', '/admin/historicos/pagos?q=1e400') === 200
    && await adm.estado('GET', '/admin/solicitudes?q=1e400') === 200
    && await adm.estado('GET', '/admin/historicos/presupuestos?q=Infinity') === 200);

  // Cada campo de cada ruta con valores disparatados: nunca puede salir un 500
  const raros = [{ toString: 1 }, [], [{ a: 1 }], null, true, 1e308, -1, 'x'.repeat(3000), ''];
  const visitante = nuevo();
  await visitante.pedir('POST', '/carrito', LINEA);
  const deVisitante = () => visitante, deAdmin = () => adm;
  const destinos = [
    [nuevo, 'POST', '/auth/admin/login', 'usuario contrasena'],
    [nuevo, 'POST', '/carrito', 'servicio_id nombre telefono correo privacidad localidad descripcion'],
    [deVisitante, 'POST', '/pedidos', 'titular domicilio emailfactura nif condiciones'],
    [nuevo, 'POST', '/pagos', 'pedido_id importe resultado'],
    [nuevo, 'POST', '/contacto', 'nombre contacto mensaje'],
    [nuevo, 'POST', '/encuestas', 'servicio_id puntuacion comentario nombre_mostrado'],
    [nuevo, 'POST', '/chat/mensajes', 'nombre contenido'],
    [deAdmin, 'PATCH', '/admin/solicitudes/1/confirmar', 'fecha_hora'],
    [deAdmin, 'POST', '/admin/chats/1/mensajes', 'contenido'],
    [deAdmin, 'PATCH', '/admin/encuestas/1', 'publicada'],
    [deAdmin, 'POST', '/admin/ofertas',
      'servicio_id titulo descripcion tipo_descuento valor fecha_inicio fecha_fin orden activa'],
    [deAdmin, 'PUT', '/admin/ofertas/1',
      'servicio_id titulo tipo_descuento valor fecha_inicio fecha_fin orden activa'],
    [deAdmin, 'PATCH', '/admin/ofertas/1/activa', 'activa'],
    [deAdmin, 'PUT', '/admin/obras/1', 'servicio_id titulo anio destacada']
  ];
  const malos = [];
  let total = 0;
  const anotar = (metodo, ruta, cuerpo, codigo) => {
    total += 1;
    if (codigo >= 500) malos.push([metodo, ruta, JSON.stringify(cuerpo)?.slice(0, 60), codigo]);
  };
  for (const [quien, metodo, ruta, nombres] of destinos) {
    const cuerpos = [...raros.map((x) => Object.fromEntries(nombres.split(' ').map((k) => [k, x]))), [1, 2]];
    for (const cuerpo of cuerpos) anotar(metodo, ruta, cuerpo, await quien().estado(metodo, ruta, cuerpo));
  }
  for (const ruta of ['/admin/solicitudes?q=a&q=b&estado=x&estado=y',
    '/admin/historicos/pagos?desde=1&desde=2&limite=zz&offset=-5', '/admin/chats?q=a&q=b',
    '/obras?servicio=a&servicio=b', '/encuestas/publicadas?limite=-1', '/admin/contactos?estado=a&estado=b',
    '/admin/encuestas?publicada=a&publicada=b', '/obras/imagenes/%E0%A4%A', '/pedidos/1e400', '/pagos/-1']) {
    anotar('GET', ruta, '', await adm.estado('GET', ruta));
  }
  ok(`${total} peticiones disparatadas sin ningún error 500`, !malos.length, malos.slice(0, 6));
  await dormir(200); // que llegue lo último que haya escrito el servidor
  ok('el registro del servidor no tiene errores', !s.texto.includes('Error'), s.texto.slice(-600));

  seccion('Teléfono');
  await arrancar();
  for (const [valor, esperado] of [['1 2 3 4 5', 400], ['+        1', 400], ['1234567890123456', 400],
    ['600 12 34 56', 201], ['x@y.es', 201]]) {
    const [e, r] = await nuevo().pedir('POST', '/contacto', { ...CONTACTO, contacto: valor });
    ok(`contacto «${valor}» -> ${esperado}`, e === esperado, [e, r]);
  }
  const [e, r] = await nuevo().pedir('POST', '/carrito', { ...LINEA, telefono: '1 2 3 4 5' });
  ok('solicitud con teléfono de 5 cifras -> 400', e === 400 && 'telefono' in campos(r), r);
}

async function bloqueoDeAcceso() {
  seccion('Bloqueo del acceso de administrador');
  await arrancar();
  const intento = (usuario, clave = 'mala-clave-x') =>
    nuevo().estado('POST', '/auth/admin/login', { usuario, contrasena: clave });
  const seguidos = async (usuarios) => {
    const codigos = [];
    for (const u of usuarios) codigos.push(await intento(u));
    return codigos;
  };
  const todos = (veces, valor) => Array(veces).fill(valor);
  ok('5 fallos y el sexto 429', igual(await seguidos(todos(6, 'admin')), [...todos(5, 401), 429]));
  ok('cambiar mayúsculas o acentos no sirve',
    igual(await seguidos(['ADMIN', 'Admin', 'àdmin', 'otro']), todos(4, 429)));
  ok('ni con la clave buena mientras dura el bloqueo', await intento('ÀDMÍN', a.claveDeAdmin()) === 429);
  await arrancar();
  ok('4 fallos + acierto + 4 fallos: el acierto reinicia la cuenta',
    igual(await seguidos(todos(4, 'admin')), todos(4, 401))
    && await intento('admin', a.claveDeAdmin()) === 200
    && igual(await seguidos(todos(4, 'admin')), todos(4, 401)));
  await arrancar();
  const r = await aLaVez(40, () => intento('admin'));
  ok('40 intentos a la vez: solo se comprueban 5', igual(r, { 401: 5, 429: 35 }), r);
  await arrancar();
  const tiempos = { admin: [], noexiste: [] };
  for (let i = 0; i < 4; i += 1) {
    for (const u of ['admin', 'noexiste', 'admin', 'noexiste']) {
      const antes = performance.now();
      await intento(u);
      tiempos[u].push(performance.now() - antes);
    }
    await intento('admin', a.claveDeAdmin());
  }
  const mediana = (t) => [...t].sort((x, y) => x - y)[Math.floor(t.length / 2)];
  const existe = mediana(tiempos.admin), noExiste = mediana(tiempos.noexiste);
  ok(`tarda parecido exista o no el usuario (${existe.toFixed(0)} / ${noExiste.toFixed(0)} ms)`,
    noExiste / existe > 0.6 && noExiste / existe < 1.6, tiempos);
}

async function frenos() {
  seccion('Frenos contra abusos');
  await arrancar();
  const cuenta = async (funcion, veces) => {
    const codigos = [];
    for (let i = 0; i < veces; i += 1) codigos.push(await funcion());
    return contar(codigos);
  };
  let r = await cuenta(() => nuevo().estado('POST', '/contacto', {}), 40);
  ok('40 envíos con errores no gastan cupo', igual(r, { 400: 40 }), r);
  let c = nuevo();
  r = await cuenta(() => c.estado('POST', '/contacto', CONTACTO), 8);
  ok('contacto: 5 por sesión', igual(r, { 201: 5, 429: 3 }), r);
  await arrancar();
  r = await cuenta(() => nuevo().estado('POST', '/contacto', CONTACTO), 30);
  ok('contacto sin cookies: 20 por equipo', igual(r, { 201: 20, 429: 10 }), r);
  await arrancar();
  c = nuevo();
  await c.pedir('POST', '/chat/mensajes', { nombre: 'x', contenido: 'x' });
  r = await aLaVez(20, () => c.estado('POST', '/contacto', CONTACTO));
  ok('20 contactos a la vez en una sesión: entran 5', igual(r, { 201: 5, 429: 15 }), r);
  await arrancar();
  c = nuevo();
  const encuesta = { servicio_id: 2, puntuacion: 4 };
  r = await cuenta(() => c.estado('POST', '/encuestas', encuesta), 5);
  ok('encuesta: 3 por sesión', igual(r, { 201: 3, 429: 2 }), r);
  r = await cuenta(() => nuevo().estado('POST', '/encuestas', encuesta), 20);
  ok('encuesta sin cookies: 15 por equipo (3 ya gastadas)', igual(r, { 201: 12, 429: 8 }), r);
  c = nuevo();
  const mensaje = { nombre: 'x', contenido: 'x' };
  r = await cuenta(() => c.estado('POST', '/chat/mensajes', mensaje), 12);
  ok('chat: 10 por minuto y sesión', igual(r, { 201: 10, 429: 2 }), r);
  r = await cuenta(() => nuevo().estado('POST', '/chat/mensajes', mensaje), 30);
  ok('chat sin cookies: 30 por equipo (10 ya gastados)', igual(r, { 201: 20, 429: 10 }), r);
  await arrancar();
  c = nuevo();
  r = await cuenta(() => c.estado('POST', '/carrito', LINEA), 23);
  ok('carrito: máximo 20 solicitudes', igual(r, { 201: 20, 409: 3 }), r);
  r = await cuenta(() => nuevo().estado('POST', '/carrito', LINEA), 45);
  ok('carrito: 60 altas por equipo', igual(r, { 201: 40, 429: 5 }), r);
  const { lineas } = (await c.pedir('GET', '/carrito'))[1].data;
  const codigos = [];
  for (const linea of lineas.slice(0, 11)) codigos.push((await conFoto(c, linea.id))[0]);
  ok('fotos: 10 subidas por sesión y hora (el resto de topes, en reglas.js)', igual(codigos, [...Array(10).fill(201), 429]), contar(codigos));
}

async function mensajesDeSubida() {
  seccion('Mensajes al subir fotos');
  await arrancar();
  const adm = await admin(), v = nuevo();
  const lid = (await v.pedir('POST', '/carrito', LINEA))[1].data.id;
  const base = { servicio_id: 2, titulo: 'x', anio: 2025 };
  let [e, r] = await adm.pedir('POST', '/admin/obras', undefined, { crudo: a.formulario(base, 1, 'foto') });
  ok('obra con el campo «foto» explica el nombre correcto', e === 400 && errorDeFotos(r).includes('campo «fotos»'), r);
  [e, r] = await adm.pedir('POST', '/admin/obras', undefined, { crudo: a.formulario(base, 11) });
  ok('obra con 11 fotos', e === 400 && errorDeFotos(r).includes('máximo 10'), r);
  [e, r] = await conFoto(v, lid, 6);
  ok('solicitud con 6 fotos', e === 400 && errorDeFotos(r).includes('máximo 5'), r);
  [e, r] = await v.pedir('POST', `/carrito/${lid}/fotos`, undefined, { crudo: fotoDemasiadoGrande() });
  ok('foto de más de 5 MB', e === 400 && errorDeFotos(r).includes('5 MB'), r);
  [e, r] = await v.pedir('POST', `/carrito/${lid}/fotos`, undefined,
    { crudo: '--zz\r\nroto', tipo: 'multipart/form-data; boundary=zz' });
  ok('envío multipart cortado', e === 400 && errorDeFotos(r).includes('No se han podido leer'), r);
  ok('5 fotos sí entran', (await conFoto(v, lid, 5))[0] === 201 && (await conFoto(v, lid, 1))[0] === 400);
}

async function pedidosYPagos() {
  seccion('Doble envío del pedido y del pago');
  await arrancar();
  const creados = [], respuestas = [];
  let ultimo;
  for (let i = 0; i < 10; i += 1) {
    const v = nuevo();
    await v.pedir('POST', '/carrito', LINEA);
    const antes = await n('SELECT COUNT(*) FROM pedido');
    respuestas.push(await aLaVez(3, () => v.estado('POST', '/pedidos', FACTURA)));
    creados.push(await n('SELECT COUNT(*) FROM pedido') - antes);
    ultimo = v;
  }
  ok('10 veces 3 envíos a la vez: siempre un solo pedido', igual(creados, Array(10).fill(1)), creados);
  ok('los repetidos reciben 409', respuestas.every((x) => igual(x, { 201: 1, 409: 2 })), respuestas);
  ok('y el carrito queda vacío', (await ultimo.pedir('GET', '/carrito'))[1].data.total_lineas === 0);
  let v;
  const cobros = [];
  for (let i = 0; i < 5; i += 1) {
    v = nuevo();
    await v.pedir('POST', '/carrito', LINEA);
    const { pedido_id: pid, total } = (await v.pedir('POST', '/pedidos', FACTURA))[1].data;
    await aLaVez(3, () => v.estado('POST', '/pagos', { pedido_id: pid, importe: total }));
    cobros.push(await n("SELECT COUNT(*) FROM pago WHERE pedido_id = ? AND estado = 'aceptado'", [pid]));
  }
  ok('5 veces 3 pagos a la vez: siempre un solo cobro', igual(cobros, Array(5).fill(1)), cobros);

  seccion('Foto pendiente que ha desaparecido');
  v = nuevo();
  const lid = (await v.pedir('POST', '/carrito', LINEA))[1].data.id;
  await conFoto(v, lid, 2);
  const carpeta = path.join(a.carpetaDeSubidas(), 'pendientes', String(lid));
  fs.unlinkSync(path.join(carpeta, fs.readdirSync(carpeta).sort()[0]));
  const antes = await n('SELECT COUNT(*) FROM pedido');
  let [e, r] = await v.pedir('POST', '/pedidos', FACTURA);
  ok('avisa con 409 y no crea el pedido',
    e === 409 && r.error.includes('fotos') && await n('SELECT COUNT(*) FROM pedido') === antes, [e, r]);
  ok('el carrito indica las fotos que quedan', (await v.pedir('GET', '/carrito'))[1].data.lineas[0].total_fotos === 1);
  ok('se puede volver a adjuntar', (await conFoto(v, lid, 1))[0] === 201);
  [e, r] = await v.pedir('POST', '/pedidos', FACTURA);
  const solicitud = await n('SELECT id FROM solicitud WHERE pedido_id = ?', [r.data.pedido_id]);
  const rutas = await filas('SELECT orden, ruta FROM foto_solicitud WHERE solicitud_id = ? ORDER BY orden', [solicitud]);
  ok('al confirmar, todas las rutas guardadas existen y sin orden repetido', e === 201
    && rutas.every((x) => fs.existsSync(path.join(a.carpetaDeSubidas(), x.ruta)))
    && igual(rutas.map((x) => Number(x.orden)), [1, 2]), rutas);
}

async function arranqueYProduccion() {
  seccion('Arranque, modo producción y tabla de sesiones');
  await arrancar();
  const segundo = new a.Servidor(BD);
  await Promise.race([segundo.fin, dormir(15000)]);
  ok('puerto ocupado: avisa y termina con error', segundo.p.exitCode === 1 && segundo.texto.includes('ocupado')
    && !segundo.texto.includes('MONFERGRA en'), [segundo.p.exitCode, segundo.texto.slice(0, 200)]);
  await segundo.parar();
  await parar();

  // Arranca un servidor que se espera que falle y cuenta cómo ha terminado
  const intenta = async (extra) => {
    const s = new a.Servidor(BD, extra);
    const arranco = await s.esperar();
    const codigo = s.p.exitCode;
    await s.parar();
    return { arranco, codigo, texto: s.texto };
  };
  let x = await intenta({ NODE_ENV: 'production', SESION_SECRETO: 'cambia_esto' });
  ok('producción con el secreto de ejemplo: no arranca',
    !x.arranco && x.codigo === 1 && x.texto.includes('SESION_SECRETO'), x.texto);
  await filas('DROP TABLE sesion');
  x = await intenta({ NODE_ENV: 'production', SESION_SECRETO: SECRETO_LARGO });
  ok('producción sin la tabla sesion: no arranca',
    !x.arranco && x.codigo === 1 && x.texto.includes('sesiones.sql'), x.texto);
  let s = await arrancar();
  ok('desarrollo sin la tabla: arranca con aviso',
    s.texto.includes('sesiones.sql') && await (await admin()).estado('GET', '/auth/yo') === 200, s.texto);
  await parar();
  const guion = a.guion(path.join(a.RAIZ, 'modelo', 'sesiones.sql'), BD);
  await filas(guion);
  await filas(guion);
  ok('sesiones.sql se puede importar dos veces', await n('SELECT COUNT(*) FROM sesion') === 0);
  s = await arrancar({ SESIONES: 'memoria' });
  await admin();
  ok('SESIONES=memoria no escribe en la base',
    await n('SELECT COUNT(*) FROM sesion') === 0 && !s.texto.includes('Aviso'));
  s = await arrancar({ BD_PUERTO: '3999' });
  ok('desarrollo sin base de datos: arranca y avisa', s.texto.includes('ECONNREFUSED'), s.texto);
  s = await arrancar();
  const lineas = s.texto.trim().split(/\r?\n/).filter((t) => !t.includes('injected env'));
  ok('arranque limpio: solo dice dónde escucha', igual(lineas, [`MONFERGRA en http://localhost:${a.PUERTO}`]), s.texto);

  await arrancar({ NODE_ENV: 'production', SESION_SECRETO: SECRETO_LARGO, PASARELA: 'simulada', PROXY: '1' });
  const v = nuevo();
  const https = { 'X-Forwarded-Proto': 'https' };
  await v.pedir('POST', '/carrito', LINEA, { extra: https });
  const conSesion = { ...https, Cookie: v.cabeceras.get('set-cookie').split(';')[0] };
  let [e, r] = await nuevo().pedir('POST', '/pedidos', FACTURA, { extra: conSesion });
  ok('producción: el pedido se crea', e === 201, [e, r]);
  [e, r] = await nuevo().pedir('POST', '/pagos', { pedido_id: r.data.pedido_id, importe: r.data.total }, { extra: conSesion });
  ok('producción con PASARELA=simulada: el pago da 501', e === 501, [e, r]);
}

module.exports = async function bateriaDeLaApi() {
  const subidasDelRepositorio = path.join(a.CONTROLADOR, 'subidas');
  const antes = a.contenido(subidasDelRepositorio);
  await a.crearBase(BD);
  try {
    consultas = await a.conectar({ database: BD, multipleStatements: true });
    for (const parte of [recorridoCompleto, cabecerasYCookie, peticionesMalFormadas, bloqueoDeAcceso, frenos,
      mensajesDeSubida, pedidosYPagos, arranqueYProduccion]) {
      try { await parte(); } catch (e) { ok(`no se ha podido completar «${parte.name}»`, false, e.stack); }
    }
  } finally {
    await parar();
    ok('las pruebas no han tocado controlador/subidas', igual(a.contenido(subidasDelRepositorio), antes));
    if (consultas) await consultas.end();
    await a.borrarBase(BD);
  }
};
