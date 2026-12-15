// Batería del despliegue en un hosting (informe de Hiba, 09/12): la estructura de la base sin nombre de base, los
// servicios, el administrador sin consola, el servidor en producción con un usuario de la base de permisos mínimos y
// una carpeta de subidas propia. Usa una base temporal con un nombre distinto de `monfergra`.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const a = require('./arnes');
const herramienta = require('../herramientas/sql_hosting');
const { ok, seccion, igual } = a;

const BD = a.nombreDeBase('hosting');
const SECRETO_LARGO = 'x'.repeat(40);
const SERVICIOS_SQL = path.join(a.CONTROLADOR, 'bd', 'servicios_produccion.sql');
const IMPORTES = { OBRAS_Y_MANTENIMIENTO: '65.00', PISCINAS: '70.00', SOCORRISMO: '80.00' };
const sinFinDeLinea = (t) => t.replace(/\r\n/g, '\n');
const FACTURA = { condiciones: true, titular: 'Ana', domicilio: 'C/ Sol', emailfactura: 'a@b.es' };
const CONTACTO = { nombre: 'Eva', contacto: 'e@b.es', mensaje: 'Hola', privacidad: true };
const REGISTRO = { nombre: 'Ana López', correo: 'ana@ejemplo.es', telefono: '600111222', contrasena: 'clave-segura-1', privacidad: true };

let duenio; // conexión del dueño de la base (en un hosting, quien importa los archivos)
let servidor;
let administrador; // el que se crea con crear-admin --sql

function enDias(dias) {
  const f = new Date();
  f.setDate(f.getDate() + dias);
  const dos = (x) => String(x).padStart(2, '0');
  return `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;
}
const cuantos = async (sql) => Number(Object.values((await duenio.query(sql))[0][0])[0]);

// ---------- pruebas ----------
async function esquemaParaHosting() {
  seccion('Estructura de la base para un hosting');
  const migracion = fs.readFileSync(path.join(a.RAIZ, 'modelo', 'migrar_a_v2.sql'), 'utf8');
  ok('migrar_a_v2.sql coincide byte a byte con sus piezas', migracion === require('../herramientas/sql_migracion').generar());
  ok('la migración no selecciona una base', !herramienta.nombraUnaBase(migracion));
  const originales = herramienta.ORIGENES.map((n) => fs.readFileSync(path.join(a.RAIZ, 'modelo', n), 'utf8'));
  const archivo = fs.readFileSync(herramienta.DESTINO, 'utf8');
  ok('modelo/monfergra_hosting.sql está al día con sus originales (si no: npm run sql-hosting)',
    sinFinDeLinea(archivo) === sinFinDeLinea(herramienta.generar(originales)));
  ok('no crea ni elige ninguna base, ni nombra monfergra', !herramienta.nombraUnaBase(archivo));
  const tablas = (t) => (t.match(/^[ \t]*CREATE[ \t]+TABLE\b/gim) || []).length;
  const esperadas = originales.reduce((suma, t) => suma + tablas(t), 0);
  ok('lleva todas las tablas de los originales', esperadas > 0 && tablas(archivo) === esperadas, [tablas(archivo), esperadas]);

  const raiz = await a.conectar();
  try { await raiz.query(`CREATE DATABASE ${BD} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`); } finally { await raiz.end(); }
  duenio = await a.conectar({ database: BD, multipleStatements: true });
  await duenio.query(a.guion(herramienta.DESTINO, BD)); // `guion` comprueba que no nombra otra base
  ok('se importa en una base con otro nombre y crea todas las tablas',
    BD !== 'monfergra' && await cuantos('SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()') === esperadas);
  await duenio.query("INSERT INTO administrador (usuario, contrasena_hash) VALUES ('previo', 'x')");
  let error;
  try { await duenio.query(a.guion(herramienta.DESTINO, BD)); } catch (e) { error = e; }
  ok('importarlo otra vez falla sin borrar lo que hay',
    error?.code === 'ER_TABLE_EXISTS_ERROR' && await cuantos('SELECT COUNT(*) FROM administrador') === 1, error?.code);
  await duenio.query('DELETE FROM administrador');
}

async function losServicios() {
  seccion('Los servicios del hosting (bd/servicios_produccion.sql)');
  const sql = fs.readFileSync(SERVICIOS_SQL, 'utf8');
  const marcadores = [...new Set(sql.match(/__IMPORTE_[A-Z_]+__/g) || [])];
  ok('lleva un marcador de importe por servicio y no nombra ninguna base',
    marcadores.length === 3 && !herramienta.nombraUnaBase(sql), marcadores);
  let error;
  try { await duenio.query(sql); } catch (e) { error = e; }
  ok('con los marcadores sin sustituir la importación falla y no guarda nada',
    error?.code === 'ER_BAD_FIELD_ERROR' && error.message.includes('__IMPORTE_') && await cuantos('SELECT COUNT(*) FROM servicio') === 0,
    error?.message);
  const lista = sql.replace(/__IMPORTE_([A-Z_]+)__/g, (_, clave) => IMPORTES[clave]);
  ok('la prueba tiene un importe para cada marcador', !/__IMPORTE_[A-Z_]+__/.test(lista), marcadores);
  await duenio.query(lista);
  await duenio.query(lista);
  const [filas] = await duenio.query('SELECT nombre, tipo_solicitud, importe_fijo FROM servicio ORDER BY id');
  ok('con importes se guardan los tres servicios, también al importar dos veces',
    igual(filas.map((f) => [f.nombre, f.tipo_solicitud, Number(f.importe_fijo)]),
      [['Obras y mantenimiento', 'presupuesto', 65], ['Piscinas', 'presupuesto', 70], ['Socorrismo', 'socorrismo', 80]]), filas);
}

async function administradorSinConsola() {
  seccion('Administrador sin consola (crear-admin --sql)');
  const [uno, dos] = [0, 1].map(() => crypto.randomBytes(14).toString('base64url'));
  const ejecutar = (...lineas) => spawnSync(process.execPath, ['herramientas/crear_admin.js', '--sql'], {
    cwd: a.CONTROLADOR, env: a.entorno(BD, { BD_HOST: '127.0.0.1', BD_PUERTO: '1' }), // si tocara la base, fallaría
    input: `${lineas.join('\n')}\n`, encoding: 'utf8', timeout: 60000
  });
  const sentenciaDe = (r) => r.stdout.split(/\r?\n/).find((l) => l.startsWith('INSERT INTO administrador'));
  const administradores = async () => (await duenio.query('SELECT usuario, contrasena_hash FROM administrador'))[0];

  let r = ejecutar('jefa', uno, uno);
  const sentencia = sentenciaDe(r);
  ok('escribe la sentencia SQL sin usar la base de datos', r.status === 0 && Boolean(sentencia), [r.status, r.stderr, r.stdout]);
  const HASH = "'\\$2[aby]\\$10\\$[./A-Za-z0-9]{53}'";
  ok('lleva el usuario y el hash, nunca la contraseña',
    new RegExp(`^INSERT INTO administrador \\(usuario, contrasena_hash\\) VALUES \\('jefa', ${HASH}\\) ON DUPLICATE KEY UPDATE contrasena_hash = ${HASH};$`).test(sentencia)
    && !r.stdout.includes(uno) && !r.stderr.includes(uno), r.stdout);
  r = ejecutar("o'brien", uno, uno);
  ok('un usuario con comillas se rechaza y no escribe nada',
    r.status === 1 && !sentenciaDe(r) && r.stderr.includes('No se ha guardado') && r.stderr.includes('solo puede llevar'), [r.status, r.stderr]);
  r = ejecutar('jefa', uno, dos);
  ok('contraseñas distintas: se rechazan igual que en el modo normal',
    r.status === 1 && !sentenciaDe(r) && r.stderr.includes('no coinciden'), [r.status, r.stderr]);

  await duenio.query(sentencia);
  const primera = await administradores();
  ok('ejecutada en la base crea el administrador y solo guarda el hash',
    primera.length === 1 && primera[0].usuario === 'jefa' && !primera[0].contrasena_hash.includes(uno), primera);
  await duenio.query(sentenciaDe(ejecutar('jefa', dos, dos)));
  const segunda = await administradores();
  ok('ejecutada otra vez con otra contraseña la cambia, sin duplicar',
    segunda.length === 1 && segunda[0].contrasena_hash !== primera[0].contrasena_hash, segunda);
  administrador = { usuario: 'jefa', clave: dos };
}

async function servidorEnProduccion() {
  seccion('Servidor en producción con un usuario de la base de permisos mínimos');
  const app = a.usuarioDeLaApp();
  if (app.minimo) {
    const comoApp = await a.conectar({ user: app.user, password: app.password, database: BD });
    try {
      const resultado = async (sql) => { try { await comoApp.query(sql); return 'permitido'; } catch (e) { return e.code; } };
      const intentos = [await resultado('DROP TABLE servicio'), await resultado('CREATE TABLE prueba_ddl (i int)'),
        await resultado('ALTER TABLE servicio ADD COLUMN extra int'), await resultado('TRUNCATE TABLE sesion'),
        await resultado('SELECT 1 FROM monfergra.servicio')];
      ok('el usuario de la base no puede borrar, crear ni modificar tablas, ni mirar otra base',
        intentos.every((c) => /^ER_(TABLEACCESS|DBACCESS)_DENIED_ERROR$/.test(c)), intentos);
    } finally { await comoApp.end(); }
  } else console.log('   (omitido: las pruebas no han podido crear el usuario de permisos mínimos)');

  const carpeta = path.join(a.carpetaDeSubidas(), 'datos', 'subidas'); // todavía no existe
  const delCodigo = path.join(a.CONTROLADOR, 'subidas');
  const antes = a.contenido(delCodigo);
  await duenio.query("INSERT INTO sesion (id, datos, caduca) VALUES ('caducada-de-prueba', '{}', NOW() - INTERVAL 1 DAY)");
  servidor = new a.Servidor(BD, { NODE_ENV: 'production', SESION_SECRETO: SECRETO_LARGO, PROXY: '1', PASARELA_DEMO: 'si',
    CORREO_MODO: 'archivo', CORREO_DE: 'web@monfergra.test', CORREO_AVISOS: 'equipo@monfergra.test', CARPETA_SUBIDAS: carpeta });
  const s = servidor;
  if (!await s.esperar()) throw new Error(`el servidor no arranca: ${s.texto}`);
  const avisos = s.texto.split(/\r?\n/).filter((l) => l.startsWith('Aviso'));
  ok('arranca en producción con la base y el usuario del hosting; solo avisa del pago de demostración y del correo en modo archivo',
    avisos.length === 2 && avisos.some((l) => l.includes('PASARELA_DEMO')) && avisos.some((l) => l.includes('modo «archivo»')), s.texto);
  ok('al arrancar borra las sesiones caducadas (permiso DELETE)',
    await cuantos("SELECT COUNT(*) FROM sesion WHERE id = 'caducada-de-prueba'") === 0);

  // Visitante: carrito, foto, pedido y pago de demostración
  const v = new a.Cliente();
  let [e, r] = await v.pedir('GET', '/servicios');
  const catalogo = r.data;
  ok('el catálogo sale de servicios_produccion.sql',
    e === 200 && igual(catalogo.map((x) => [x.nombre, Number(x.importe_fijo)]),
      [['Obras y mantenimiento', 65], ['Piscinas', 70], ['Socorrismo', 80]]), r);
  const idDe = (nombre) => catalogo.find((x) => x.nombre === nombre).id;
  const LINEA = { nombre: 'Ana', telefono: '600123456', correo: 'a@b.es', privacidad: true, servicio_id: idDe('Piscinas'),
    localidad: 'Roquetas', descripcion: 'x' };
  const SOCORRO = { nombre: 'Ana', telefono: '+34 600 123 456', correo: 'a@b.es', privacidad: true, servicio_id: idDe('Socorrismo'),
    direccion_piscina: 'C/ Mar', fecha_inicio: enDias(200), fecha_fin: enDias(201), horario: '10-20' };
  [e, r] = await v.pedir('POST', '/carrito', LINEA);
  const linea = r.data.id;
  ok('subir una foto a la carpeta de subidas, que no existía',
    e === 201 && (await v.pedir('POST', `/carrito/${linea}/fotos`, undefined, { crudo: a.formulario({}, 1) }))[0] === 201);
  ok('línea de socorrismo', await v.estado('POST', '/carrito', SOCORRO) === 201);
  [e, r] = await v.pedir('POST', '/carrito', LINEA);
  ok('quitar una línea (DELETE)', e === 201 && await v.estado('DELETE', `/carrito/${r.data.id}`) === 200);
  [e, r] = await v.pedir('POST', '/pedidos', FACTURA);
  ok('el pedido suma los importes del catálogo', e === 201 && Number(r.data.total) === 150, r);
  const { pedido_id: pedido, total } = r.data;
  await v.pedir('POST', '/pagos', { pedido_id: pedido, importe: total, resultado: 'rechazado' });
  [e, r] = await v.pedir('POST', '/pagos', { pedido_id: pedido, importe: total });
  ok('pago de demostración aceptado, con la URL de su factura',
    e === 201 && r.data.estado === 'aceptado' && r.data.factura_url === `/api/pedidos/${pedido}/factura`, r);
  const [ef, pdf] = await v.pedir('GET', r.data.factura_url, undefined, { rutaCompleta: true });
  ok('la factura sale en PDF', ef === 200 && Buffer.isBuffer(pdf) && pdf.subarray(0, 5).toString() === '%PDF-', ef);

  // Administrador creado con crear-admin --sql
  const adm = new a.Cliente();
  ok('el administrador creado con --sql entra',
    await adm.estado('POST', '/auth/admin/login', { usuario: administrador.usuario, contrasena: administrador.clave }) === 200);
  const pendientes = async () => (await adm.pedir('GET', '/admin/solicitudes?estado=pendiente'))[1].data;
  const mias = (await pendientes()).filter((f) => f.pedido_id === pedido);
  const pres = mias.find((f) => f.tipo_solicitud === 'presupuesto');
  const soco = mias.find((f) => f.tipo_solicitud === 'socorrismo');
  const [efoto, imagen] = await adm.pedir('GET', pres.fotos[0].url, undefined, { rutaCompleta: true });
  ok('el panel enseña las dos solicitudes y la foto', mias.length === 2 && efoto === 200 && Buffer.isBuffer(imagen) && imagen.equals(a.png()), [mias.length, efoto]);
  let ed;
  [e] = await adm.pedir('PATCH', `/admin/solicitudes/${pres.id}/confirmar`, { fecha_hora: `${enDias(3)}T10:30` });
  [ed, r] = await adm.pedir('GET', `/admin/solicitudes/${pres.id}/documento`);
  ok('confirmar la cita emite su PDF', e === 200 && ed === 200 && r.subarray(0, 5).toString() === '%PDF-', [e, ed]);
  ok('confirmar y completar el socorrista',
    await adm.estado('PATCH', `/admin/solicitudes/${soco.id}/confirmar`, {}) === 200
    && await adm.estado('PATCH', `/admin/solicitudes/${soco.id}/completar`) === 200);

  const oferta = { servicio_id: idDe('Piscinas'), titulo: 'Prueba', tipo_descuento: 'porcentaje', valor: 10,
    fecha_inicio: enDias(-30), fecha_fin: enDias(365) };
  [e, r] = await adm.pedir('POST', '/admin/ofertas', oferta);
  const oid = r.data?.id;
  ok('ofertas: alta, edición, desactivar y borrar', e === 201
    && await adm.estado('PUT', `/admin/ofertas/${oid}`, { ...oferta, titulo: 'Otra' }) === 200
    && await adm.estado('PATCH', `/admin/ofertas/${oid}/activa`, { activa: false }) === 200
    && await adm.estado('DELETE', `/admin/ofertas/${oid}`) === 200, [e, r]);
  [e, r] = await adm.pedir('POST', '/admin/obras', undefined,
    { crudo: a.formulario({ servicio_id: idDe('Piscinas'), titulo: 'Obra de prueba', anio: 2025, destacada: 'on' }, 2) });
  const obra = r.data?.id;
  const [ei] = await new a.Cliente().pedir('GET', r.data.fotos[0].url, undefined, { rutaCompleta: true });
  ok('obras: alta con 2 fotos, imagen pública y borrado', e === 201 && ei === 200 && await adm.estado('DELETE', `/admin/obras/${obra}`) === 200, [e, ei]);

  // Segundo pedido, rechazado por el administrador
  await v.pedir('POST', '/carrito', LINEA);
  const { pedido_id: otro, total: totalOtro } = (await v.pedir('POST', '/pedidos', FACTURA))[1].data;
  await v.pedir('POST', '/pagos', { pedido_id: otro, importe: totalOtro });
  const rechazable = (await pendientes()).find((f) => f.pedido_id === otro);
  ok('rechazar una solicitud pendiente',
    (await adm.pedir('PATCH', `/admin/solicitudes/${rechazable.id}/rechazar`))[1].data?.estado === 'rechazada');

  await v.pedir('POST', '/contacto', CONTACTO);
  const contacto = (await adm.pedir('GET', '/admin/contactos'))[1].data[0].id;
  ok('contacto: se guarda y se marca como respondido', await adm.estado('PATCH', `/admin/contactos/${contacto}/respondido`) === 200);
  ok('encuesta: se guarda y se publica',
    await v.estado('POST', '/encuestas', { servicio_id: idDe('Piscinas'), puntuacion: 5, comentario: 'Bien' }) === 201
    && await adm.estado('PATCH', `/admin/encuestas/${(await adm.pedir('GET', '/admin/encuestas'))[1].data[0].id}`, { publicada: true }) === 200);
  await v.pedir('POST', '/chat/mensajes', { nombre: 'Pepe', contenido: 'Hola' });
  const chat = (await adm.pedir('GET', '/admin/chats'))[1].data.chats.find((c) => c.nombre === 'Pepe').id;
  ok('chat: el administrador responde', await adm.estado('POST', `/admin/chats/${chat}/mensajes`, { contenido: 'Hola' }) === 201);
  ok('el histórico de pagos suma lo aceptado', (await adm.pedir('GET', '/admin/historicos/pagos'))[1].data.suma === '220.00');

  // Cliente: lo que hizo como visitante pasa a su cuenta
  [e, r] = await v.pedir('POST', '/auth/registro', REGISTRO);
  const suyos = (await v.pedir('GET', '/mi/pedidos'))[1].data?.map((p) => p.id) || [];
  ok('registro: sus pedidos pasan a la cuenta', e === 201 && suyos.includes(pedido) && suyos.includes(otro), [e, r, suyos]);
  ok('cambiar la contraseña, salir y volver a entrar',
    await v.estado('PUT', '/mi/contrasena', { actual: REGISTRO.contrasena, nueva: 'otra-clave-2' }) === 200
    && await v.estado('POST', '/auth/logout') === 200
    && await new a.Cliente().estado('POST', '/auth/login', { correo: REGISTRO.correo, contrasena: 'otra-clave-2' }) === 200);
  ok('las sesiones se guardan en la base', await cuantos('SELECT COUNT(*) FROM sesion') >= 2);

  const https = new a.Cliente();
  await https.pedir('POST', '/carrito', LINEA, { extra: { 'X-Forwarded-Proto': 'https' } });
  ok('detrás de un proxy con HTTPS: cookie Secure y HSTS',
    /;\s*secure/i.test(https.cabeceras.get('set-cookie') || '') && https.cabeceras.has('strict-transport-security'), [...https.cabeceras]);

  const rutasFoto = (await duenio.query('SELECT ruta FROM foto_solicitud'))[0].map((x) => x.ruta);
  const listar = (sub) => (fs.existsSync(path.join(carpeta, sub)) ? fs.readdirSync(path.join(carpeta, sub)) : []);
  ok('fotos, PDF y correos van a CARPETA_SUBIDAS y no a controlador/subidas',
    rutasFoto.length >= 1 && rutasFoto.every((x) => fs.existsSync(path.join(carpeta, x)))
    && listar('documentos').some((d) => d.startsWith('FAC-')) && listar('documentos').some((d) => d.startsWith('PRE-'))
    && listar('correos').length > 0 && igual(a.contenido(delCodigo), antes), { rutasFoto, documentos: listar('documentos'), correos: listar('correos') });
  ok('el servidor no registró ningún error de la base (permisos incluidos)',
    !/ER_[A-Z_]+|command denied|Access denied/i.test(s.texto), s.texto);
}

module.exports = async function bateriaDeHosting() {
  try {
    for (const parte of [esquemaParaHosting, losServicios, administradorSinConsola, servidorEnProduccion]) {
      try { await parte(); } catch (e) { ok(`no se ha podido completar «${parte.name}»`, false, e.stack); }
    }
  } finally {
    if (servidor) await servidor.parar();
    if (duenio) await duenio.end();
    await a.borrarBase(BD);
  }
};
