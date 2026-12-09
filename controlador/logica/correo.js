// LÓGICA del correo saliente: construye el mensaje (texto + adjuntos PDF) y lo entrega por el transporte elegido.
//   enviar({ para, asunto, texto, adjuntos? }) -> Promise<{ enviado, modo, motivo? }>   NUNCA lanza: un fallo de
//   correo no debe romper un pago ni una confirmación (se escribe en el registro del servidor y ya está).
//     para: una dirección o una lista · adjuntos: [{ nombre, tipo, contenido: Buffer }]
//
// Configuración (.env):
//   CORREO_MODO = smtp | archivo | desactivado
//       smtp        entrega por SMTP (SMTP_HOST, SMTP_PUERTO, SMTP_USUARIO, SMTP_CLAVE, SMTP_SEGURO)
//       archivo     guarda cada correo como .eml en subidas/correos/ (para probar sin servidor de correo)
//       desactivado no envía nada. Es lo que pasa si no se configura nada.
//       Sin CORREO_MODO, si hay SMTP_HOST se usa smtp.
//   CORREO_DE       remitente (por defecto, SMTP_USUARIO si parece un correo)
//   CORREO_DE_NOMBRE  nombre que ve el destinatario (por defecto MONFERGRA)
//   CORREO_AVISOS   dirección interna a la que avisar de contactos y pagos nuevos (opcional)
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const smtp = require('./smtp');
const { RAIZ } = require('../almacen/fotos');

const modo = () => {
  const m = (process.env.CORREO_MODO || '').toLowerCase();
  if (['smtp', 'archivo', 'desactivado'].includes(m)) return m;
  return process.env.SMTP_HOST ? 'smtp' : 'desactivado';
};
const remitente = () => {
  const de = process.env.CORREO_DE || (/@/.test(process.env.SMTP_USUARIO || '') ? process.env.SMTP_USUARIO : '');
  return de.trim();
};
const avisos = () => (process.env.CORREO_AVISOS || '').split(',').map((a) => a.trim()).filter(Boolean);

// ---------- Construcción del mensaje (MIME) ----------
const sinSaltos = (t) => String(t).replace(/[\r\n]+/g, ' ').trim();
const base64 = (buf) => buf.toString('base64').replace(/(.{76})/g, '$1\r\n');

// Un asunto con tildes va codificado en trozos «=?UTF-8?B?…?=» de como mucho 75 caracteres
function asuntoCodificado(asunto) {
  const limpio = sinSaltos(asunto);
  if (/^[\x20-\x7e]*$/.test(limpio)) return limpio;
  const trozos = [];
  let actual = '';
  for (const ch of limpio) {
    if (Buffer.byteLength(actual + ch) > 42) { trozos.push(actual); actual = ''; }
    actual += ch;
  }
  if (actual) trozos.push(actual);
  return trozos.map((t) => `=?UTF-8?B?${Buffer.from(t).toString('base64')}?=`).join('\r\n ');
}

const nombreDeArchivo = (n) => String(n).replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 80) || 'adjunto';

function construir({ de, nombre, para, asunto, texto, adjuntos = [] }) {
  const dominio = de.split('@')[1];
  const cabeceras = [
    `From: ${sinSaltos(nombre).replace(/[^\x20-\x7e]/g, '')} <${de}>`,
    `To: ${para.join(', ')}`,
    `Subject: ${asuntoCodificado(asunto)}`,
    `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${crypto.randomUUID()}@${dominio}>`,
    'MIME-Version: 1.0'
  ];
  const cuerpo = [
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    base64(Buffer.from(texto, 'utf8'))
  ].join('\r\n');
  if (!adjuntos.length) return `${cabeceras.join('\r\n')}\r\n${cuerpo}\r\n`;

  const frontera = `=_${crypto.randomBytes(12).toString('hex')}`;
  const partes = [`--${frontera}\r\n${cuerpo}`];
  for (const a of adjuntos) {
    const nombreAdjunto = nombreDeArchivo(a.nombre);
    partes.push([
      `--${frontera}`,
      `Content-Type: ${a.tipo || 'application/octet-stream'}; name="${nombreAdjunto}"`,
      'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${nombreAdjunto}"`,
      '',
      base64(a.contenido)
    ].join('\r\n'));
  }
  return `${cabeceras.join('\r\n')}\r\nContent-Type: multipart/mixed; boundary="${frontera}"\r\n\r\n`
    + `${partes.join('\r\n')}\r\n--${frontera}--\r\n`;
}

// ---------- Entrega ----------
async function enviar({ para, asunto, texto, adjuntos = [] }) {
  const elegido = modo();
  try {
    if (elegido === 'desactivado') return { enviado: false, modo: elegido, motivo: 'el correo está desactivado' };
    const destinatarios = (Array.isArray(para) ? para : [para]).map((p) => String(p || '').trim()).filter(Boolean);
    if (!destinatarios.length) return { enviado: false, modo: elegido, motivo: 'no hay destinatario' };
    const malos = destinatarios.filter((p) => !smtp.direccionSegura(p));
    if (malos.length) return { enviado: false, modo: elegido, motivo: 'dirección de correo no válida' };
    const de = remitente();
    if (!de || !smtp.direccionSegura(de)) return { enviado: false, modo: elegido, motivo: 'falta CORREO_DE' };

    const mensaje = construir({ de, nombre: process.env.CORREO_DE_NOMBRE || 'MONFERGRA', para: destinatarios, asunto, texto, adjuntos });
    if (elegido === 'archivo') {
      const carpeta = path.join(RAIZ, 'correos');
      await fs.mkdir(carpeta, { recursive: true });
      const archivo = `${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomBytes(3).toString('hex')}.eml`;
      await fs.writeFile(path.join(carpeta, archivo), mensaje);
      return { enviado: true, modo: elegido };
    }
    await smtp.enviar({
      host: process.env.SMTP_HOST,
      puerto: Number(process.env.SMTP_PUERTO) || 587,
      seguro: process.env.SMTP_SEGURO === undefined || process.env.SMTP_SEGURO === '' ? undefined : process.env.SMTP_SEGURO === 'true',
      usuario: process.env.SMTP_USUARIO || undefined,
      clave: process.env.SMTP_CLAVE || '',
      nombreLocal: process.env.SMTP_NOMBRE_LOCAL || 'localhost',
      de, para: destinatarios, mensaje
    });
    return { enviado: true, modo: elegido };
  } catch (e) {
    console.error(`No se pudo enviar el correo (${elegido}): ${e.message}`);
    return { enviado: false, modo: elegido, motivo: e.message };
  }
}

// Aviso interno (contacto nuevo, pago nuevo): solo si hay CORREO_AVISOS. No espera ni lanza.
function avisarEquipo({ asunto, texto }) {
  const para = avisos();
  if (!para.length) return;
  enviar({ para, asunto, texto }).catch(console.error);
}
module.exports = { enviar, avisarEquipo, construir, modo, remitente, avisos };
