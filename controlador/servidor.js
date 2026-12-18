// Servidor del controlador de MONFERGRA: sirve la API y la carpeta vista/.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
// Hora de España salvo que el .env diga otra (TZ). De ella dependen «hoy», las ofertas vigentes, las fechas de
// las citas y las de los PDF; sin esto se usaba la del hosting, que suele estar en UTC. La base usa la misma
// (modelos/conexion.js).
process.env.TZ ||= 'Europe/Madrid';
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const { fallo } = require('./respuestas');
const { registrar } = require('./logica/registro');

const PUERTO = process.env.PUERTO || process.env.PORT || 3000; // PORT: lo que da el hosting
const PRODUCCION = process.env.NODE_ENV === 'production';
// Un pedido sin pagar se cancela pasados estos días y se borran sus fotos (decisión del 12/12)
const DIAS_PARA_PAGAR = 7;
// Hash de la contraseña de la antigua semilla de administrador (bd/semilla_admin_local.sql, ya borrada). Sigue
// en el historial del repositorio, así que esa contraseña no protege nada: un administrador con ella no vale.
const HASH_SEMILLA_ANTIGUA = '$2b$10$pGoDhIk1Oan6IwY8v/RGSO/9594lJiUc2pgQkYOCcH.2CsaZbpnqK';

// Lo que el controlador espera encontrar en la base de datos además de las tablas del modelo
// (cambios posteriores a la primera versión), con el script de modelo/ que lo trae a una base que ya existe.
// La migración incluye todas las actualizaciones de v2. Si la base ya es v2, solo se piden
// las que falten, en orden de fecha. Las sesiones se comprueban aparte.
const A_09_12 = 'actualizar_09-12.sql', A_14_12 = 'actualizar_14-12.sql';
const V2 = 'migrar_a_v2.sql', A_16_12 = 'actualizar_16-12.sql';
const A_18_12 = 'actualizar_18-12.sql';
const nuevas = {
  administrador: ['activo', 'fecha_alta', 'ultimo_acceso'],
  cliente: ['nif', 'direccion', 'ultimo_acceso'],
  pedido: ['cliente_id', 'telefono', 'fecha_pago', 'fecha_cancelacion', 'motivo_cancelacion'],
  solicitud: ['importe_base', 'descuento', 'oferta_titulo', 'cobrada', 'fecha_rechazo', 'rechazada_por',
    'fecha_completada', 'completada_por'],
  documento: ['anio', 'secuencia', 'importe'],
  pago: ['simulado'],
  encuesta: ['cliente_id', 'fecha_revision', 'revisada_por'],
  oferta: ['fecha_creacion'],
  obra_realizada: ['actualizada_por', 'fecha_actualizacion'],
  contador_documento: ['tipo', 'anio', 'ultimo'],
  actividad: ['administrador_id', 'cliente_id', 'accion', 'entidad', 'entidad_id', 'detalle'],
  correo_enviado: ['tipo', 'destinatario', 'asunto', 'modo', 'enviado', 'motivo', 'pedido_id', 'solicitud_id', 'documento_id']
};
const anterior = { tabla: 'visitante' };
const ESQUEMA_NECESARIO = [
  ...['contacto_nombre', 'contacto_correo', 'contacto_telefono'].map((columna) => ({ tabla: 'solicitud', columna, script: A_09_12 })),
  { tabla: 'administrador', columna: 'correo', script: A_14_12 },
  // C4: datos de facturación de cada pedido. I4: cuándo se aceptaron las condiciones y la privacidad.
  ...['factura_nombre', 'factura_correo', 'factura_nif', 'factura_direccion', 'fecha_acepta_condiciones']
    .map((columna) => ({ tabla: 'pedido', columna, script: A_14_12 })),
  ...['mensaje_contacto', 'solicitud', 'cliente'].map((tabla) => ({ tabla, columna: 'fecha_acepta_privacidad', script: A_14_12 })),
  // M3: la hora de la visita como datetime (timestamp no pasa de 2038). M15: un documento de cada tipo por origen.
  { tabla: 'solicitud_presupuesto', columna: 'fecha_hora_visita', tipo: 'datetime', script: A_14_12 },
  { tabla: 'documento', indice: 'uq_documento_pedido', columnas: ['tipo', 'pedido_id'], script: A_14_12 },
  { tabla: 'documento', indice: 'uq_documento_solicitud', columnas: ['tipo', 'solicitud_id'], script: A_14_12 },
  { tabla: 'documento', indice: 'uq_documento_serie', columnas: ['tipo', 'anio', 'secuencia'], script: V2 },
  { tabla: 'administrador', indice: 'uq_administrador_correo', columnas: ['correo'], script: V2 },
  ...['devuelta_en', 'devuelta_por'].map((columna) => ({ tabla: 'solicitud', columna, script: A_16_12 })),
  { tabla: 'cliente', columna: 'persona_contacto', script: A_18_12 },
  ...Object.entries(nuevas).flatMap(([tabla, columnas]) => columnas.map((columna) => ({ tabla, columna, script: V2 })))
];
// «solicitud.contacto_nombre», «solicitud_presupuesto.fecha_hora_visita (datetime)», «documento: clave uq_…»
function requisito(r) {
  if (!r.indice) return `${r.tabla}.${r.columna}${r.tipo ? ` (${r.tipo})` : ''}`;
  const clave = `${r.tabla}: clave ${r.indice}`;
  if (!r.distinta) return clave;
  return `${clave} (ya hay un índice con ese nombre que no es una clave única sobre ${r.columnas.join(' y ')}: bórralo y vuelve a importar)`;
}

// En producción una base desactualizada impide arrancar; en desarrollo solo avisa.
// Sin esquema v2 no se programan cancelaciones.
async function comprobarEsquema() {
  let faltan;
  let hayV1;
  try {
    // La tabla antigua invierte el criterio normal: su presencia exige migrar.
    const ausentes = await require('./modelos/esquemaModelo').faltan([...ESQUEMA_NECESARIO, anterior]);
    hayV1 = !ausentes.includes(anterior);
    faltan = ausentes.filter((r) => r !== anterior);
  }
  catch (e) {
    const causa = `no se puede leer la base de datos (${e.code || e.message})`;
    if (PRODUCCION) throw new Error(causa);
    console.warn(`Aviso: ${causa}.`);
    return false;
  }
  if (!faltan.length && !hayV1) return true;
  const lista = faltan.map(requisito);
  if (hayV1) lista.push('todavía existe la tabla ' + anterior.tabla);
  const previa = faltan.some((r) => (hayV1 || r.columna) && (r.script === A_09_12 || r.script === A_14_12));
  const actualizaciones = [A_16_12, A_18_12];
  const soloActualizaciones = !hayV1 && faltan.every((r) => actualizaciones.includes(r.script));
  const pendientes = actualizaciones.filter((script) => faltan.some((r) => r.script === script));
  const importar = soloActualizaciones ? `Importa modelo/${pendientes.join(' y después modelo/')}.` : previa
    ? `Importa primero modelo/${A_09_12} y modelo/${A_14_12}, y después modelo/${V2}.`
    : `Importa modelo/${V2}.`;
  const aviso = `la base de datos no está al día (${lista.join(', ')}). ${importar}`;
  if (PRODUCCION) throw new Error(aviso);
  console.warn(`Aviso: ${aviso}`);
  return false;
}

// Un administrador con la contraseña de la antigua semilla impide arrancar en producción; en desarrollo, aviso.
async function comprobarAdministradores() {
  const usuarios = await require('./modelos/administradorModelo').usuariosConHash(HASH_SEMILLA_ANTIGUA);
  if (!usuarios.length) return;
  const aviso = `el administrador ${usuarios.join(', ')} tiene la contraseña de la antigua semilla, que está en el `
    + 'historial del repositorio. Cámbiala con npm run crear-admin.';
  if (PRODUCCION) throw new Error(aviso);
  console.warn(`Aviso: ${aviso}`);
}

async function limpiarAntiguos() {
  const { archivos } = await require('./modelos/conservacionModelo').borrarCaducados();
  const pdf = require('./almacen/documentos');
  const fotos = require('./almacen/fotos');
  // La transacción ya terminó. Un archivo inaccesible no impide borrar los demás.
  for (const ruta of archivos.pdf) await pdf.borrar(ruta).catch(registrar);
  for (const id of archivos.solicitudes) await fotos.borrarDeSolicitud(id).catch(registrar);
}

// Pedidos sin pagar en DIAS_PARA_PAGAR días: se cancelan y se borran sus fotos. Así no se guardan para siempre
// fotos de casas de quien no llegó a pagar, ni se paga meses después con el importe de entonces.
async function cancelarSinPagar() {
  const solicitudes = await require('./modelos/pedidoModelo').cancelarSinPagar(DIAS_PARA_PAGAR);
  const fotos = require('./almacen/fotos');
  for (const id of solicitudes) await fotos.borrarDeSolicitud(id);
}

// Secreto que firma la cookie de sesión. En producción tiene que ser propio y largo.
function secretoDeSesion() {
  const secreto = process.env.SESION_SECRETO || '';
  if (PRODUCCION && secreto.length < 32)
    throw new Error('En producción SESION_SECRETO debe ser aleatorio y de 32 caracteres o más (ver .env.ejemplo).');
  return secreto || crypto.randomBytes(32).toString('hex');
}

// Sesiones en la base de datos (modelo/sesiones.sql): sobreviven a un reinicio y caducan solas.
// En desarrollo, si no se puede, se quedan en memoria con un aviso. SESIONES=memoria lo fuerza.
async function almacenDeSesiones() {
  if (!PRODUCCION && process.env.SESIONES === 'memoria') return undefined;
  const sesiones = require('./modelos/sesionModelo');
  try { await sesiones.borrarCaducadas(); }
  catch (e) {
    const causa = e.code === 'ER_NO_SUCH_TABLE' ? 'falta importar modelo/sesiones.sql'
      : `no se puede usar la base de datos (${e.code || e.message})`;
    if (PRODUCCION) throw new Error(`No se pueden guardar las sesiones: ${causa}.`);
    console.warn(`Aviso: ${causa}. Las sesiones quedan en memoria y se pierden al reiniciar.`);
    return undefined;
  }
  setInterval(() => sesiones.borrarCaducadas().catch(registrar), 60 * 60 * 1000).unref();
  const Almacen = require('./almacen/sesiones');
  return new Almacen();
}

async function arrancar() {
  const correo = require('./logica/correo');
  const correoModelo = require('./modelos/correoModelo');
  correo.alEnviar(correoModelo.anotar);
  const secret = secretoDeSesion();
  const alDia = await comprobarEsquema();
  const store = await almacenDeSesiones();
  await require('./modelos/conexion').prepararZona().catch(registrar);
  try { await comprobarAdministradores(); }
  catch (e) {
    if (PRODUCCION || alDia) throw e;
    registrar(e);
  }
  if (alDia) {
    await cancelarSinPagar().catch(registrar);
    await limpiarAntiguos().catch(registrar);
    setInterval(() => limpiarAntiguos().catch(registrar), 60 * 60 * 1000).unref();
    setInterval(() => cancelarSinPagar().catch(registrar), 60 * 60 * 1000).unref();
  }
  if (require('./logica/pasarela').demoEnProduccion())
    console.warn('Aviso: PASARELA_DEMO=si en producción. Los pagos son SIMULADOS: no se cobra nada y las facturas lo indican.');
  const modoDeCorreo = require('./logica/correo').modo();
  if (PRODUCCION && modoDeCorreo !== 'smtp') // sin esto, una web publicada sin correo no avisa a nadie de que no envía nada
    console.warn(`Aviso: el correo está en modo «${modoDeCorreo}»: no se envían justificantes ni confirmaciones al cliente. Para enviarlos: CORREO_MODO=smtp y SMTP_* en el .env (se prueba con npm run probar-correo).`);
  const app = express();
  app.disable('x-powered-by');
  // Solo si hay un proxy delante (Apache, hosting): así la IP de quien se conecta y HTTPS son los reales
  const proxy = process.env.PROXY;
  if (proxy) app.set('trust proxy', /^\d+$/.test(proxy) ? Number(proxy) : proxy);

  // Cabeceras de seguridad. La vista no usa nada externo ni código en línea, así que la política es estricta:
  // solo se carga lo que sirve este mismo servidor.
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'SAMEORIGIN',
      'Referrer-Policy': 'same-origin',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; "
        + "form-action 'self'; frame-ancestors 'self'"
    });
    if (PRODUCCION && req.secure) res.set('Strict-Transport-Security', 'max-age=15552000'); // solo por HTTPS
    next();
  });
  // Las respuestas de la API no se guardan en caché (las imágenes públicas de obras sí)
  app.use('/api', (req, res, next) => {
    if (!req.path.startsWith('/obras/imagenes/')) res.set('Cache-Control', 'no-store');
    next();
  });
  // Contra CSRF: lo que cambia algo solo se acepta si sale de esta misma web (ver middleware/origen.js)
  app.use('/api', require('./middleware/origen').mismaWeb);

  app.use(express.json());
  app.use((req, res, next) => { req.body ??= {}; next(); }); // sin cuerpo: objeto vacío, no un error
  app.use('/api', session({
    store,
    secret,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: 'auto' } // Secure cuando se entra por HTTPS
  }));
  app.use('/api', require('./middleware/caducidad').caducidadMaxima);

  // Comprobación rápida de que la API responde
  app.get('/api/salud', (req, res) => res.json({ ok: true, data: { estado: 'activo' } }));
  app.use('/api', require('./rutas'));

  // Vista (archivos de Juan, solo se leen)
  app.use(express.static(path.join(__dirname, '..', 'vista')));

  // Rutas /api desconocidas
  app.use('/api', (req, res) => fallo(res, 'Ruta no encontrada', 404));

  // Errores no controlados
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    // Errores de la propia petición (JSON mal escrito, demasiado grande…): no son un fallo del servidor
    if (err.type === 'entity.parse.failed') return fallo(res, 'Los datos enviados no son un JSON válido.', 400);
    if (err.type === 'entity.too.large') return fallo(res, 'Los datos enviados son demasiado grandes.', 413);
    const estado = err.status || err.statusCode;
    if (estado >= 400 && estado < 500) return fallo(res, 'Petición no válida.', estado);
    registrar(err);
    fallo(res, 'Error interno del servidor');
  });

  const fotos = require('./almacen/fotos');
  fotos.limpiarAntiguas();
  setInterval(() => fotos.limpiarAntiguas(), 60 * 60 * 1000).unref();

  app.listen(PUERTO, (err) => {
    if (err) {
      console.error(err.code === 'EADDRINUSE'
        ? `El puerto ${PUERTO} ya está ocupado. ¿Hay otro servidor abierto?` : err);
      process.exit(1);
    }
    console.log(`MONFERGRA en http://localhost:${PUERTO}`);
  });
}

arrancar().catch((e) => { console.error(`No se ha podido arrancar: ${e.message}`); process.exit(1); });
