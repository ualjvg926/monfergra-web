// Contacto, encuesta, pedido, pago y contenidos que publica Administración.
const seleccion = selector => document.querySelector(selector);
const PASOS = [['carrito', t('Carrito')], ['confirmacion', t('Tus datos')], ['pago', t('Pago')], ['resultado', t('Confirmación')]];
const SOLICITUD = { 'Obras y mantenimiento': '#solicitud-obras', Piscinas: '#presupuesto', Socorrismo: '#solicitud-socorrismo' };
let resultado = null; // último intento de pago

// Importes del servidor: decimal de MariaDB como texto («50.00») o número, sin negativos y dentro de DECIMAL(8,2).
// Devuelve céntimos enteros o null: así null o '' no pasan por cero y las sumas no arrastran errores de coma flotante.
const centimos = valor => (typeof valor === 'number' || typeof valor === 'string') && /^\d{1,6}(\.\d{1,2})?$/.test(valor)
  ? Math.round(valor * 100) : null;
// Única condición para mostrar el desglose y dejar pagar: lo que se cobra es válido y suma exactamente el total.
// Un total de 0,00 es válido (oferta del 100 %); «nada que pagar» es no tener líneas cobradas, no sumar cero.
function cuadra(cobradas, total) {
  const importes = cobradas.map(s => centimos(s.importe));
  const suma = importes.reduce((a, b) => a + b, 0);
  return !importes.includes(null) && centimos(total) === suma;
}
// Se deja pagar con desglose válido y total mayor que cero. El controlador rechaza cobrar 0,00 € (HTTP 409,
// pagoModelo.js): un pedido gratuito de antes se muestra, pero no se simula su pago ni se emite justificante.
// La aceptación de reservas gratuitas está pendiente de acuerdo con Marcos y el cliente.
const pagable = pedido => Boolean(pedido?.solicitudes) && centimos(pedido.total) > 0;

// El pedido sin pagar se recuerda en la pestaña para poder reintentar tras recargar.
function leerPedido() {
  try {
    const pedido = JSON.parse(sessionStorage.getItem('monfergra-pedido'));
    // Un desglose guardado que no cuadre se descarta: se vuelve a pedir al servidor antes de dejar pagar.
    if (pedido?.solicitudes && !(pedido.solicitudes.length && cuadra(pedido.solicitudes, pedido.total))) delete pedido.solicitudes;
    return pedido;
  } catch { return null; }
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
  if (campo.name === 'contacto') {
    if (valor.length > 150) {
      marcar(campo, t('Máximo 150 caracteres.'));
      return false;
    }
    valido = PATRON_CORREO.test(valor) || PATRON_TELEFONO.test(valor);
  }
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
    const conFoco = document.activeElement === boton; // como en panel.js: desactivarlo le quita el foco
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
    } finally {
      boton.disabled = false;
      if (conFoco && document.activeElement === document.body) boton.focus(); // error sin campo (403, 429…): el foco no se pierde
    }
  };
}

prepararFormulario('mensaje', async (datos, form) => {
  const servidor = await modoServidor;
  datos.contacto = datos.contacto.trim();
  if (servidor) await recurso('contacto', 'POST', datos);
  form.reset();
  return servidor ? t('Mensaje enviado. Te responderemos lo antes posible.') : t('Prueba completada. Los datos no se han enviado.');
});

prepararFormulario('encuesta', async (datos, form) => {
  if (await modoServidor) {
    await recurso('encuestas', 'POST', datos);
    form.reset();
    cargarOpiniones();
    return t('Gracias por tu valoración.');
  }
  const guardada = anotarDemo('encuestas', {
    id: Date.now(), servicio: datos.servicio_id, puntuacion: Number(datos.puntuacion),
    comentario: datos.comentario.trim(), nombre_mostrado: datos.nombre_mostrado.trim(), publicada: false, fecha: ahora()
  });
  if (!guardada) throw new Error(t('No se pudo guardar la prueba en esta pestaña.'));
  form.reset();
  return t('Gracias. Valoración de prueba guardada en esta pestaña.');
});

prepararFormulario('facturacion', async (datos, form) => {
  if (await modoServidor) {
    // Valor real de la casilla: el servidor la exige marcada (400 con campos.condiciones)
    datos.condiciones = form.elements.condiciones.checked;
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
    return [t(linea.get('servicio')), linea.get('localidad') || linea.get('direccion_piscina'), importe ? euros(importe) : '']
      .filter(Boolean).join(' · ');
  });
}

// El pedido guardado en la base es la única fuente de las líneas, importes, total y estado que se pagan.
// Cada línea se identifica por el número de su solicitud: nunca se cruza con el carrito por posición.
const lineasPedido = pedido => pedido.solicitudes.map(s => t('Solicitud nº {id} · {servicio} · {importe}', { id: s.id, servicio: t(s.servicio), importe: euros(s.importe) }));
let desglose = null; // { id, error }: consulta del detalle del pedido de esta pestaña, en curso o fallida

async function cargarDesglose(id) {
  desglose = { id, error: '' };
  pintarPago(leerPedido());
  let aviso = '';
  try {
    const guardado = await recurso('pedidos/' + id);
    const solicitudes = guardado?.solicitudes;
    if (guardado?.id !== id || !['pendiente_pago', 'pagado', 'cancelado'].includes(guardado.estado)
      || !Array.isArray(solicitudes) || !solicitudes.length
      || solicitudes.some(s => !Number.isInteger(s?.id) || !s.servicio || centimos(s.importe) === null || typeof s.estado !== 'string')) {
      throw new Error(t('El servidor ha devuelto una respuesta inesperada.'));
    }
    // El total del servidor debe coincidir con las líneas que cuenta: en un pedido pagado, las cobradas (también una
    // rechazada después del pago); en los demás, las no rechazadas.
    const cobradas = solicitudes.filter(s => guardado.estado === 'pagado' ? s.cobrada === true : s.estado !== 'rechazada');
    if (!cuadra(cobradas, guardado.total)) {
      throw new Error(t('El servidor ha devuelto una respuesta inesperada.'));
    }
    const actual = leerPedido();
    if (desglose?.id !== id || actual?.id !== id) return; // respuesta antigua o de otro pedido: no se toca nada
    if (guardado.estado === 'cancelado') {
      guardarPedido(null);
      aviso = t('El pedido nº {id} está cancelado: los pedidos sin pagar se cancelan a los 7 días. Puedes volver a solicitar el servicio o contactar con MONFERGRA indicando ese número.', { id });
    } else if (guardado.estado !== 'pendiente_pago') {
      guardarPedido(null);
      aviso = t('El pedido nº {id} ya no está pendiente de pago ({estado}). Si tienes dudas, contacta con MONFERGRA.', { id, estado: t('pagado') });
    } else if (!cobradas.length) {
      guardarPedido(null);
      aviso = t('MONFERGRA ha rechazado todas las solicitudes del pedido nº {id}: no hay nada que pagar. Si tienes dudas, contacta con MONFERGRA.', { id });
    } else {
      guardarPedido({ id, total: guardado.total, totalCarrito: actual.totalCarrito, rechazadas: solicitudes.length - cobradas.length,
        solicitudes: cobradas.map(({ id, servicio, importe }) => ({ id, servicio, importe })) });
    }
    desglose = null;
  } catch (error) {
    if (desglose?.id !== id || leerPedido()?.id !== id) return;
    if (error.codigo === 404) { // la sesión ya no tiene ese pedido: no se puede pagar desde aquí
      guardarPedido(null);
      desglose = null;
      aviso = t('No encontramos el pedido nº {id} en esta sesión (puede haber caducado). Contacta con MONFERGRA indicando ese número.', { id });
    } else {
      desglose.error = t('No se ha podido obtener el desglose del pedido nº {id}{codigo}. {mensaje} No puedes pagar hasta verlo. El pedido está guardado: vuelve a intentarlo.', {
        id, codigo: error.codigo ? ' ' + t('(error {codigo})', { codigo: error.codigo }) : '', mensaje: error.message
      });
    }
  }
  if (aviso) avisoCarrito.textContent = aviso;
  if (location.hash === '#pago') revisarPedido();
}

// Estado de la pasarela según el pedido: sin desglose del servidor no se muestran importes de línea ni se deja pagar.
function pintarPago(pedido) {
  const completo = Boolean(pedido?.solicitudes);
  for (const boton of [seleccion('#aprobar'), seleccion('#rechazar')]) boton.disabled = Boolean(pedido) && !pagable(pedido);
  seleccion('#reintentar-desglose').hidden = completo || !desglose?.error;
  if (!pedido) return seleccion('#aviso-pedido').textContent = '';
  // El total confirmado al crear el pedido solo se enseña si es un importe válido; para pagar hace falta además el desglose.
  const confirmado = centimos(pedido.total);
  const datos = { id: pedido.id, importe: euros(pedido.total) };
  seleccion('#total-pago').textContent = completo ? t('Total a pagar: {importe}', datos)
    : confirmado === null ? t('Pedido nº {id}: importe sin confirmar', datos) : t('Total confirmado del pedido nº {id}: {importe}', datos);
  const enCarrito = centimos(pedido.totalCarrito);
  const cambio = enCarrito !== null && enCarrito !== confirmado;
  if (completo && !pagable(pedido)) { // total de 0,00 €: explicación y alternativa, conservando el número del pedido
    return seleccion('#aviso-pedido').replaceChildren(
      t('El pedido nº {id} suma {importe} y la pasarela no puede cobrar un importe de cero, así que no se registra ningún pago ni se emite justificante. Tu pedido sigue guardado con ese número:', datos), ' ',
      nuevo('a', t('escríbenos desde Contacto'), { href: '#contacto' }), ' ', t('indicándolo y lo revisamos.'));
  }
  seleccion('#aviso-pedido').textContent = !completo
    ? desglose?.error || t('Consultando el desglose del pedido nº {id}…', datos)
    : pedido.rechazadas ? (pedido.rechazadas === 1
      ? t('MONFERGRA ha rechazado una solicitud del pedido y no se cobra. El desglose y el total solo incluyen las demás.')
      : t('MONFERGRA ha rechazado {cantidad} solicitudes del pedido y no se cobran. El desglose y el total solo incluyen las demás.', { cantidad: pedido.rechazadas }))
    : cambio ? t('Importe confirmado: {importe}. En el carrito figuraban {carrito}: al confirmar se aplican los precios y las ofertas vigentes a las solicitudes que había entonces en el carrito. Revisa el desglose; se cobrará el importe confirmado.', {
      ...datos, carrito: euros(pedido.totalCarrito)
    }) : '';
}

// Estado del pago según lo que ha confirmado el servidor (no según la posición de la ruta):
// «aceptado» solo tras un pago aceptado; «rechazado» tras el último intento rechazado de este pedido;
// «sin confirmar» si no se ha podido leer el pedido; en otro caso, «pendiente». Cada estado lleva símbolo y texto.
function estadoPago(ruta, pedido) {
  if (ruta === '#resultado') return resultado.aprobado ? t('✓ Pago aceptado') : t('✗ Pago rechazado');
  if (pedido && !pedido.solicitudes) return t('? Pago sin confirmar');
  const rechazado = resultado && !resultado.aprobado && (resultado.pedidoId ?? null) === (pedido?.id ?? null);
  return rechazado ? t('✗ Pago rechazado') : t('Pago pendiente');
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

// El resultado normalmente solo vive en memoria. Al cambiar de idioma conservamos
// el identificador de pago en esta entrada del historial y volvemos a consultar la API.
window.addEventListener('cambio-idioma', () => {
  if (location.hash === '#resultado' && resultado?.pagoId) {
    history.replaceState({ ...history.state, pagoIdioma: resultado.pagoId }, '');
  }
});

async function recuperarResultado() {
  const id = history.state?.pagoIdioma;
  if (!Number.isSafeInteger(id)) return;
  const { pagoIdioma, ...resto } = history.state;
  history.replaceState(resto, '');
  try {
    const pago = await recurso('pagos/' + id);
    const pedido = await recurso('pedidos/' + pago.pedido_id);
    if (location.hash !== '#resultado' || resultado) return;
    const aprobado = pago.estado === 'aceptado';
    const solicitudes = pedido.solicitudes.filter(s => aprobado ? s.cobrada === true : s.estado !== 'rechazada');
    resultado = {
      servidor: true, pagoId: id, pedidoId: pedido.id, aprobado,
      facturaUrl: aprobado ? '/api/pedidos/' + pedido.id + '/factura' : null,
      lineas: cuadra(solicitudes, pago.importe) ? lineasPedido({ solicitudes }) : [],
      operacion: pago.numero_operacion, importe: pago.importe, fecha: pago.fecha
    };
    mostrarResultado();
  } catch (error) {
    if (location.hash === '#resultado') avisoCarrito.textContent = error.message;
  }
}

async function revisarPedido() {
  const servidor = await modoServidor;
  if (servidor && ['#carrito', '#confirmacion'].includes(location.hash)) {
    await sincronizarCarrito().catch(error => { avisoCarrito.textContent = error.message; });
  }
  if (servidor && location.hash === '#resultado' && !resultado) await recuperarResultado();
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
      t('Tienes el pedido nº {id} sin pagar. Si confirmas otro antes, no podrás volver a este.', { id: pedido.id }), ' ',
      nuevo('a', t('Pagar el pedido'), { href: '#pago' }));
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
  // Desde el 14/12 el servidor no registra un importe distinto del confirmado (responde 409): no hace falta avisar de diferencias.
  seleccion('#resultado-texto').textContent = ok ? t('Pago correcto (simulado, sin cargo real).') : t('El pago no se ha realizado. Puedes volver a intentarlo.');
  seleccion('#resultado-datos').replaceChildren(...[
    [t('Número de operación'), resultado.operacion],
    [t('Importe'), resultado.importe === null ? t('Pendiente de confirmar') : euros(resultado.importe)],
    [t('Fecha'), fecha(resultado.fecha)]
  ].flatMap(([nombre, valor]) => [nuevo('dt', nombre), nuevo('dd', valor)]));
  seleccion('#reintento').hidden = ok;
  // Con servidor, el justificante es la factura PDF real; si el pago se aceptó pero no llegó factura_url, no se inventa otro.
  const sinFactura = ok && resultado.servidor && !resultado.facturaUrl;
  seleccion('#justificante').hidden = !ok || sinFactura;
  seleccion('#estado-justificante').textContent = sinFactura ? t('El pago consta, pero la factura aún no está disponible. Contacta con MONFERGRA.') : '';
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
    catch { throw new Error(t('No se pudo conectar con el servidor. Inténtalo de nuevo.')); }
    if (!respuesta.ok) {
      const json = await respuesta.json().catch(() => null);
      throw new Error(json?.error ? traducirServidor(json.error) : t('No se pudo obtener el justificante (error {codigo}).', { codigo: respuesta.status }));
    }
    const pdf = await respuesta.blob();
    if (pdf.type !== 'application/pdf') throw new Error(t('El servidor no ha devuelto un PDF.'));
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
  let pedidoId = null; // pedido al que pertenece este intento
  // R-01: si al volver la respuesta la pestaña ya tiene otro pedido, este intento no toca su referencia, botones ni resultado;
  // solo deja un aviso con el número del pedido anterior, delante de lo que ya mostrara la pasarela.
  const ajeno = () => pedidoId !== null && leerPedido()?.id !== pedidoId;
  const avisarAjeno = texto => { estado.textContent = texto + (estado.textContent && ' ' + estado.textContent); };
  try {
    servidor = await modoServidor;
    if (servidor) {
      const pedido = leerPedido();
      if (!pedido) return location.replace('#carrito');
      if (!pagable(pedido)) return; // sin el desglose del servidor o con total 0,00 € no se autoriza el pago (ver pintarPago)
      pedidoId = pedido.id;
      // importe: el total que el visitante ve y confirma al pulsar. Si el servidor calcula otro, responde 409 sin cobrar.
      const pago = await recurso('pagos', 'POST', { pedido_id: pedido.id, importe: pedido.total, resultado: exito ? 'aceptado' : 'rechazado' });
      if (ajeno()) return avisarAjeno(t('El pago del pedido nº {id} ha quedado {estado}.', { id: pedidoId, estado: pago.estado === 'aceptado' ? t('aceptado') : t('rechazado') }));
      resultado = { servidor: true, pagoId: pago.id, pedidoId: pedido.id, facturaUrl: /^\/api\/pedidos\/\d+\/factura$/.test(pago.factura_url) ? pago.factura_url : null, // solo la ruta propia que devuelve el servidor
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
    if (ajeno()) return avisarAjeno(t('No se ha podido confirmar el pago del pedido nº {id}: {mensaje}', { id: pedidoId, mensaje: error.message }));
    estado.textContent = error.message;
    if (error.codigo === 404) {
      guardarPedido(null);
      estado.textContent = t('Este pedido ya no admite pagos desde aquí. Contacta con MONFERGRA.');
    } else if (error.codigo === 409) {
      // 409: el pedido cambió. Con «importe», solo cambió el total y no se registró ningún pago: se muestra el nuevo total
      // mientras llega el desglose, y pagarlo exige otra pulsación (nunca se reintenta solo). Sin «importe» (pagado,
      // cancelado, todo rechazado o 0,00 €), cargarDesglose decide si se retira (con aviso) o se muestra sin dejar pagar.
      const pedido = leerPedido();
      const nuevoTotal = centimos(error.importe) !== null ? error.importe : null;
      if (pedido) guardarPedido({ id: pedido.id, total: nuevoTotal ?? pedido.total, totalCarrito: pedido.totalCarrito });
      if (nuevoTotal === null) estado.textContent = error.message.replace(/\.?$/, '.') + ' ' + t('Hemos vuelto a consultar el pedido.');
      if (pedido) cargarDesglose(pedido.id).then(() => {
        if (document.activeElement === document.body) seleccion('#pago h1').focus(); // los botones se desactivan: el foco no se pierde
      });
    }
  } finally {
    const pedido = servidor ? leerPedido() : null;
    if (!ajeno()) for (const boton of botones) boton.disabled = Boolean(pedido) && !pagable(pedido);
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
// Desde Mi área se puede retomar un pedido en otra pestaña. El servidor comprueba a quién pertenece.
{
  const parametros = new URLSearchParams(location.search);
  const pagar = parametros.get('pagar');
  if (pagar !== null && /^[1-9]\d{0,9}$/.test(pagar)) {
    const id = Number(pagar);
    if (leerPedido()?.id !== id) guardarPedido({ id });
    history.replaceState(null, '', location.pathname + '#pago');
  } else if (pagar !== null) {
    parametros.delete('pagar');
    history.replaceState(null, '', location.pathname + (parametros.size ? '?' + parametros : '') + location.hash);
  }
}
window.addEventListener('hashchange', revisarPedido);
revisarPedido();

/* ---------- Opiniones, ofertas, obras e importes ---------- */

function pintarOpiniones(zona, resumen, opiniones) {
  zona.replaceChildren();
  if (!resumen.total) return zona.append(nuevo('p', t('Aún no hay valoraciones.')));
  zona.append(nuevo('p', resumen.media + ' / 5 · ' + (resumen.total === 1 ? t('1 encuesta') : t('{total} encuestas', { total: resumen.total })), { className: 'total' }),
    nuevo('small', t('Datos en directo de las encuestas')));
  for (const servicio of resumen.por_servicio.filter(s => s.total)) {
    const linea = nuevo('label', t(servicio.servicio) + ': ' + servicio.media + ' / 5 ');
    linea.append(nuevo('meter', null, { min: 0, max: 5, value: servicio.media }));
    zona.append(linea);
  }
  for (const opinion of opiniones) {
    const cita = nuevo('blockquote', '★'.repeat(opinion.puntuacion) + ' ' + opinion.comentario);
    cita.lang = 'es';
    const pie = nuevo('small');
    pie.append(nuevo('span', t(opinion.servicio), { lang: idioma }));
    if (opinion.nombre_mostrado) pie.append(' · ', opinion.nombre_mostrado);
    pie.append(' · ', fechaCorta(opinion.fecha));
    cita.append(pie);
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
    const datos = { importe: euros(oferta ? oferta.importe_con_oferta : servicio.importe_fijo) };
    form.querySelector('.importe').textContent = (servicio.tipo_solicitud === 'presupuesto'
      ? t('Importe de la visita técnica: {importe}', datos) : t('Importe de la reserva: {importe}', datos))
      + (oferta ? ' ' + t('(oferta aplicada)') : '');
  }
}

function pintarOfertas(ofertas) {
  seleccion('#ofertas').hidden = !ofertas.length;
  seleccion('#ofertas div').replaceChildren(...ofertas.map(oferta => {
    const tarjeta = nuevo('article');
    const detalle = nuevo('p', t(oferta.servicio));
    if (oferta.descripcion) detalle.append(' · ', nuevo('span', oferta.descripcion, { lang: 'es' }));
    tarjeta.append(
      nuevo('strong', oferta.tipo_descuento === 'porcentaje' ? t('{valor} % de descuento', { valor: Number(oferta.valor) }) : t('{importe} de descuento', { importe: euros(oferta.valor) })),
      nuevo('h3', oferta.titulo, { lang: 'es' }), detalle,
      nuevo('a', t('Solicitar →'), { href: SOLICITUD[oferta.servicio] || '#servicios' }));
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
    desplegable.append(nuevo('option', t(servicio.nombre), { value: servicio.id }));
  }
  if (!servidor) {
    return pintarObras(leerDemo('obras').map(obra => ({ ...obra, fotos: [{ url: obra.imagen }] })));
  }
  cargarOpiniones();
  recurso('ofertas/activas').then(ofertas => { pintarImportes(ofertas); pintarOfertas(ofertas); }).catch(() => pintarImportes([]));
  recurso('obras').then(pintarObras).catch(() => {});
})();
