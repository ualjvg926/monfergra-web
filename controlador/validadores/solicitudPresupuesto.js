// REGLAS DE VALIDACIÓN de la solicitud de presupuesto (Piscinas / Obras).
// Todo lo que haya que acordar con Juan (campos obligatorios, formatos, textos)
// se cambia SOLO aquí. Los nombres de campo son los que envía la Vista.
const REGLAS = {
  nombre:      { obligatorio: true,  max: 100, mensaje: 'Escribe tu nombre.' },
  telefono:    { obligatorio: true,  max: 20,  patron: /^\+?[0-9 ]{9,15}$/,
                 mensaje: 'Escribe un teléfono válido, solo números (9 a 15 cifras).' },
  correo:      { obligatorio: true,  max: 150, patron: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                 mensaje: 'Escribe un correo válido, por ejemplo nombre@dominio.es.' },
  localidad:   { obligatorio: true,  max: 100, mensaje: 'Indica la localidad.' },
  descripcion: { obligatorio: true,  max: 2000, mensaje: 'Describe brevemente lo que necesitas.' }
};
const MENSAJE_PRIVACIDAD = 'Debes aceptar la política de privacidad.';

// Devuelve { datos, errores }. errores = { campo: 'mensaje' } (vacío si todo está bien).
function validar(entrada = {}) {
  const datos = {}, errores = {};
  for (const [campo, r] of Object.entries(REGLAS)) {
    const valor = String(entrada[campo] ?? '').trim();
    datos[campo] = valor;
    if (!valor) { if (r.obligatorio) errores[campo] = r.mensaje; continue; }
    if (valor.length > r.max) errores[campo] = `Máximo ${r.max} caracteres.`;
    else if (r.patron && !r.patron.test(valor)) errores[campo] = r.mensaje;
  }
  if (entrada.privacidad !== true && entrada.privacidad !== 'true' && entrada.privacidad !== 'on')
    errores.privacidad = MENSAJE_PRIVACIDAD;
  return { datos, errores };
}
module.exports = { validar, REGLAS };
