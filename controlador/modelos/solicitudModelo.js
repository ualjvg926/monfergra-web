// MODELO de solicitud (presupuestos y socorrismo). Único sitio con SQL de esta entidad.
// Si cambia el modelo, solo se sustituye el cuerpo de estas funciones:
//   listarPorEstado(estado) -> [ fila ]      (ver CONSULTA; cada fila lleva fotos: [{ orden }])
//                                            (sin las de pedidos cancelados; con pedido_estado para marcar las no pagadas)
//   buscarPorId(id)         -> fila | null
//   rutaFoto(solicitudId, orden) -> ruta guardada en foto_solicitud | null
//   confirmar(id, adminId, fechaHora) -> fila actualizada | null   (solo si estaba 'pendiente')
//   rechazar(id, adminId) -> fila actualizada | null (solo si estaba pendiente)
//   devolver(id, adminId) -> fila actualizada | null (rechazada, cobrada y sin devolución previa)
//   completar(id, adminId) -> fila actualizada | null (solo si estaba confirmada)
//   delCliente(clienteId, { estado?, servicio?, desde?, hasta?, limite, offset }) -> { filas, total }
//   Cada fila lleva el contacto de la solicitud, cobrada y la fecha y responsable de cada cambio.
const bd = require('./conexion');
const actividad = require('./actividadModelo');
const { transaccion } = require('./transaccion');
const { parecido } = require('./buscar');

const CONSULTA = `
  SELECT s.id, s.estado, s.importe, s.fecha_solicitud, s.fecha_confirmacion, s.confirmada_por,
         s.fecha_rechazo, s.rechazada_por, s.fecha_completada, s.completada_por, s.cobrada, s.devuelta_en, s.devuelta_por,
         p.id AS pedido_id, p.estado AS pedido_estado,
         sv.id AS servicio_id, sv.nombre AS servicio, sv.tipo_solicitud,
         s.contacto_nombre AS visitante_nombre,
         s.contacto_correo AS visitante_correo,
         s.contacto_telefono AS visitante_telefono,
         sp.localidad, sp.descripcion, sp.fecha_hora_visita,
         ss.direccion_piscina, ss.fecha_inicio, ss.fecha_fin, ss.horario, ss.observaciones
  FROM solicitud s
  JOIN servicio sv ON sv.id = s.servicio_id
  JOIN pedido p ON p.id = s.pedido_id
  LEFT JOIN solicitud_presupuesto sp ON sp.solicitud_id = s.id
  LEFT JOIN solicitud_socorrismo ss ON ss.solicitud_id = s.id`;

// Condición de texto: nº de solicitud, nombre, correo o teléfono (de contacto o de facturación), localidad
const TEXTO = `(s.id = ? OR s.contacto_nombre LIKE ? ESCAPE '!'
  OR p.factura_nombre LIKE ? ESCAPE '!'
  OR s.contacto_correo LIKE ? ESCAPE '!'
  OR p.factura_correo LIKE ? ESCAPE '!'
  OR s.contacto_telefono LIKE ? ESCAPE '!' OR p.telefono LIKE ? ESCAPE '!' OR sp.localidad LIKE ? ESCAPE '!')`;
// El texto solo se compara con el nº de solicitud si es un entero (no '1e400' ni 'Infinity')
const numero = (t) => (Number.isSafeInteger(Number(t)) ? Number(t) : 0);
const paramsTexto = (t) => [numero(t), ...Array(7).fill(parecido(t))]; // «%» y «_», tal cual (modelos/buscar.js)

async function conFotos(filas) {
  if (!filas.length) return filas;
  const [fotos] = await bd.query(
    'SELECT solicitud_id, orden FROM foto_solicitud WHERE solicitud_id IN (?) ORDER BY solicitud_id, orden',
    [filas.map((s) => s.id)]);
  return filas.map((s) => ({ ...s, cobrada: Boolean(s.cobrada), fotos: fotos.filter((f) => f.solicitud_id === s.id).map(({ orden }) => ({ orden })) }));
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
     JOIN pedido p ON p.id = s.pedido_id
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
    await actividad.anotar(con, { administradorId: adminId, accion: 'solicitud.confirmar', entidad: 'solicitud', entidadId: id });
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
    const [r] = await con.query(
      `UPDATE solicitud SET estado = 'rechazada', fecha_rechazo = NOW(), rechazada_por = ?
       WHERE id = ? AND estado = 'pendiente'`, [adminId, id]);
    if (!r.affectedRows) { await con.rollback(); return null; }
    await actividad.anotar(con, { administradorId: adminId, accion: 'solicitud.rechazar', entidad: 'solicitud', entidadId: id });
    await con.commit();
  } catch (e) { await con.rollback(); throw e; }
  finally { con.release(); }
  return buscarPorId(id);
}

async function devolver(id, adminId) {
  const cambio = await transaccion(async (con) => {
    const [r] = await con.query(
      `UPDATE solicitud SET devuelta_en = NOW(), devuelta_por = ?
       WHERE id = ? AND estado = 'rechazada' AND cobrada = 1 AND devuelta_en IS NULL`, [adminId, id]);
    if (!r.affectedRows) return false;
    const [[fila]] = await con.query('SELECT importe FROM solicitud WHERE id = ?', [id]);
    await actividad.anotar(con, { administradorId: adminId, accion: 'solicitud.devolver',
      entidad: 'solicitud', entidadId: id, detalle: fila.importe });
    return true;
  });
  return cambio ? buscarPorId(id) : null;
}

async function completar(id, adminId) {
  const cambio = await transaccion(async (con) => {
    const [r] = await con.query(
      "UPDATE solicitud SET estado = 'completada', fecha_completada = NOW(), completada_por = ? WHERE id = ? AND estado = 'confirmada'",
      [adminId, id]);
    if (!r.affectedRows) return false;
    await actividad.anotar(con, { administradorId: adminId, accion: 'solicitud.completar', entidad: 'solicitud', entidadId: id });
    return true;
  });
  return cambio ? buscarPorId(id) : null;
}

async function delCliente(clienteId, { estado, servicio, desde, hasta, limite, offset }) {
  const cond = ['p.cliente_id = ?'], params = [clienteId];
  if (servicio) { cond.push('s.servicio_id = ?'); params.push(servicio); }
  if (desde) { cond.push('s.fecha_solicitud >= ?'); params.push(desde + ' 00:00:00'); }
  if (hasta) { cond.push('s.fecha_solicitud <= ?'); params.push(hasta + ' 23:59:59'); }
  if (estado) { cond.push('s.estado = ?'); params.push(estado); }
  const where = cond.join(' AND ');
  const [filas] = await bd.query(
    `${CONSULTA} WHERE ${where} ORDER BY s.fecha_solicitud DESC, s.id DESC LIMIT ? OFFSET ?`,
    [...params, limite, offset]);
  const [t] = await bd.query(
    `SELECT COUNT(*) AS n FROM solicitud s JOIN pedido p ON p.id = s.pedido_id WHERE ${where}`, params);
  return { filas: await conFotos(filas), total: t[0].n };
}
module.exports = { listarPorEstado, historicoPresupuestos, buscarPorId, rutaFoto, confirmar, rechazar, devolver, completar, delCliente };
