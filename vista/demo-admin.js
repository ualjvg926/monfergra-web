// Datos ficticios del panel (admin.html?demo=1): imita las rutas de la API sin servidor.
const catalogoDemo = SERVICIOS.map((nombre, i) => ({ id: i + 1, nombre, tipo_solicitud: nombre === 'Socorrismo' ? 'socorrismo' : 'presupuesto', importe_fijo: '50.00' }));
const ficticios = {
  solicitudes: [
    { id: 1, servicio: 'Piscinas', visitante_nombre: 'Comunidad de ejemplo', localidad: 'Roquetas', descripcion: 'Revisión de piscina', tipo_solicitud: 'presupuesto', estado: 'pendiente', pedido_estado: 'pagado', fecha_solicitud: hoyISO() + ' 09:00:00' },
    { id: 2, servicio: 'Socorrismo', visitante_nombre: 'Comunidad de prueba', direccion_piscina: 'Piscina de ejemplo', horario: '10:00–18:00', tipo_solicitud: 'socorrismo', estado: 'pendiente', pedido_estado: 'pagado', fecha_solicitud: hoyISO() + ' 08:00:00' }
  ],
  chats: [{ id: 1, nombre: 'Comunidad de prueba', sin_leer: 1, mensajes: [{ emisor: 'visitante', contenido: '¿Cuál es el horario de la visita?', fecha: ahora() }] }],
  contactos: [{ id: 1, nombre: 'Vecino de ejemplo', contacto: 'vecino@ejemplo.es', mensaje: 'Mensaje de prueba.', estado: 'pendiente', fecha: ahora() }],
  ofertas: []
};

async function reducirImagen(archivo) {
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, 800 / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(imagen.width * escala));
  lienzo.height = Math.max(1, Math.round(imagen.height * escala));
  lienzo.getContext('2d').drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  return lienzo.toDataURL('image/webp', .75);
}

async function respuestaDemo(ruta, metodo, datos) {
  const [camino, consulta] = ruta.split('?');
  const partes = camino.split('/');
  const filtro = new URLSearchParams(consulta);
  const id = Number(partes[2]);
  const nombreServicio = n => catalogoDemo.find(s => s.id === Number(n))?.nombre;

  if (camino === 'auth/yo') return { rol: 'administrador', correo: 'admin@ejemplo.es' };
  if (camino === 'auth/logout') return location.replace('admin.html');
  if (camino === 'servicios') return catalogoDemo;
  if (partes[1] === 'servicios') {
    const pendientes = s => ficticios.ofertas.filter(o => Number(o.servicio_id) === s.id && o.activa && o.fecha_fin >= hoyISO());
    const resumen = s => ({ ...s, ofertas_activas: pendientes(s).length });
    if (metodo === 'GET') return catalogoDemo.map(resumen);
    if (metodo !== 'PATCH') throw Object.assign(new Error('Método no permitido'), { codigo: 405 });
    if (!/^\d+$/.test(partes[2]) || !id) throw Object.assign(new Error('Identificador no válido'), { codigo: 400 });
    const servicio = catalogoDemo.find(s => s.id === id);
    if (!servicio) throw Object.assign(new Error('Servicio no encontrado'), { codigo: 404 });
    const invalido = mensaje => Object.assign(new Error('Datos no válidos'), { codigo: 400, campos: { importe_fijo: mensaje } });
    const valor = String(datos?.importe_fijo ?? '').trim().replace(',', '.');
    if (!/^\d{1,6}(\.\d{1,2})?$/.test(valor) || Number(valor) <= 0)
      throw invalido('Escribe un importe entre 0,01 y 999999,99 € con dos decimales como máximo.');
    const base = Math.round(Number(valor) * 100);
    for (const o of pendientes(servicio)) {
      const v = Math.round(Number(o.valor) * 100);
      const porcentaje = o.tipo_descuento === 'porcentaje';
      const queda = porcentaje ? Math.round(base * (10000 - v) / 10000) : base - v;
      const descuento = porcentaje ? String(o.valor).replace('.', ',') + ' %' : euros(o.valor);
      if (queda <= 0) throw invalido('La oferta «' + o.titulo + '» con un descuento de ' + descuento + ' dejaría la reserva gratis. Aumenta el importe.');
    }
    servicio.importe_fijo = Number(valor).toFixed(2);
    return resumen(servicio);
  }

  if (partes[1] === 'solicitudes') {
    if (metodo === 'GET') return ficticios.solicitudes.filter(s => s.estado === filtro.get('estado'));
    // Mismas transiciones y mensajes que adminSolicitudControlador.js
    const solicitud = ficticios.solicitudes.find(s => s.id === id);
    const [desde, hacia, error] = {
      confirmar: ['pendiente', 'confirmada', 'La solicitud ya no está pendiente'],
      rechazar: ['pendiente', 'rechazada', 'La solicitud ya no está pendiente'],
      completar: ['confirmada', 'completada', 'Solo se puede completar una solicitud confirmada']
    }[partes[3]];
    if (solicitud.estado !== desde) throw Object.assign(new Error(error), { codigo: 409 });
    if (partes[3] === 'confirmar' && solicitud.pedido_estado !== 'pagado')
      throw Object.assign(new Error('El pedido aún no está pagado. Se podrá confirmar cuando se pague.'), { codigo: 409 });
    return Object.assign(solicitud, { estado: hacia }, datos?.fecha_hora ? { fecha_hora_visita: datos.fecha_hora } : {});
  }
  if (partes[1] === 'chats') {
    if (!partes[2]) return { chats: ficticios.chats.map(c => ({ ...c, ultimo_mensaje: c.mensajes.at(-1).contenido, ultima_fecha: c.mensajes.at(-1).fecha })), sin_leer: ficticios.chats.filter(c => c.sin_leer).length };
    const chat = ficticios.chats.find(c => c.id === id);
    if (metodo === 'POST') chat.mensajes.push({ emisor: 'administrador', contenido: datos.contenido, fecha: ahora() });
    chat.sin_leer = 0;
    return { mensajes: chat.mensajes };
  }
  if (partes[1] === 'contactos') {
    if (metodo === 'GET') return ficticios.contactos.filter(c => c.estado === filtro.get('estado'));
    return Object.assign(ficticios.contactos.find(c => c.id === id), { estado: 'respondido' });
  }
  if (partes[1] === 'encuestas') {
    const encuestas = leerDemo('encuestas');
    if (metodo === 'PATCH') { encuestas.find(e => e.id === id).publicada = datos.publicada; guardarDemo('encuestas', encuestas); }
    return encuestas;
  }
  if (partes[1] === 'obras') {
    const obras = leerDemo('obras').map((o, i) => ({ id: o.id ?? i + 1, servicio_id: catalogoDemo.find(s => s.nombre === o.servicio)?.id, ...o }));
    if (metodo === 'GET') return obras;
    if (metodo === 'DELETE') return guardarDemo('obras', obras.filter(o => o.id !== id));
    const campos = datos instanceof FormData ? Object.fromEntries(datos) : datos;
    const obra = { titulo: campos.titulo.trim(), anio: campos.anio, servicio_id: Number(campos.servicio_id), servicio: nombreServicio(campos.servicio_id), destacada: String(campos.destacada) === 'true' };
    if (metodo === 'POST') obras.push({ ...obra, id: Date.now(), imagen: await reducirImagen(datos.get('fotos')) });
    else Object.assign(obras.find(o => o.id === id), obra);
    if (!guardarDemo('obras', obras)) throw Object.assign(new Error('No queda espacio para la imagen de prueba.'), { codigo: 507 });
    return obra;
  }
  if (partes[1] === 'ofertas') {
    if (metodo === 'GET') return ficticios.ofertas;
    if (partes[3] === 'activa') return Object.assign(ficticios.ofertas.find(o => o.id === id), datos);
    if (metodo === 'DELETE') { ficticios.ofertas = ficticios.ofertas.filter(o => o.id !== id); return { eliminada: id }; }
    const oferta = { ...datos, servicio: nombreServicio(datos.servicio_id) };
    if (metodo === 'POST') ficticios.ofertas.push({ ...oferta, id: Date.now() });
    else Object.assign(ficticios.ofertas.find(o => o.id === id), oferta);
    return oferta;
  }
  if (partes[1] === 'historicos') {
    const filas = partes[2] === 'pagos' ? leerDemo('pagos') : ficticios.solicitudes.filter(s => s.tipo_solicitud === 'presupuesto');
    const texto = (filtro.get('q') || '').toLocaleLowerCase();
    const items = filas.filter(f => {
      const dia = String(f.fecha || f.fecha_solicitud).slice(0, 10);
      return (!filtro.get('estado') || f.estado === filtro.get('estado')) &&
        (!filtro.get('servicio') || f.servicio === filtro.get('servicio')) &&
        (!filtro.get('desde') || dia >= filtro.get('desde')) && (!filtro.get('hasta') || dia <= filtro.get('hasta')) &&
        (!texto || [f.id, f.visitante_nombre, f.numero_operacion].join(' ').toLocaleLowerCase().includes(texto));
    });
    // Mismo contrato que historicoControlador.js: página pedida, total de todas y suma de los pagos aceptados
    const limite = Number(filtro.get('limite')) || 50, offset = Number(filtro.get('offset')) || 0;
    const suma = items.filter(f => f.estado === 'aceptado').reduce((s, f) => s + Number(f.importe), 0).toFixed(2);
    return { total: items.length, ...partes[2] === 'pagos' ? { suma } : {}, limite, offset, items: items.slice(offset, offset + limite) };
  }
}
