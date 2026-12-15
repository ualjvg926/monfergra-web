// Envía un correo de prueba, con dos PDF de ejemplo, usando la misma configuración (.env) que la web.
//   npm run probar-correo -- destino@correo.es     (sin destino, usa la primera dirección de CORREO_AVISOS)
// Sirve para comprobar el envío de verdad antes de la demostración o al cambiar de cuenta de correo: usuario y
// contraseña, puerto y cifrado, remitente y cómo salen en los PDF los datos de la empresa (EMPRESA_*).
// Nunca escribe la contraseña. Termina con 0 si el correo se ha entregado (o guardado, en modo «archivo») y con 1 si no.
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const correo = require('../logica/correo');
const documentos = require('../logica/documentos');
const smtp = require('../logica/smtp');
const { RAIZ } = require('../almacen/fotos');

const env = process.env;
const ASUNTO = 'Prueba de correo de MONFERGRA';
const TEXTO = [
  'Hola,',
  '',
  'Este es un correo de prueba de la web de MONFERGRA. Si lo estás leyendo, el envío funciona.',
  '',
  'Lleva dos PDF de ejemplo con datos inventados: un justificante de pago y una confirmación de cita. Ábrelos para ver cómo',
  'salen los datos de la empresa en la cabecera.',
  '',
  'No hace falta responder.'
].join('\n');

// Qué suele estar mal según lo que cuente el servidor de correo o el sistema (la primera que encaje)
const CONSEJOS = [
  [/desactivado/i, 'Pon CORREO_MODO=smtp en controlador/.env (o CORREO_MODO=archivo para guardar los correos como .eml, sin servidor) y vuelve a probar.'],
  [/CORREO_DE/, 'Pon CORREO_DE con la dirección desde la que se envía: la misma cuenta de SMTP_USUARIO.'],
  [/SMTP_HOST/, 'Falta SMTP_HOST: el servidor de correo saliente que da el proveedor, por ejemplo smtp.tudominio.es.'],
  [/no hay destinatario|no válida/i, 'Escribe una dirección completa, por ejemplo nombre@dominio.es.'],
  [/sin cifrar|STARTTLS/i, 'El servidor no ofrece cifrado en ese puerto y, por seguridad, no se manda la contraseña. Prueba con el puerto 587 (STARTTLS) o el 465 (TLS directo).'],
  [/identificación compatible/i, 'El servidor no admite los métodos PLAIN ni LOGIN. Pregunta al proveedor qué método de acceso usa.'],
  [/wrong version number|packet length|ssl3|record layer/i, 'Parece que se usa TLS directo en un puerto que espera STARTTLS, o al revés. Con el 587 pon SMTP_SEGURO=false; con el 465, SMTP_SEGURO=true.'],
  [/certificate|certificado|altnames|self[- ]signed|unable to verify/i, 'El certificado del servidor no encaja con SMTP_HOST. Se comprueba siempre y no se puede desactivar: usa el nombre exacto del servidor que da el proveedor.'],
  [/ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|EHOSTUNREACH|tiempo agotado|cerrado la conexión/i, 'No se llega al servidor de correo. Revisa SMTP_HOST y SMTP_PUERTO (587 o 465) y que el hosting o la red dejen salir por ese puerto.'],
  [/\b53[045]\b/, 'Usuario o contraseña rechazados. Revisa SMTP_USUARIO y SMTP_CLAVE; con Gmail u Outlook hace falta una contraseña de aplicación, no la normal.'],
  [/\b55\d\b/, 'El servidor ha rechazado el mensaje o la dirección. Suele ser que CORREO_DE no es una dirección de esa cuenta o que el destino no existe.']
];
const consejo = (motivo) => (CONSEJOS.find(([patron]) => patron.test(motivo)) || [])[1];

const dos = (n) => String(n).padStart(2, '0');
const fechaBd = (f, hora) => `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())} ${hora ?? `${dos(f.getHours())}:${dos(f.getMinutes())}:${dos(f.getSeconds())}`}`;
const linea = (etiqueta, valor) => console.log(`  ${etiqueta.padEnd(18)}${valor}`);

// Los dos PDF de ejemplo, con los datos de empresa del .env y datos inventados del cliente
function pdfsDeEjemplo(destino) {
  const hoy = new Date();
  const manana = new Date(hoy.getTime() + 24 * 60 * 60 * 1000);
  const emision = fechaBd(hoy);
  return [
    { nombre: 'prueba-justificante.pdf', tipo: 'application/pdf', contenido: documentos.justificante({
      numero: 'FAC-PRUEBA', fechaEmision: emision, pedido: { id: 0 }, simulado: true,
      visitante: { nombre: 'Cliente de prueba', direccion: 'Calle de prueba 1, Roquetas de Mar', nif: '', correo: destino },
      solicitudes: [{ id: 0, servicio: 'Piscinas', tipo_solicitud: 'presupuesto', importe: '50.00', localidad: 'Roquetas de Mar' }],
      pago: { numero_operacion: 'SIM-PRUEBA', fecha: emision, importe: '50.00' } }) },
    { nombre: 'prueba-cita.pdf', tipo: 'application/pdf', contenido: documentos.cita({
      numero: 'PRE-PRUEBA', fechaEmision: emision,
      solicitud: { id: 0, servicio: 'Piscinas', tipo_solicitud: 'presupuesto', visitante_nombre: 'Cliente de prueba',
        visitante_correo: destino, visitante_telefono: '600000000', localidad: 'Roquetas de Mar',
        descripcion: 'Cita de ejemplo para la prueba del correo.', fecha_hora_visita: fechaBd(manana, '10:00:00') } }) }
  ];
}

function mostrarConfiguracion(modo, destino) {
  console.log('Prueba de correo de MONFERGRA\n');
  linea('Modo', { smtp: 'smtp (entrega de verdad)', archivo: 'archivo (guarda un .eml, no envía nada)',
    desactivado: 'desactivado (no envía nada)' }[modo]);
  if (modo === 'smtp') {
    const puerto = Number(env.SMTP_PUERTO) || 587;
    const seguro = env.SMTP_SEGURO === undefined || env.SMTP_SEGURO === '' ? puerto === 465 : env.SMTP_SEGURO === 'true';
    linea('Servidor', `${env.SMTP_HOST || '(falta SMTP_HOST)'}, puerto ${puerto}, ${seguro ? 'TLS desde el principio' : 'STARTTLS si lo ofrece'}`);
    linea('Identificación', env.SMTP_USUARIO ? `usuario ${env.SMTP_USUARIO}, contraseña ${env.SMTP_CLAVE ? 'puesta' : 'SIN PONER'}`
      : 'sin usuario (servidor local)');
  }
  linea('Remitente', `${env.CORREO_DE_NOMBRE || 'MONFERGRA'} <${correo.remitente() || '(falta CORREO_DE)'}>`);
  linea('Destino', destino);
  linea('Avisos internos', correo.avisos().join(', ') || 'sin configurar (CORREO_AVISOS)');
  const e = documentos.empresa();
  const sinPoner = [['nif', 'EMPRESA_NIF'], ['direccion', 'EMPRESA_DIRECCION'], ['telefono', 'EMPRESA_TELEFONO'],
    ['correo', 'EMPRESA_CORREO']].filter(([clave]) => !e[clave]).map(([, nombre]) => nombre);
  linea('Datos en los PDF', sinPoner.length
    ? `nombre «${e.nombre}»; sin poner: ${sinPoner.join(', ')} (no saldrán en los PDF)`
    : `nombre «${e.nombre}», NIF, dirección, teléfono y correo`);
}

async function main() {
  const modo = correo.modo();
  const destino = (process.argv.slice(2).find((a) => a.includes('@')) || correo.avisos()[0] || '').trim();
  if (!destino) throw new Error('indica a qué dirección enviar la prueba, por ejemplo: npm run probar-correo -- tucorreo@ejemplo.es');
  if (!smtp.direccionSegura(destino)) throw new Error(`«${destino}» no es una dirección de correo válida`);
  mostrarConfiguracion(modo, destino);

  const registro = console.error;
  console.error = () => {}; // enviar() apunta el fallo en el registro; aquí se cuenta una sola vez, más abajo
  let r;
  try { r = await correo.enviar({ tipo: 'prueba', para: destino, asunto: ASUNTO, texto: TEXTO, adjuntos: pdfsDeEjemplo(destino) }); }
  finally { console.error = registro; }

  console.log('');
  if (r.enviado && r.modo === 'archivo') {
    const carpeta = path.join(RAIZ, 'correos');
    const ultimo = fs.readdirSync(carpeta).filter((f) => f.endsWith('.eml')).sort().pop();
    console.log(`Correo guardado en ${path.join(carpeta, ultimo)}`);
    console.log('Ábrelo con doble clic para ver el mensaje y sus dos PDF. No se ha enviado nada por internet.');
  } else if (r.enviado) {
    console.log(`Correo entregado al servidor de correo (${env.SMTP_HOST}).`);
    console.log(`Mira la bandeja de entrada de ${destino}; si no aparece en unos minutos, revisa la carpeta de spam.`);
  } else {
    console.log(`No se ha enviado: ${String(r.motivo).replace(/\.$/, '')}.`);
    const ayuda = consejo(String(r.motivo));
    if (ayuda) console.log(`Qué mirar: ${ayuda}`);
    process.exitCode = 1;
  }
}

main().catch((e) => { console.error(`No se ha enviado nada: ${e.message}.`); process.exitCode = 1; });
