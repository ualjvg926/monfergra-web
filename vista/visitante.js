// Contacto, encuesta, pedido, pago y contenidos que publica Administración.
const seleccion = selector => document.querySelector(selector);
const PASOS = [['carrito', 'Carrito'], ['confirmacion', 'Tus datos'], ['pago', 'Pago'], ['resultado', 'Confirmación']];
const SOLICITUD = { 'Obras y mantenimiento': '#solicitud-obras', Piscinas: '#presupuesto', Socorrismo: '#solicitud-socorrismo' };
let resultado = null; // último intento de pago

// El pedido sin pagar se recuerda en la pestaña para poder reintentar tras recargar.
function leerPedido() {
  try { return JSON.parse(sessionStorage.getItem('monfergra-pedido')); } catch { return null; }
}
function guardarPedido(pedido) {
  if (pedido) sessionStorage.setItem('monfergra-pedido', JSON.stringify(pedido));
  else sessionStorage.removeItem('monfergra-pedido');
}

/* ---------- Formularios de contacto, encuesta y facturación ---------- */

function marcar(campo, mensaje) {
  campo.setAttribute('aria-invalid', String(Boolean(mensaje)));
  document.getElementById('aviso-' + campo.id).textContent = mensaje;
}
function comprobar(campo) {
  const valor = campo.value.trim();
  let valido = campo.checkValidity() && (!campo.required || campo.type === 'checkbox' || Boolean(valor));
  if (campo.type === 'email' && valor) valido = valido && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);
  marcar(campo, valido ? '' : campo.dataset.error);
  return valido;
}

function prepararFormulario(id, enviar) {
  const form = document.getElementById(id);
  const estado = form.querySelector('[role=status]');
  const campos = [...form.querySelectorAll('[aria-describedby]')];
  form.oninput = event => {
    estado.textContent = '';
    if (event.target.getAttribute('aria-invalid') === 'true') comprobar(event.target);
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const errores = campos.filter(campo => !comprobar(campo));
    if (errores.length) return errores[0].focus();
    const boton = form.querySelector('button');
    if (boton.disabled) return;
    boton.disabled = true;
    estado.textContent = '';
    try {
      const datos = Object.fromEntries(new FormData(form));
      estado.textContent = await enviar(datos, form) || '';
    } catch (error) {
      estado.textContent = error.message;
      for (const [nombre, mensaje] of Object.entries(error.campos || {})) {
        if (form.elements[nombre]) marcar(form.elements[nombre], mensaje);
      }
      form.querySelector('[aria-invalid=true]')?.focus();
    } finally { boton.disabled = false; }
  };
}

prepararFormulario('mensaje', async (datos, form) => {
  const servidor = await modoServidor;
  if (servidor) await recurso('contacto', 'POST', datos);
  form.reset();
  return servidor ? 'Mensaje enviado. Te responderemos lo antes posible.' : 'Prueba completada. Los datos no se han enviado.';
});

prepararFormulario('encuesta', async (datos, form) => {
  if (await modoServidor) {
    await recurso('encuestas', 'POST', datos);
    form.reset();
    cargarOpiniones();
    return 'Gracias por tu valoración.';
  }
  const guardada = anotarDemo('encuestas', {
    id: Date.now(), servicio: datos.servicio_id, puntuacion: Number(datos.puntuacion),
    comentario: datos.comentario.trim(), nombre_mostrado: datos.nombre_mostrado.trim(), publicada: false, fecha: ahora()
  });
  if (!guardada) throw new Error('No se pudo guardar la prueba en esta pestaña.');
  form.reset();
  return 'Gracias. Valoración de prueba guardada en esta pestaña.';
});

prepararFormulario('facturacion', async (datos, form) => {
  if (await modoServidor) {
    delete datos.condiciones;
    // Lo que el visitante veía en el carrito, solo para avisarle si el importe confirmado es otro.
    const totalCarrito = requests.length && requests.every(r => r.get('importe'))
      ? requests.reduce((suma, r) => suma + Number(r.get('importe')), 0).toFixed(2) : null;
    const pedido = await recurso('pedidos', 'POST', datos);
    // Se guarda ya la referencia: si falla la consulta del detalle, el pedido no se pierde ni se vuelve a crear.
    // Sin «solicitudes», la pasarela pide el desglose al servidor antes de dejar pagar (cargarDesglose).
    guardarPedido({ id: pedido.pedido_id, total: pedido.total, totalCarrito });
    await sincronizarCarrito().catch(() => { requests.length = 0; drawCart(); });
    form.reset();
  }
  location.hash = 'pago';
});

/* ---------- Carrito > Tus datos > Pago > Confirmación ---------- */

// Resumen del carrito (Carrito, Tus datos y demostración). La pasarela usa el pedido guardado (lineasPedido).
function resumenPedido() {
  return requests.map(linea => {
    const importe = linea.get('importe');
    return [linea.get('servicio'), linea.get('localidad') || linea.get('direccion_piscina'), importe ? euros(importe) : '']
      .filter(Boolean).join(' · ');
  });
}

// El pedido guardado en la base es la única fuente de las líneas, importes, total y estado que se pagan.
// Cada línea se identifica por el número de su solicitud: nunca se cruza con el carrito por posición.
const lineasPedido = pedido => pedido.solicitudes.map(s => 'Solicitud nº ' + s.id + ' · ' + s.servicio + ' · ' + euros(s.importe));
let desglose = null; // { id, error }: consulta del detalle del pedido de esta pestaña, en curso o fallida

async function cargarDesglose(id) {
  desglose = { id, error: '' };
  pintarPago(leerPedido());
  let aviso = '';
  try {
    const guardado = await recurso('pedidos/' + id);
    const solicitudes = guardado?.solicitudes;
    if (guardado?.id !== id || typeof guardado.estado !== 'string' || !Array.isArray(solicitudes) || !solicitudes.length || !(Number(guardado.total) > 0)
      || solicitudes.some(s => !Number.isInteger(s.id) || !s.servicio || !(Number(s.importe) >= 0))) {
      throw new Error('El servidor ha devuelto una respuesta inesperada.');
    }
    const actual = leerPedido();
    if (desglose?.id !== id || actual?.id !== id) return; // respuesta antigua o de otro pedido: no se toca nada
    if (guardado.estado !== 'pendiente_pago') {
      guardarPedido(null);
      aviso = 'El pedido nº ' + id + ' ya no está pendiente de pago (' + guardado.estado.replace('_', ' ') + '). Si tienes dudas, contacta con MONFERGRA.';
    } else {
      guardarPedido({ id, total: guardado.total, totalCarrito: actual.totalCarrito, solicitudes: solicitudes.map(({ id, servicio, importe }) => ({ id, servicio, importe })) });
    }
    desglose = null;
  } catch (error) {
    if (desglose?.id !== id || leerPedido()?.id !== id) return;
    if (error.codigo === 404) { // la sesión ya no tiene ese pedido: no se puede pagar desde aquí
      guardarPedido(null);
      desglose = null;
      aviso = 'No encontramos el pedido nº ' + id + ' en esta sesión (puede haber caducado). Contacta con MONFERGRA indicando ese número.';
    } else {
      desglose.error = 'No se ha podido obtener el desglose del pedido nº ' + id + (error.codigo ? ' (error ' + error.codigo + ')' : '') +
        '. ' + error.message + ' No puedes pagar hasta verlo. El pedido está guardado: vuelve a intentarlo.';
    }
  }
  if (aviso) avisoCarrito.textContent = aviso;
  if (location.hash === '#pago') revisarPedido();
}

// Estado de la pasarela según el pedido: sin desglose del servidor no se muestran importes de línea ni se deja pagar.
function pintarPago(pedido) {
  const completo = Boolean(pedido?.solicitudes);
  for (const boton of [seleccion('#aprobar'), seleccion('#rechazar')]) boton.disabled = Boolean(pedido) && !completo;
  seleccion('#reintentar-desglose').hidden = completo || !desglose?.error;
  if (!pedido) return seleccion('#aviso-pedido').textContent = '';
  seleccion('#total-pago').textContent = (completo ? 'Total a pagar: ' : 'Total confirmado del pedido nº ' + pedido.id + ': ') + euros(pedido.total);
  const cambio = pedido.totalCarrito && Number(pedido.totalCarrito) !== Number(pedido.total);
  seleccion('#aviso-pedido').textContent = !completo
    ? desglose?.error || 'Consultando el desglose del pedido nº ' + pedido.id + '…'
    : cambio ? 'Importe confirmado: ' + euros(pedido.total) + '. En el carrito figuraban ' + euros(pedido.totalCarrito) +
      ': al confirmar se aplican las ofertas vigentes y las solicitudes que había entonces en el carrito. Revisa el desglose; se cobrará el importe confirmado.' : '';
}

// Estado del pago según lo que ha confirmado el servidor (no según la posición de la ruta):
// «aceptado» solo tras un pago aceptado; «rechazado» tras el último intento rechazado de este pedido;
// «sin confirmar» si no se ha podido leer el pedido; en otro caso, «pendiente». Cada estado lleva símbolo y texto.
function estadoPago(ruta, pedido) {
  if (ruta === '#resultado') return resultado.aprobado ? '✓ Pago aceptado' : '✗ Pago rechazado';
  if (pedido && !pedido.solicitudes) return '? Pago sin confirmar';
  const rechazado = resultado && !resultado.aprobado && (resultado.pedidoId ?? null) === (pedido?.id ?? null);
  return rechazado ? '✗ Pago rechazado' : 'Pago pendiente';
}

function pintarPasos(ruta) {
  const actual = PASOS.findIndex(([id]) => '#' + id === ruta);
  const nav = seleccion('#pasos');
  nav.hidden = actual < 0;
  const pedido = leerPedido();
  nav.firstElementChild.replaceChildren(...PASOS.map(([id, nombre], i) => {
    const paso = nuevo('li');
    const hecho = i < actual;
    // Carrito y «Tus datos» ya están hechos al llegar a una pantalla posterior; el pago solo cuando el servidor lo confirma
    let texto = (hecho && id !== 'pago' ? '✓ ' : '') + nombre;
    if (id === 'pago' && i <= actual) texto = estadoPago(ruta, pedido);
    const volver = hecho && !resultado?.aprobado && (id === 'carrito' || (id === 'pago' ? pedido : requests.length));
    if (volver) paso.append(nuevo('a', texto, { href: '#' + id }));
    else paso.textContent = texto;
    if (i === actual) paso.setAttribute('aria-current', 'step');
    return paso;
  }));
}

async function revisarPedido() {
  const servidor = await modoServidor;
  if (servidor && ['#carrito', '#confirmacion'].includes(location.hash)) {
    await sincronizarCarrito().catch(error => { avisoCarrito.textContent = error.message; });
  }
  const ruta = location.hash;
  const pedido = servidor ? leerPedido() : null;
  if (ruta === '#confirmacion' && !requests.length) return location.replace(pedido ? '#pago' : '#carrito');
  if (ruta === '#pago' && !(servidor ? pedido : requests.length)) return location.replace('#carrito');
  if (ruta === '#resultado' && !resultado) return location.replace('#carrito');

  // Al llegar a la pasarela (también tras recargar) sin desglose, se consulta una vez; luego, con «Reintentar».
  if (ruta === '#pago' && pedido && !pedido.solicitudes && desglose?.id !== pedido.id) cargarDesglose(pedido.id);
  const lineas = ruta === '#resultado' ? resultado.lineas : ruta === '#pago' && pedido ? (pedido.solicitudes ? lineasPedido(pedido) : []) : resumenPedido();
  for (const lista of document.querySelectorAll('.resumen')) lista.replaceChildren(...lineas.map(texto => nuevo('li', texto)));
  seleccion('#total-pago').textContent = '';
  pintarPago(pedido);
  seleccion('#volver-datos').hidden = Boolean(pedido);
  for (const aviso of document.querySelectorAll('.pendiente')) {
    aviso.hidden = !pedido;
    if (pedido) aviso.replaceChildren(
      'Tienes el pedido nº ' + pedido.id + ' sin pagar. Si confirmas otro antes, no podrás volver a este. ',
      nuevo('a', 'Pagar el pedido', { href: '#pago' }));
  }
  if (ruta === '#confirmacion') {
    const form = seleccion('#facturacion');
    // Se propone el contacto de la primera solicitud para no perderlo ni escribirlo dos veces.
    form.elements.titular.value ||= requests[0].get('nombre') || '';
    form.elements.emailfactura.value ||= requests[0].get('correo') || '';
  }
  pintarPasos(ruta);
}

function mostrarResultado() {
  const ok = resultado.aprobado;
  seleccion('#resultado-texto').textContent = ok ? 'Pago correcto (simulado, sin cargo real).' : 'El pago no se ha realizado. Puedes volver a intentarlo.';
  seleccion('#resultado-datos').replaceChildren(...[
    ['Número de operación', resultado.operacion],
    ['Importe', resultado.importe === null ? 'Pendiente de confirmar' : euros(resultado.importe)],
    ['Fecha', fecha(resultado.fecha)]
  ].flatMap(([nombre, valor]) => [nuevo('dt', nombre), nuevo('dd', valor)]));
  seleccion('#reintento').hidden = ok;
  // Con servidor, el justificante es la factura PDF real; si el pago se aceptó pero no llegó factura_url, no se inventa otro.
  const sinFactura = ok && resultado.servidor && !resultado.facturaUrl;
  seleccion('#justificante').hidden = !ok || sinFactura;
  seleccion('#estado-justificante').textContent = sinFactura ? 'El pago consta, pero la factura aún no está disponible. Contacta con MONFERGRA.' : '';
}

// Descarga la factura del servidor (misma sesión). Se comprueba antes para mostrar el error en la página y no un JSON suelto.
async function descargarJustificante() {
  const estado = seleccion('#estado-justificante');
  if (!resultado.servidor) return window.print(); // demostración: no hay factura real
  const boton = seleccion('#justificante');
  boton.disabled = true;
  estado.textContent = '';
  try {
    let respuesta;
    try { respuesta = await fetch(resultado.facturaUrl, { cache: 'no-store' }); }
    catch { throw new Error('No se pudo conectar con el servidor. Inténtalo de nuevo.'); }
    if (!respuesta.ok) {
      const json = await respuesta.json().catch(() => null);
      throw new Error(json?.error || 'No se pudo obtener el justificante (error ' + respuesta.status + ').');
    }
    const pdf = await respuesta.blob();
    if (pdf.type !== 'application/pdf') throw new Error('El servidor no ha devuelto un PDF.');
    const enlace = nuevo('a', '', { href: URL.createObjectURL(pdf), download: 'justificante-' + resultado.operacion + '.pdf' });
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 60000);
  } catch (error) { estado.textContent = error.message; }
  finally { boton.disabled = false; }
}

async function resolverPago(exito) {
  const botones = [seleccion('#aprobar'), seleccion('#rechazar')];
  const estado = seleccion('#estado-pago');
  if (botones[0].disabled) return;
  for (const boton of botones) boton.disabled = true;
  estado.textContent = '';
  let servidor = false;
  try {
    servidor = await modoServidor;
    if (servidor) {
      const pedido = leerPedido();
      if (!pedido) return location.replace('#carrito');
      if (!pedido.solicitudes) return; // sin el desglose del servidor no se autoriza el pago (ver pintarPago)
      const pago = await recurso('pagos', 'POST', { pedido_id: pedido.id, resultado: exito ? 'aceptado' : 'rechazado' });
      resultado = { servidor: true, pedidoId: pedido.id, facturaUrl: /^\/api\/pedidos\/\d+\/factura$/.test(pago.factura_url) ? pago.factura_url : null, // solo la ruta propia que devuelve el servidor
         aprobado: pago.estado === 'aceptado', lineas: lineasPedido(pedido), operacion: pago.numero_operacion, importe: pago.importe, fecha: pago.fecha };
      if (resultado.aprobado) guardarPedido(null);
    } else {
      if (!requests.length) return;
      resultado = { aprobado: exito, lineas: resumenPedido(), operacion: 'DEMO-' + Date.now(), importe: null, fecha: ahora() };
      if (exito) {
        anotarDemo('pagos', { id: Date.now(), numero_operacion: resultado.operacion, importe: 0, estado: 'aceptado', fecha: resultado.fecha, visitante_nombre: seleccion('#titular').value });
        requests.length = 0;
        drawCart();
        seleccion('#facturacion').reset();
      }
    }
    mostrarResultado();
    location.hash = 'resultado';
  } catch (error) {
    estado.textContent = error.message;
    if ([404, 409].includes(error.codigo)) {
      guardarPedido(null);
      estado.textContent = 'Este pedido ya no admite pagos desde aquí. Contacta con MONFERGRA.';
    }
  } finally {
    const pedido = servidor ? leerPedido() : null;
    for (const boton of botones) boton.disabled = Boolean(pedido) && !pedido.solicitudes;
  }
}
seleccion('#aprobar').onclick = () => resolverPago(true);
seleccion('#rechazar').onclick = () => resolverPago(false);
seleccion('#reintentar-desglose').onclick = async () => {
  const pedido = leerPedido();
  if (!pedido || pedido.solicitudes) return;
  await cargarDesglose(pedido.id);
  if (document.activeElement === document.body) seleccion('#pago h1').focus(); // el botón se oculta: el foco no se pierde
};
seleccion('#justificante').onclick = descargarJustificante;
window.addEventListener('hashchange', revisarPedido);
revisarPedido();

/* ---------- Opiniones, ofertas, obras e importes ---------- */

function pintarOpiniones(zona, resumen, opiniones) {
  zona.replaceChildren();
  if (!resumen.total) return zona.append(nuevo('p', 'Aún no hay valoraciones.'));
  zona.append(nuevo('p', resumen.media + ' / 5 · ' + resumen.total + (resumen.total === 1 ? ' encuesta' : ' encuestas'), { className: 'total' }),
    nuevo('small', 'Datos en directo de las encuestas'));
  for (const servicio of resumen.por_servicio.filter(s => s.total)) {
    const linea = nuevo('label', servicio.servicio + ': ' + servicio.media + ' / 5 ');
    linea.append(nuevo('meter', null, { min: 0, max: 5, value: servicio.media }));
    zona.append(linea);
  }
  for (const opinion of opiniones) {
    const cita = nuevo('blockquote', '★'.repeat(opinion.puntuacion) + ' ' + opinion.comentario);
    cita.append(nuevo('small', [opinion.servicio, opinion.nombre_mostrado, fecha(opinion.fecha).slice(0, 10)].filter(Boolean).join(' · ')));
    zona.append(cita);
  }
}

async function cargarOpiniones(limitePagina = 6) {
  try {
    const [resumen, opiniones] = await Promise.all([recurso('encuestas/resumen'), recurso('encuestas/publicadas?limite=' + limitePagina)]);
    pintarOpiniones(seleccion('#opiniones-inicio'), resumen, opiniones.slice(0, 3));
    pintarOpiniones(seleccion('#opiniones-lista'), resumen, opiniones);
    seleccion('#mas-opiniones').hidden = limitePagina >= 20 || opiniones.length < limitePagina;
  } catch { /* se queda el texto inicial */ }
}
seleccion('#mas-opiniones').onclick = () => cargarOpiniones(20);

function pintarImportes(ofertas) {
  for (const form of document.querySelectorAll('form[data-servicio]')) {
    const servicio = catalogo?.find(s => s.nombre === form.dataset.servicio);
    if (!servicio) continue;
    const oferta = ofertas.filter(o => o.servicio_id === servicio.id).sort((a, b) => a.importe_con_oferta - b.importe_con_oferta)[0];
    form.querySelector('.importe').textContent =
      (servicio.tipo_solicitud === 'presupuesto' ? 'Importe de la visita técnica: ' : 'Importe de la reserva: ') +
      euros(oferta ? oferta.importe_con_oferta : servicio.importe_fijo) + (oferta ? ' (oferta aplicada)' : '');
  }
}

function pintarOfertas(ofertas) {
  seleccion('#ofertas').hidden = !ofertas.length;
  seleccion('#ofertas div').replaceChildren(...ofertas.map(oferta => {
    const tarjeta = nuevo('article');
    tarjeta.append(
      nuevo('strong', oferta.tipo_descuento === 'porcentaje' ? Number(oferta.valor) + ' % de descuento' : euros(oferta.valor) + ' de descuento'),
      nuevo('h3', oferta.titulo), nuevo('p', [oferta.servicio, oferta.descripcion].filter(Boolean).join(' · ')),
      nuevo('a', 'Solicitar →', { href: SOLICITUD[oferta.servicio] || '#servicios' }));
    return tarjeta;
  }));
}

function pintarObras(obras) {
  const destacadas = seleccion('#destacadas');
  const galerias = { 'Obras y mantenimiento': seleccion('#galeria-obras'), Piscinas: seleccion('#galeria-piscinas') };
  const vaciadas = new Set();
  for (const obra of obras) {
    const seccion = galerias[obra.servicio];
    if (seccion && !vaciadas.has(seccion)) { // las obras reales sustituyen a las imágenes ilustrativas
      vaciadas.add(seccion);
      seccion.querySelector('.galeria').replaceChildren();
      seccion.querySelector('.provisional').hidden = true;
    }
    for (const foto of obra.fotos) {
      if (seccion) mostrarObra(seccion.querySelector('.galeria'), { ...obra, imagen: foto.url });
    }
    if (obra.destacada && obra.fotos.length) {
      destacadas.hidden = false;
      mostrarObra(destacadas, { ...obra, imagen: obra.fotos[0].url });
    }
  }
}

(async () => {
  const servidor = await modoServidor;
  const desplegable = seleccion('#servicio-encuesta');
  for (const servicio of servidor ? catalogo || [] : SERVICIOS.map(nombre => ({ id: nombre, nombre }))) {
    desplegable.append(nuevo('option', servicio.nombre, { value: servicio.id }));
  }
  if (!servidor) {
    return pintarObras(leerDemo('obras').map(obra => ({ ...obra, fotos: [{ url: obra.imagen }] })));
  }
  cargarOpiniones();
  recurso('ofertas/activas').then(ofertas => { pintarImportes(ofertas); pintarOfertas(ofertas); }).catch(() => pintarImportes([]));
  recurso('obras').then(pintarObras).catch(() => {});
})();
