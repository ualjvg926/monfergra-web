// Validación del formulario de contacto. Campos = columnas de mensaje_contacto del DBML.
// Vista (Juan): remitente -> nombre, respuesta -> contacto, consulta -> mensaje.
const { validarCampos, PATRON_TELEFONO, CONTACTO } = require('./comun');
// La vista pide un correo, pero la columna admite también un teléfono
const CORREO_O_TELEFONO = { test: (v) => CONTACTO.correo.patron.test(v) || PATRON_TELEFONO.test(v) };
const REGLAS = {
  nombre:   { obligatorio: true, max: 100, mensaje: 'Escribe tu nombre.' },
  contacto: { obligatorio: true, max: 150, patron: CORREO_O_TELEFONO,
              mensaje: 'Escribe un correo válido (nombre@dominio.es) o un teléfono de 9 a 15 cifras.' },
  mensaje:  { obligatorio: true, max: 2000, mensaje: 'Escribe tu mensaje.' }
};
module.exports = { validar: (entrada) => validarCampos(REGLAS, entrada), REGLAS };
