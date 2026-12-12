// Validación genérica por reglas. Cada validador de solicitud solo declara sus REGLAS.
// regla: { obligatorio, max, patron, mensaje, formato? }   formato: mensaje si no cumple el patrón (si no, mensaje)

// Valor recibido como texto. Un objeto o una lista no son texto y cuentan como vacío
// (así una petición manipulada no puede provocar un error del servidor).
const texto = (v) => (['string', 'number', 'boolean'].includes(typeof v) ? String(v) : '');

// Entero positivo desde texto o número; null si no lo es
const entero = (v) => { const n = Number(texto(v)); return Number.isSafeInteger(n) && n > 0 ? n : null; };

function validarCampos(reglas, entrada = {}) {
  const datos = {}, errores = {};
  for (const [campo, r] of Object.entries(reglas)) {
    const recibido = entrada[campo];
    const valor = texto(recibido).trim();
    datos[campo] = valor;
    if (recibido !== null && typeof recibido === 'object') { errores[campo] = r.mensaje; continue; }
    if (!valor) { if (r.obligatorio) errores[campo] = r.mensaje; continue; }
    if (valor.length > r.max) errores[campo] = `Máximo ${r.max} caracteres.`;
    else if (r.patron && !r.patron.test(valor)) errores[campo] = r.formato || r.mensaje;
  }
  return { datos, errores };
}

// Casilla marcada (acepta true, 'true' u 'on'): privacidad, condiciones…
function privacidadAceptada(v) { return v === true || v === 'true' || v === 'on'; }
const MENSAJE_PRIVACIDAD = 'Debes aceptar la política de privacidad.';

// Fecha 'YYYY-MM-DD' real (rechaza 2027-02-31). Devuelve Date a medianoche o null.
function fechaReal(entrada) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(entrada);
  if (!m) return null;
  const [a, mes, d] = m.slice(1).map(Number);
  const f = new Date(a, mes - 1, d);
  return f.getFullYear() === a && f.getMonth() === mes - 1 && f.getDate() === d ? f : null;
}
function hoy() { const h = new Date(); h.setHours(0, 0, 0, 0); return h; }
// Último día que se admite en citas y reservas de socorrismo: el mismo día del año que viene (decisión del 12/12)
function dentroDeUnAnio() { const f = hoy(); f.setFullYear(f.getFullYear() + 1); return f; }
const MENSAJE_UN_ANIO = 'no puede estar a más de un año vista.';

// Teléfono: de 9 a 15 CIFRAS; se admiten espacios y un + inicial
const PATRON_TELEFONO = /^(?=(?:[^0-9]*[0-9]){9,15}[^0-9]*$)\+?[0-9 ]+$/;

// Correo: lo mismo que admite el navegador en un campo type="email", y con un punto en el dominio.
// Sin espacios, comillas, < > ni comas: así no puede romper las cabeceras ni las órdenes del correo.
const PATRON_CORREO = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const MENSAJE_CORREO = 'Escribe un correo válido, por ejemplo nombre@dominio.es.';

// Nombres y direcciones que salen en los documentos y correos que envía MONFERGRA: letras, números y signos
// normales, sin enlaces. Así un pedido no sirve para mandar publicidad o engaños en nombre de la empresa.
const ENLACE = /https?:|www\.|[\p{L}\p{N}-]\.(?:com|net|org|es|eu|info|biz|io|xyz|online|site|top|link|click|shop|app|ru|cn)(?![\p{L}\p{N}])/iu;
const PATRON_NOMBRE = { test: (v) => /^[\p{L}\p{M}\p{N} .,'’·&()ºª/"«»-]+$/u.test(v) && !ENLACE.test(v) };
const FORMATO_NOMBRE = 'Usa solo letras, números y signos como . , - & ( ) /, sin enlaces ni direcciones web.';
const PATRON_DIRECCION = { test: (v) => /^[\p{L}\p{M}\p{N} .,'’·&()ºª/"«»#-]+$/u.test(v) && !ENLACE.test(v) };
const FORMATO_DIRECCION = 'Usa solo letras, números y signos como . , - º ª / ( ), sin enlaces ni direcciones web.';

// Reglas de contacto compartidas por todas las solicitudes
const CONTACTO = {
  nombre:   { obligatorio: true, max: 100, patron: PATRON_NOMBRE, mensaje: 'Escribe tu nombre.', formato: FORMATO_NOMBRE },
  telefono: { obligatorio: true, max: 20, patron: PATRON_TELEFONO,
              mensaje: 'Escribe un teléfono válido, solo números (9 a 15 cifras).' },
  correo:   { obligatorio: true, max: 150, patron: PATRON_CORREO, mensaje: MENSAJE_CORREO }
};
module.exports = { texto, entero, validarCampos, privacidadAceptada, MENSAJE_PRIVACIDAD, fechaReal, hoy, dentroDeUnAnio, MENSAJE_UN_ANIO,
  PATRON_TELEFONO, PATRON_CORREO, MENSAJE_CORREO, PATRON_NOMBRE, FORMATO_NOMBRE, PATRON_DIRECCION, FORMATO_DIRECCION,
  CONTACTO };
