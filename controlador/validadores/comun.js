// Validación genérica por reglas. Cada validador de solicitud solo declara sus REGLAS.
// regla: { obligatorio, max, patron, mensaje }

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
    else if (r.patron && !r.patron.test(valor)) errores[campo] = r.mensaje;
  }
  return { datos, errores };
}

// Casilla de privacidad (acepta true, 'true' u 'on')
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

// Teléfono: de 9 a 15 CIFRAS; se admiten espacios y un + inicial
const PATRON_TELEFONO = /^(?=(?:[^0-9]*[0-9]){9,15}[^0-9]*$)\+?[0-9 ]+$/;

// Reglas de contacto compartidas por todas las solicitudes
const CONTACTO = {
  nombre:   { obligatorio: true, max: 100, mensaje: 'Escribe tu nombre.' },
  telefono: { obligatorio: true, max: 20, patron: PATRON_TELEFONO,
              mensaje: 'Escribe un teléfono válido, solo números (9 a 15 cifras).' },
  correo:   { obligatorio: true, max: 150, patron: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
              mensaje: 'Escribe un correo válido, por ejemplo nombre@dominio.es.' }
};
module.exports = { texto, entero, validarCampos, privacidadAceptada, MENSAJE_PRIVACIDAD, fechaReal, hoy,
  PATRON_TELEFONO, CONTACTO };
