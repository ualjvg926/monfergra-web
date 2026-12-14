// MODELO de pedido. Único sitio con SQL de pedidos. Si cambia el modelo, solo se
// sustituye el cuerpo de estas funciones manteniendo lo que reciben y devuelven:
//   crear({ visitante, visitanteId?, condiciones?, lineas }) -> { pedido_id, visitante_id, total, solicitudes: [{ id, linea_id, fotos: [{ orden, ruta }] }] }
//     visitante:   { nombre, correo, telefono, nif, direccion }  (datos de facturación de ESTE pedido)
//     Los datos de facturación se guardan en el pedido (pedido.factura_*): cada pedido conserva los suyos (C4).
//     visitanteId: cliente con cuenta: se reutiliza ese visitante y su ficha (el perfil) NO se toca; un cliente
//                  puede pedir para otra persona o comunidad. Sin cuenta se crea un visitante con estos datos.
//     condiciones: true si se aceptaron las condiciones de la reserva: se guarda la fecha (fecha_acepta_condiciones).
//     lineas:      [{ linea_id, servicio_id, tipo_solicitud, importe (ya con oferta), oferta_id|null,
//                     contacto: { nombre, correo, telefono }, datos: {...campos del tipo}, fotos: [{ orden, archivo }],
//                     privacidad_ms: cuándo se aceptó la privacidad al añadirla al carrito (ms) | null }]
//     Todo en una transacción. El pedido queda 'pendiente_pago'.
//     Convención de rutas de fotos: 'solicitudes/<solicitud_id>/<archivo>'.
//   buscarPorId(id)              -> PEDIDO | null
//   listarPorIds(ids)            -> [ PEDIDO ]   más recientes primero
//   listarDeVisitante(visitanteId) -> [ PEDIDO ]  más recientes primero
//     PEDIDO = { id, fecha, estado, visitante_id, total, solicitudes: [{ id, servicio, importe, estado, cobrada }] }
//   datosParaDocumento(id)       -> { pedido, visitante, solicitudes, pagos } | null  (lo que lleva el justificante)
//     visitante = { id, nombre, correo, telefono, nif, direccion }: nombre, correo, NIF y dirección son los de
//     facturación del pedido (los del visitante solo si el pedido no los tiene); el teléfono, el del visitante.
//   cancelarSinPagar(dias)       -> [ solicitud_id ]  pedidos 'pendiente_pago' de hace más de `dias` días pasan a
//     'cancelado' y se borran las filas de sus fotos; devuelve las solicitudes cuyas fotos hay que borrar del disco
const bd = require('./conexion');
const { sumar } = require('../logica/importes');

// Milisegundos de Date.now() -> segundos para FROM_UNIXTIME (la sesión de la base va en hora de España,
// ver conexion.js). Sin valor (carritos de antes del 14/12): null, y la fecha queda «no consta».
const segundos = (ms) => (Number.isSafeInteger(ms) && ms > 0 ? Math.floor(ms / 1000) : null);

async function crear({ visitante, visitanteId = null, condiciones = false, lineas }) {
  const con = await bd.getConnection();
  try {
    await con.beginTransaction();
    let vid = visitanteId;
    if (vid) {
      await con.query(
        'UPDATE visitante SET fecha_primer_pedido = COALESCE(fecha_primer_pedido, NOW()) WHERE id = ?', [vid]);
    } else {
      const [v] = await con.query(
        `INSERT INTO visitante (nombre, correo, telefono, nif, direccion, fecha_primer_pedido)
         VALUES (?, ?, ?, ?, ?, NOW())`,
        [visitante.nombre, visitante.correo, visitante.telefono || null, visitante.nif || null, visitante.direccion]);
      vid = v.insertId;
    }
    const [p] = await con.query(
      `INSERT INTO pedido (visitante_id, estado, factura_nombre, factura_correo, factura_nif, factura_direccion,
                           fecha_acepta_condiciones)
       VALUES (?, 'pendiente_pago', ?, ?, ?, ?, IF(?, NOW(), NULL))`,
      [vid, visitante.nombre, visitante.correo, visitante.nif || null, visitante.direccion, condiciones === true]);
    const solicitudes = [];
    let total = 0;
    for (const l of lineas) {
      const c = l.contacto || {};
      const [s] = await con.query(
        `INSERT INTO solicitud (pedido_id, servicio_id, oferta_id, importe, estado,
                                contacto_nombre, contacto_correo, contacto_telefono, fecha_acepta_privacidad)
         VALUES (?, ?, ?, ?, 'pendiente', ?, ?, ?, FROM_UNIXTIME(?))`,
        [p.insertId, l.servicio_id, l.oferta_id || null, l.importe, c.nombre || null, c.correo || null, c.telefono || null,
         segundos(l.privacidad_ms)]);
      total += Number(l.importe);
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
    await con.commit();
    return { pedido_id: p.insertId, visitante_id: vid, total: total.toFixed(2), solicitudes };
  } catch (e) { await con.rollback(); throw e; }
  finally { con.release(); }
}

// El rechazo posterior al pago no deshace el cobro. La fecha distingue los dos casos.
function cobrada(pedido, solicitud) {
  return pedido.estado === 'pagado' && (solicitud.estado !== 'rechazada' || solicitud.fecha_confirmacion != null);
}

// Total cobrado en pedidos pagados y total pendiente en los demás.
async function conSolicitudes(pedidos) {
  if (!pedidos.length) return [];
  const [s] = await bd.query(
    `SELECT s.pedido_id, s.id, sv.nombre AS servicio, s.importe, s.estado, s.fecha_confirmacion
     FROM solicitud s JOIN servicio sv ON sv.id = s.servicio_id WHERE s.pedido_id IN (?) ORDER BY s.id`,
    [pedidos.map((p) => p.id)]);
  return pedidos.map((p) => {
    const propias = s.filter((x) => x.pedido_id === p.id).map((fila) => {
      const { pedido_id, fecha_confirmacion, ...linea } = fila;
      return { ...linea, cobrada: cobrada(p, fila) };
    });
    const incluidas = propias.filter((x) => p.estado === 'pagado' ? x.cobrada : x.estado !== 'rechazada');
    return { ...p, total: sumar(incluidas.map((x) => x.importe)), solicitudes: propias };
  });
}

async function buscarPorId(id) {
  const [p] = await bd.query('SELECT id, fecha, estado, visitante_id FROM pedido WHERE id = ?', [id]);
  return p[0] ? (await conSolicitudes(p))[0] : null;
}

async function listarPorIds(ids) {
  if (!ids.length) return [];
  const [p] = await bd.query(
    'SELECT id, fecha, estado, visitante_id FROM pedido WHERE id IN (?) ORDER BY id DESC', [ids]);
  return conSolicitudes(p);
}

async function listarDeVisitante(visitanteId) {
  const [p] = await bd.query(
    'SELECT id, fecha, estado, visitante_id FROM pedido WHERE visitante_id = ? ORDER BY id DESC', [visitanteId]);
  return conSolicitudes(p);
}

// Todo lo necesario para escribir el justificante de un pedido
async function datosParaDocumento(id) {
  const pedido = await buscarPorId(id);
  if (!pedido) return null;
  const [v] = await bd.query(
    `SELECT v.id, COALESCE(p.factura_nombre, v.nombre) AS nombre, COALESCE(p.factura_correo, v.correo) AS correo,
            v.telefono, IF(p.factura_nombre IS NULL, v.nif, p.factura_nif) AS nif,
            COALESCE(p.factura_direccion, v.direccion) AS direccion
     FROM pedido p JOIN visitante v ON v.id = p.visitante_id WHERE p.id = ?`, [id]);
  const [lineas] = await bd.query(
    `SELECT s.id, sv.nombre AS servicio, sv.tipo_solicitud, s.importe, s.estado, s.fecha_confirmacion,
            sp.localidad, ss.direccion_piscina, ss.fecha_inicio, ss.fecha_fin, ss.horario,
            o.titulo AS oferta
     FROM solicitud s
     JOIN servicio sv ON sv.id = s.servicio_id
     LEFT JOIN solicitud_presupuesto sp ON sp.solicitud_id = s.id
     LEFT JOIN solicitud_socorrismo ss ON ss.solicitud_id = s.id
     LEFT JOIN oferta o ON o.id = s.oferta_id
     WHERE s.pedido_id = ? ORDER BY s.id`, [id]);
  const [pagos] = await bd.query(
    'SELECT id, numero_operacion, importe, fecha, estado FROM pago WHERE pedido_id = ? ORDER BY id', [id]);
  return { pedido, visitante: v[0], solicitudes: lineas, pagos };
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
      await con.query("UPDATE pedido SET estado = 'cancelado' WHERE id IN (?)", [ids]);
      [solicitudes] = await con.query('SELECT id FROM solicitud WHERE pedido_id IN (?)', [ids]);
      if (solicitudes.length)
        await con.query('DELETE FROM foto_solicitud WHERE solicitud_id IN (?)', [solicitudes.map((s) => s.id)]);
    }
    await con.commit();
    return solicitudes.map((s) => s.id);
  } catch (e) { await con.rollback(); throw e; }
  finally { con.release(); }
}
module.exports = { cobrada, crear, buscarPorId, listarPorIds, listarDeVisitante, datosParaDocumento, cancelarSinPagar };
