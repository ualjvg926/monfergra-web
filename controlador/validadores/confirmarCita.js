// Validación de la confirmación de cita. Reglas en un solo sitio.
// fecha_hora llega como 'YYYY-MM-DDTHH:mm' (input datetime-local) o 'YYYY-MM-DD HH:mm'.
const { texto, hoy, dentroDeUnAnio, MENSAJE_UN_ANIO } = require('./comun');
const PATRON = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})$/;

// Devuelve { fechaHora, errores }. fechaHora = 'YYYY-MM-DD HH:mm:00'.
function validar(entrada = {}) {
  const errores = {};
  const valor = texto(entrada.fecha_hora).trim();
  let fechaHora = null;
  if (!valor) errores.fecha_hora = 'Indica la fecha y la hora de la visita.';
  else {
    const m = PATRON.exec(valor);
    const [a, mes, d, h, mi] = m ? m.slice(1).map(Number) : [];
    const f = m && new Date(a, mes - 1, d, h, mi);
    if (!m || f.getFullYear() !== a || f.getMonth() !== mes - 1 || f.getDate() !== d || h > 23 || mi > 59)
      errores.fecha_hora = 'La fecha y la hora no son válidas.';
    else {
      const dia = new Date(a, mes - 1, d);
      if (dia < hoy()) errores.fecha_hora = 'La fecha no puede ser anterior a hoy.';
      else if (f < new Date()) errores.fecha_hora = 'Esa hora de hoy ya ha pasado. Elige una hora posterior.';
      else if (dia > dentroDeUnAnio()) errores.fecha_hora = `La cita ${MENSAJE_UN_ANIO}`;
      else fechaHora = `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}:00`;
    }
  }
  return { fechaHora, errores };
}
module.exports = { validar };
