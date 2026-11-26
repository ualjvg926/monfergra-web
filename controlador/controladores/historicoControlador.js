// Históricos de administración (solo lectura): presupuestos y pagos/compras.
// Filtros por query: estado, q (texto), desde, hasta (YYYY-MM-DD), limite (1-200, por defecto 50), offset.
const solicitudes = require('../modelos/solicitudModelo');
const pagos = require('../modelos/pagoModelo');
const { fechaReal } = require('../validadores/comun');
const { exito, fallo, invalido } = require('../respuestas');

function filtros(query, estadosValidos) {
  const errores = {}, f = {};
  if (query.estado !== undefined && query.estado !== '') {
    if (!estadosValidos.includes(query.estado)) errores.estado = `Estado no válido. Usa: ${estadosValidos.join(', ')}.`;
    else f.estado = query.estado;
  }
  f.texto = String(query.q ?? '').trim().slice(0, 100);
  for (const c of ['desde', 'hasta']) {
    if (query[c] === undefined || query[c] === '') continue;
    if (!fechaReal(query[c])) errores[c] = 'Usa una fecha válida con formato AAAA-MM-DD.';
    else f[c] = query[c];
  }
  if (f.desde && f.hasta && f.hasta < f.desde) errores.hasta = 'La fecha final debe ser igual o posterior a la inicial.';
  f.limite = Math.min(Math.max(parseInt(query.limite, 10) || 50, 1), 200);
  f.offset = Math.max(parseInt(query.offset, 10) || 0, 0);
  return { f, errores };
}
const respuesta = (r, f) => ({ total: r.total, limite: f.limite, offset: f.offset, items: r.filas });

// GET /api/admin/historicos/presupuestos
exports.presupuestos = async (req, res) => {
  try {
    const { f, errores } = filtros(req.query, ['pendiente', 'confirmada', 'rechazada', 'completada']);
    if (Object.keys(errores).length) return invalido(res, errores);
    exito(res, respuesta(await solicitudes.historicoPresupuestos(f), f));
  } catch (e) { console.error(e); fallo(res, 'No se pudo leer el histórico'); }
};

// GET /api/admin/historicos/pagos
exports.pagos = async (req, res) => {
  try {
    const { f, errores } = filtros(req.query, ['pendiente', 'aceptado', 'rechazado']);
    if (Object.keys(errores).length) return invalido(res, errores);
    exito(res, respuesta(await pagos.historico(f), f));
  } catch (e) { console.error(e); fallo(res, 'No se pudo leer el histórico'); }
};
