// Validación de los datos de facturación al crear el pedido (pantalla "Confirmar pedido").
// Campos que envía la vista: titular, domicilio, emailfactura. nif es opcional. condiciones: ver abajo.
const { validarCampos, privacidadAceptada, PATRON_CORREO, MENSAJE_CORREO, PATRON_NOMBRE, FORMATO_NOMBRE,
  PATRON_DIRECCION, FORMATO_DIRECCION } = require('./comun');
const REGLAS = {
  titular:      { obligatorio: true,  max: 100, patron: PATRON_NOMBRE,
                  mensaje: 'Escribe el nombre o la razón social.', formato: FORMATO_NOMBRE },
  domicilio:    { obligatorio: true,  max: 255, patron: PATRON_DIRECCION,
                  mensaje: 'Escribe la dirección de facturación.', formato: FORMATO_DIRECCION },
  emailfactura: { obligatorio: true,  max: 150, patron: PATRON_CORREO, mensaje: MENSAJE_CORREO },
  nif:          { obligatorio: false, max: 15, patron: /^[A-Za-z0-9-]{8,15}$/,
                  mensaje: 'El NIF o CIF no es válido.' }
};

// Sin la casilla de condiciones o sin marcarla, el pedido devuelve 400 con campos.condiciones.
// datos.condiciones dice si se aceptaron: el modelo guarda entonces la fecha (pedido.fecha_acepta_condiciones).
const CONDICIONES_OBLIGATORIAS = true;
const MENSAJE_CONDICIONES = 'Debes aceptar las condiciones de la reserva.';

function validar(entrada = {}) {
  const r = validarCampos(REGLAS, entrada);
  const c = entrada.condiciones;
  if ((CONDICIONES_OBLIGATORIAS || c !== undefined) && !privacidadAceptada(c)) r.errores.condiciones = MENSAJE_CONDICIONES;
  r.datos.condiciones = privacidadAceptada(c);
  return r;
}
module.exports = { validar, REGLAS, CONDICIONES_OBLIGATORIAS };
