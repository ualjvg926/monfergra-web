// Validación de ofertas (gestión del administrador). Campos = columnas de oferta del DBML.
const { validarCampos, fechaReal, entero, texto } = require('./comun');
const REGLAS = {
  titulo:      { obligatorio: true,  max: 150, mensaje: 'Escribe el título de la oferta.' },
  descripcion: { obligatorio: false, max: 255, mensaje: 'Escribe las condiciones.' },
  fecha_inicio:{ obligatorio: true,  max: 10, mensaje: 'Elige la fecha de inicio.' },
  fecha_fin:   { obligatorio: true,  max: 10, mensaje: 'Elige la fecha de fin.' }
};
function validar(entrada = {}) {
  const { datos, errores } = validarCampos(REGLAS, entrada);
  const ini = errores.fecha_inicio ? null : fechaReal(datos.fecha_inicio);
  const fin = errores.fecha_fin ? null : fechaReal(datos.fecha_fin);
  if (!errores.fecha_inicio && !ini) errores.fecha_inicio = 'La fecha de inicio no es válida.';
  if (!errores.fecha_fin) {
    if (!fin) errores.fecha_fin = 'La fecha de fin no es válida.';
    else if (ini && fin < ini) errores.fecha_fin = 'La fecha de fin debe ser igual o posterior al inicio.';
  }
  datos.servicio_id = entero(entrada.servicio_id);
  if (!datos.servicio_id) errores.servicio_id = 'Elige el servicio de la oferta.';
  datos.tipo_descuento = texto(entrada.tipo_descuento ?? 'porcentaje');
  if (!['porcentaje', 'importe'].includes(datos.tipo_descuento)) errores.tipo_descuento = 'Elige porcentaje o importe.';
  const v = texto(entrada.valor).trim().replace(',', '.');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(v) || Number(v) <= 0) errores.valor = 'Escribe un descuento mayor que 0.';
  // Una reserva no puede salir gratis: una pasarela real no cobra 0 € (pregunta para el cliente, ver README)
  else if (datos.tipo_descuento === 'porcentaje' && Number(v) >= 100) errores.valor = 'El porcentaje tiene que ser menor que 100: la reserva no puede salir gratis.';
  else datos.valor = Number(v);
  const orden = entrada.orden === undefined || entrada.orden === '' ? 1 : Number(texto(entrada.orden));
  if (!Number.isInteger(orden) || orden < 1 || orden > 99) errores.orden = 'La posición debe ser un número del 1 al 99.';
  else datos.orden = orden;
  if (entrada.activa !== undefined && typeof entrada.activa !== 'boolean') errores.activa = 'Indica true o false.';
  // Sin «activa»: una oferta nueva nace activa; al editar se conserva la que tenía (ver ofertaControlador)
  datos.activa = entrada.activa === undefined ? true : entrada.activa;
  return { datos, errores };
}
module.exports = { validar };
