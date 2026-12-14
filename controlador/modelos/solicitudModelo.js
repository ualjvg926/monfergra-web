// MODELO de solicitud (presupuestos y socorrismo). Único sitio con SQL de esta entidad.
// Si cambia el modelo, solo se sustituye el cuerpo de estas funciones:
//   listarPorEstado(estado) -> [ fila ]      (ver CONSULTA; cada fila lleva fotos: [{ orden }])
//                                            (sin las de pedidos cancelados; con pedido_estado para marcar las no pagadas)
//   buscarPorId(id)         -> fila | null
//   rutaFoto(solicitudId, orden) -> ruta guardada en foto_solicitud | null
//   confirmar(id, adminId, fechaHora) -> fila actualizada | null   (solo si estaba 'pendiente')
//   rechazar(id, adminId) -> fila actualizada | null (solo si estaba pendiente)
//   En una solicitud rechazada, fecha_confirmacion y confirmada_por solo se rellenan si se rechazó
//   con el pedido ya pagado, es decir, si su importe se cobró.
//   cambiarEstado(id, desde, hacia) -> fila actualizada | null (para completar)
//   delVisitante(visitanteId, { estado?, limite, offset }) -> { filas, total }   (Mi área del cliente)
//   El nombre, correo y teléfono de contacto son los de cada solicitud (solicitud.contacto_*); si faltan
//   (solicitudes antiguas), el titular y el correo de facturación de su pedido (pedido.factura_*) y el teléfono
//   del visitante. Los del visitante solo si el pedido tampoco los tiene.
const bd = require('./conexion');
const { parecido } = require('./buscar');

const CONSULTA = `
  SELECT s.id, s.estado, s.importe, s.fecha_solicitud, s.fecha_confirmacion, s.confirmada_por,
         p.id AS pedido_id, p.estado AS pedido_estado,
         sv.id AS servicio_id, sv.nombre AS servicio, sv.tipo_solicitud,
         COALESCE(s.contacto_nombre, p.factura_nombre, v.nombre) AS visitante_nombre,
         COALESCE(s.contacto_correo, p.factura_correo, v.correo) AS visitante_correo,
         COALESCE(s.contacto_telefono, v.telefono) AS visitante_telefono,
         sp.localidad, sp.descripcion, sp.fecha_hora_visita,
         ss.direccion_piscina, ss.fecha_inicio, ss.fecha_fin, ss.horario, ss.observaciones
  FROM solicitud s
  JOIN servicio sv ON sv.id = s.servicio_id
  JOIN pedido p ON p.id = s.pedido_id
  JOIN visitante v ON v.id = p.visitante_id
  LEFT JOIN solicitud_presupuesto sp ON sp.solicitud_id = s.id
  LEFT JOIN solicitud_socorrismo ss ON ss.solicitud_id = s.id`;

// Condición de texto: nº de solicitud, nombre, correo o teléfono (de contacto o de facturación), localidad
const TEXTO = `(s.id = ? OR COALESCE(s.contacto_nombre, p.factura_nombre, v.nombre) LIKE ? ESCAPE '!'
  OR COALESCE(p.factura_nombre, v.nombre) LIKE ? ESCAPE '!'
  OR COALESCE(s.contacto_correo, p.factura_correo, v.correo) LIKE ? ESCAPE '!'
  OR COALESCE(p.factura_correo, v.correo) LIKE ? ESCAPE '!'
  OR COALESCE(s.contacto_telefono, v.telefono) LIKE ? ESCAPE '!' OR sp.localidad LIKE ? ESCAPE '!')`;
// El texto solo se compara con el nº de solicitud si es un entero (no '1e400' ni 'Infinity')
const numero = (t) => (Number.isSafeInteger(Number(t)) ? Number(t) : 0);
const paramsTexto = (t) => [numero(t), ...Array(6).fill(parecido(t))]; // «%» y «_», tal cual (modelos/buscar.js)

async function conFotos(filas) {
  if (!filas.length) return filas;
  const [fotos] = await bd.query(
    'SELECT solicitud_id, orden FROM foto_solicitud WHERE solicitud_id IN (?) ORDER BY solicitud_id, orden',
    [filas.map((s) => s.id)]);
  return filas.map((s) => ({ ...s, fotos: fotos.filter((f) => f.solicitud_id === s.id).map(({ orden }) => ({ orden })) }));
}

async function listarPorEstado(estado, texto) {
  const base = "p.estado <> 'cancelado' AND s.estado = ?";
  const where = texto ? `${base} AND ${TEXTO}` : base;
  const params = texto ? [estado, ...paramsTexto(texto)] : [estado];
  const [filas] = await bd.query(`${CONSULTA} WHERE ${where} ORDER BY s.fecha_solicitud, s.id`, params);
  return conFotos(filas);
}

// Histórico de presupuestos (solo servicios de tipo presupuesto), con filtros y paginación.
//   historicoPresupuestos({ estado?, servicio?, texto?, desde?, hasta?, limite, offset }) -> { filas, total }
//   servicio: nombre del servicio (sin distinguir mayúsculas); uno que no existe da una lista vacía.
async function historicoPresupuestos({ estado, servicio, texto, desde, hasta, limite, offset }) {
  const cond = ["sv.tipo_solicitud = 'presupuesto'"], params = [];
  if (estado) { cond.push('s.estado = ?'); params.push(estado); }
  if (servicio) { cond.push('sv.nombre = ?'); params.push(servicio); }
  if (texto) { cond.push(TEXTO); params.push(...paramsTexto(texto)); }
  if (desde) { cond.push('DATE(s.fecha_solicitud) >= ?'); params.push(desde); }
  if (hasta) { cond.push('DATE(s.fecha_solicitud) <= ?'); params.push(hasta); }
  const where = cond.join(' AND ');
  const [filas] = await bd.query(
    `${CONSULTA} WHERE ${where} ORDER BY s.fecha_solicitud DESC, s.id DESC LIMIT ? OFFSET ?`, [...params, limite, offset]);
  const [t] = await bd.query(
    `SELECT COUNT(*) AS n FROM solicitud s JOIN servicio sv ON sv.id = s.servicio_id
     JOIN pedido p ON p.id = s.pedido_id JOIN visitante v ON v.id = p.visitante_id
     LEFT JOIN solicitud_presupuesto sp ON sp.solicitud_id = s.id WHERE ${where}`, params);
  return { filas: await conFotos(filas), total: t[0].n };
}

async function buscarPorId(id) {
  const [filas] = await bd.query(`${CONSULTA} WHERE s.id = ?`, [id]);
  return filas[0] ? (await conFotos(filas))[0] : null;
}

async function rutaFoto(solicitudId, orden) {
  const [f] = await bd.query('SELECT ruta FROM foto_solicitud WHERE solicitud_id = ? AND orden = ? LIMIT 1',
    [solicitudId, orden]);
  return f[0] ? f[0].ruta : null;
}

// Confirma en una transacción. fechaHora: 'YYYY-MM-DD HH:mm:00' (null si no es de presupuesto).
async function confirmar(id, adminId, fechaHora) {
  const con = await bd.getConnection();
  try {
    await con.beginTransaction();
    const [r] = await con.query(
      `UPDATE solicitud SET estado = 'confirmada', fecha_confirmacion = NOW(), confirmada_por = ?
       WHERE id = ? AND estado = 'pendiente'`, [adminId, id]);
    if (r.affectedRows === 0) { await con.rollback(); return null; }
    if (fechaHora) {
      await con.query('UPDATE solicitud_presupuesto SET fecha_hora_visita = ? WHERE solicitud_id = ?', [fechaHora, id]);
    }
    await con.commit();
  } catch (e) { await con.rollback(); throw e; }
  finally { con.release(); }
  return buscarPorId(id);
}

// Se bloquea el pedido antes de cambiar la solicitud, igual que al registrar el pago.
async function rechazar(id, adminId) {
  const con = await bd.getConnection();
  try {
    await con.beginTransaction();
    const [pedidos] = await con.query(
      'SELECT p.estado FROM pedido p JOIN solicitud s ON s.pedido_id = p.id WHERE s.id = ? FOR UPDATE', [id]);
    if (!pedidos.length || pedidos[0].estado === 'cancelado') { await con.rollback(); return null; }
    const pagado = pedidos[0].estado === 'pagado';
    const [r] = await con.query(
      `UPDATE solicitud SET estado = 'rechazada', fecha_confirmacion = IF(?, NOW(), NULL), confirmada_por = ?
       WHERE id = ? AND estado = 'pendiente'`, [pagado, pagado ? adminId : null, id]);
    if (!r.affectedRows) { await con.rollback(); return null; }
    await con.commit();
  } catch (e) { await con.rollback(); throw e; }
  finally { con.release(); }
  return buscarPorId(id);
}

// Completar solo si la solicitud estaba en el estado de partida
async function cambiarEstado(id, desde, hacia) {
  const [r] = await bd.query('UPDATE solicitud SET estado = ? WHERE id = ? AND estado = ?', [hacia, id, desde]);
  return r.affectedRows ? buscarPorId(id) : null;
}

// Solicitudes de los pedidos de un visitante (Mi área). Sin datos de otras personas.
async function delVisitante(visitanteId, { estado, limite, offset }) {
  const cond = ['p.visitante_id = ?'], params = [visitanteId];
  if (estado) { cond.push('s.estado = ?'); params.push(estado); }
  const where = cond.join(' AND ');
  const [filas] = await bd.query(
    `${CONSULTA} WHERE ${where} ORDER BY s.fecha_solicitud DESC, s.id DESC LIMIT ? OFFSET ?`,
    [...params, limite, offset]);
  const [t] = await bd.query(
    `SELECT COUNT(*) AS n FROM solicitud s JOIN pedido p ON p.id = s.pedido_id WHERE ${where}`, params);
  return { filas: await conFotos(filas), total: t[0].n };
}
module.exports = { listarPorEstado, historicoPresupuestos, buscarPorId, rutaFoto, confirmar, rechazar, cambiarEstado, delVisitante };
