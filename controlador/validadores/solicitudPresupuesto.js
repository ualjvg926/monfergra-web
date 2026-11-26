// REGLAS DE VALIDACIÓN de la solicitud de presupuesto (Piscinas / Obras).
// Lo que haya que acordar con Juan (obligatorios, formatos, textos) se cambia SOLO aquí.
const { validarCampos, privacidadAceptada, MENSAJE_PRIVACIDAD, CONTACTO } = require('./comun');

const REGLAS = {
  ...CONTACTO,
  localidad:   { obligatorio: true, max: 100, mensaje: 'Indica la localidad.' },
  descripcion: { obligatorio: true, max: 2000, mensaje: 'Describe brevemente lo que necesitas.' }
};

// Devuelve { datos, errores }. errores = { campo: 'mensaje' } (vacío si todo está bien).
function validar(entrada = {}) {
  const { datos, errores } = validarCampos(REGLAS, entrada);
  if (!privacidadAceptada(entrada.privacidad)) errores.privacidad = MENSAJE_PRIVACIDAD;
  return { datos, errores };
}
module.exports = { validar, REGLAS };
