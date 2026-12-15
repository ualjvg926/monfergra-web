// MODELO de pedido. Único sitio con SQL de pedidos. Si cambia el modelo, solo se
// sustituye el cuerpo de estas funciones manteniendo lo que reciben y devuelven:
//   crear({ factura, clienteId?, condiciones?, lineas }) -> { pedido_id, cliente_id, total, solicitudes: [{ id, linea_id, fotos: [{ orden, ruta }] }] }
//     factura: { nombre, correo, telefono, nif, direccion }. El perfil del cliente no cambia (C4).
//     condiciones: true si se aceptaron las condiciones de la reserva: se guarda la fecha (fecha_acepta_condiciones).
//     lineas:      [{ linea_id, servicio_id, tipo_solicitud, importe_base, descuento, importe, oferta_id|null, oferta_titulo|null,
//                     contacto: { nombre, correo, telefono }, datos: {...campos del tipo}, fotos: [{ orden, archivo }],
//                     privacidad_ms: cuándo se aceptó la privacidad al añadirla al carrito (ms) | null }]
//     Todo en una transacción. El pedido queda 'pendiente_pago'.
//     Convención de rutas de fotos: 'solicitudes/<solicitud_id>/<archivo>'.
//   buscarPorId(id)              -> PEDIDO | null
//   listarPorIds(ids)            -> [ PEDIDO ]   más recientes primero
//   listarDeCliente(clienteId) -> [ PEDIDO ]  más recientes primero
//     PEDIDO = { id, fecha, estado, cliente_id, total, solicitudes: [{ id, servicio, importe, estado, cobrada }] }
//   datosParaDocumento(id)       -> { pedido, visitante, solicitudes, pagos } | null  (lo que lleva el justificante)
//     visitante = { id, nombre, correo, telefono, nif, direccion } de facturación. id es el del cliente o null.
//   cancelarSinPagar(dias)       -> [ solicitud_id ]  pedidos 'pendiente_pago' de hace más de `dias` días pasan a
//     'cancelado' y se borran las filas de sus fotos; devuelve las solicitudes cuyas fotos hay que borrar del disco
const bd = require('./conexion');
const actividad = require('./actividadModelo');
const { sumar } = require('../logica/importes');

// Milisegundos de Date.now() -> segundos para FROM_UNIXTIME (la sesión de la base va en hora de España,
// ver conexion.js). Sin valor (carritos de antes del 14/12): null, y la fecha queda «no consta».
const segundos = (ms) => (Number.isSafeInteger(ms) && ms > 0 ? Math.floor(ms / 1000) : null);

async function crear({ factura, clienteId = null, condiciones = false, lineas }) {
  const con = await bd.getConnection();
  try {
    await con.beginTransaction();
    const [p] = await con.query(
      `INSERT INTO pedido (cliente_id, estado, factura_nombre, factura_correo, factura_nif, factura_direccion,
                           telefono, fecha_acepta_condiciones)
       VALUES (?, 'pendiente_pago', ?, ?, ?, ?, ?, IF(?, NOW(), NULL))`,
      [clienteId, factura.nombre, factura.correo, factura.nif || null, factura.direccion, factura.telefono || null,
       condiciones === true]);
    const solicitudes = [];
    for (const l of lineas) {
      const c = l.contacto || {};
      const [s] = await con.query(
        `INSERT INTO solicitud (pedido_id, servicio_id, oferta_id, importe_base, descuento, importe, oferta_titulo, estado,
                                contacto_nombre, contacto_correo, contacto_telefono, fecha_acepta_privacidad)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pendiente', ?, ?, ?, FROM_UNIXTIME(?))`,
        [p.insertId, l.servicio_id, l.oferta_id, l.importe_base, l.descuento, l.importe, l.oferta_titulo,
         c.nombre, c.correo, c.telefono,
         segundos(l.privacidad_ms)]);
      const d = l.datos;
      if (l.tipo_solicitud === 'presupuesto') {
        await con.query('INSERT INTO solicitud_presupuesto (solicitud_id, localidad, descripcion) VALUES (?, ?, ?)',
          [s.insertId, d.localidad, d.descripcion]);
      } else {
        await con.query(
          `INSERT INTO solicitud_socorrismo (solicitud_id, direccion_piscina, fecha_inicio, fecha_fin, horario, observaciones)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [s.insertId, d.direccion_piscina, d.fecha_inicio, d.fecha_fin, d.horario, d.observaciones || null]);
      }
      const fotos = [];
      for (const f of l.fotos) {
        const ruta = `solicitudes/${s.insertId}/${f.archivo}`;
        await con.query('INSERT INTO foto_solicitud (solicitud_id, ruta, orden) VALUES (?, ?, ?)',
          [s.insertId, ruta, f.orden]);
        fotos.push({ orden: f.orden, ruta });
      }
      solicitudes.push({ id: s.insertId, linea_id: l.linea_id, fotos });
    }
    await actividad.anotar(con, { clienteId, accion: 'pedido.crear', entidad: 'pedido', entidadId: p.insertId });
    await con.commit();
    return { pedido_id: p.insertId, cliente_id: clienteId, total: sumar(lineas.map((l) => l.importe)), solicitudes };
  } catch (e) { await con.rollback(); throw e; }
  finally { con.release(); }
}

// Total cobrado en pedidos pagados y total pendiente en los demás.
async function conSolicitudes(pedidos) {
  if (!pedidos.length) return [];
  const [s] = await bd.query(
    `SELECT s.pedido_id, s.id, sv.nombre AS servicio, s.importe, s.estado, s.cobrada
     FROM solicitud s JOIN servicio sv ON sv.id = s.servicio_id WHERE s.pedido_id IN (?) ORDER BY s.id`,
    [pedidos.map((p) => p.id)]);
  return pedidos.map((p) => {
    const propias = s.filter((x) => x.pedido_id === p.id).map((fila) => {
      const { pedido_id, cobrada, ...linea } = fila;
      return { ...linea, cobrada: Boolean(cobrada) };
    });
    const incluidas = propias.filter((x) => p.estado === 'pagado' ? x.cobrada : x.estado !== 'rechazada');
    return { ...p, total: sumar(incluidas.map((x) => x.importe)), solicitudes: propias };
  });
}

async function buscarPorId(id) {
  const [p] = await bd.query('SELECT id, fecha, estado, cliente_id FROM pedido WHERE id = ?', [id]);
  return p[0] ? (await conSolicitudes(p))[0] : null;
}

async function listarPorIds(ids) {
  if (!ids.length) return [];
  const [p] = await bd.query(
    'SELECT id, fecha, estado, cliente_id FROM pedido WHERE id IN (?) ORDER BY id DESC', [ids]);
  return conSolicitudes(p);
}

async function listarDeCliente(clienteId) {
  const [p] = await bd.query(
    'SELECT id, fecha, estado, cliente_id FROM pedido WHERE cliente_id = ? ORDER BY id DESC', [clienteId]);
  return conSolicitudes(p);
}

// Todo lo necesario para escribir el justificante de un pedido
async function datosParaDocumento(id) {
  const pedido = await buscarPorId(id);
  if (!pedido) return null;
  const [v] = await bd.query(
    `SELECT cliente_id AS id, factura_nombre AS nombre, factura_correo AS correo, telefono,
            factura_nif AS nif, factura_direccion AS direccion FROM pedido WHERE id = ?`, [id]);
  const [lineas] = await bd.query(
    `SELECT s.id, sv.nombre AS servicio, sv.tipo_solicitud, s.importe, s.estado, s.fecha_confirmacion, s.cobrada,
            sp.localidad, ss.direccion_piscina, ss.fecha_inicio, ss.fecha_fin, ss.horario,
            s.oferta_titulo AS oferta
     FROM solicitud s
     JOIN servicio sv ON sv.id = s.servicio_id
     LEFT JOIN solicitud_presupuesto sp ON sp.solicitud_id = s.id
     LEFT JOIN solicitud_socorrismo ss ON ss.solicitud_id = s.id
     WHERE s.pedido_id = ? ORDER BY s.id`, [id]);
  const [pagos] = await bd.query(
    'SELECT id, numero_operacion, importe, fecha, estado, simulado FROM pago WHERE pedido_id = ? ORDER BY id', [id]);
  return { pedido, visitante: v[0], solicitudes: lineas.map((s) => ({ ...s, cobrada: Boolean(s.cobrada) })), pagos };
}
// Pedidos sin pagar a tiempo (decisión del 12/12: 7 días). El pedido se bloquea como en el pago: si a la vez
// llega un pago, gana el primero y el otro ya no lo encuentra 'pendiente_pago'.
async function cancelarSinPagar(dias) {
  const con = await bd.getConnection();
  try {
    await con.beginTransaction();
    const [viejos] = await con.query(
      "SELECT id FROM pedido WHERE estado = 'pendiente_pago' AND fecha < NOW() - INTERVAL ? DAY FOR UPDATE", [dias]);
    const ids = viejos.map((p) => p.id);
    let solicitudes = [];
    if (ids.length) {
      await con.query("UPDATE pedido SET estado = 'cancelado', fecha_cancelacion = NOW(), motivo_cancelacion = 'sin_pagar' WHERE id IN (?)", [ids]);
      for (const id of ids) await actividad.anotar(con, { accion: 'pedido.cancelar_sin_pagar', entidad: 'pedido', entidadId: id });
      [solicitudes] = await con.query('SELECT id FROM solicitud WHERE pedido_id IN (?)', [ids]);
      if (solicitudes.length)
        await con.query('DELETE FROM foto_solicitud WHERE solicitud_id IN (?)', [solicitudes.map((s) => s.id)]);
    }
    await con.commit();
    return solicitudes.map((s) => s.id);
  } catch (e) { await con.rollback(); throw e; }
  finally { con.release(); }
}
module.exports = { crear, buscarPorId, listarPorIds, listarDeCliente, datosParaDocumento, cancelarSinPagar };
