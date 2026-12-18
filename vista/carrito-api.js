// Conexión del visitante con la API. Sin servidor (archivo local o GitHub Pages) se usa la demostración.
const avisoCarrito = nuevo('p');
avisoCarrito.setAttribute('role', 'status');
document.querySelector('#lista').before(avisoCarrito);
let catalogo = null;

async function recurso(ruta, metodo = 'GET', cuerpo) {
  const archivos = cuerpo instanceof FormData;
  let respuesta;
  try {
    respuesta = await fetch('/api/' + ruta, {
      method: metodo, cache: 'no-store',
      headers: cuerpo && !archivos ? { 'Content-Type': 'application/json' } : {},
      body: !cuerpo || archivos ? cuerpo : JSON.stringify(cuerpo)
    });
  } catch { throw new Error(t('No se pudo conectar con el servidor. Inténtalo de nuevo.')); }
  const json = await respuesta.json().catch(() => null);
  if (!json) throw new Error(t('No se pudo completar la operación.'));
  if (!json.ok) throw Object.assign(new Error(traducirServidor(json.error)), { campos: traducirCampos(json.campos), codigo: respuesta.status, importe: json.importe });
  return json.data;
}

// En modo servidor, el carrito de la sesión es el que manda.
async function sincronizarCarrito() {
  const carrito = await recurso('carrito');
  requests.length = 0;
  for (const linea of carrito.lineas) {
    const datos = new FormData();
    for (const [clave, valor] of Object.entries(linea)) datos.set(clave, valor ?? '');
    requests.push(datos);
  }
  drawCart();
}

const modoServidor = (async () => {
  if (!['http:', 'https:'].includes(location.protocol) || location.hostname.endsWith('.github.io')) return false;
  try { await recurso('salud'); } catch { return false; }
  try {
    catalogo = await recurso('servicios');
    await sincronizarCarrito();
  } catch { avisoCarrito.textContent = t('No se pudo cargar el catálogo o el carrito. Recarga para reintentar.'); }
  return true;
})();

async function actualizarAccesoCliente() {
  const enlace = document.querySelector('#enlace-cliente');
  if (!await modoServidor) return;
  const sesion = await recurso('auth/yo').catch(() => null);
  enlace.textContent = sesion?.rol === 'cliente' ? t('Mi área') : t('Iniciar sesión');
}
actualizarAccesoCliente();
window.addEventListener('pageshow', event => { if (event.persisted) actualizarAccesoCliente(); });

// Devuelve false en la demostración. Si fallan las fotos, retira la línea para no dejarla a medias.
async function guardarLinea(form, datos) {
  if (!await modoServidor) return false;
  const servicio = catalogo?.find(s => s.nombre === form.dataset.servicio);
  if (!servicio) throw new Error(t('Servicio no disponible. Recarga la página.'));
  const fotos = [...(form.elements.fotos?.files || [])];
  const cuerpo = Object.fromEntries(datos);
  delete cuerpo.fotos;
  cuerpo.servicio_id = servicio.id;
  const linea = await recurso('carrito', 'POST', cuerpo);
  if (fotos.length) {
    const envio = new FormData();
    for (const foto of fotos) envio.append('fotos', foto);
    try { await recurso('carrito/' + linea.id + '/fotos', 'POST', envio); }
    catch (error) {
      await recurso('carrito/' + linea.id, 'DELETE').catch(() => {});
      throw error;
    }
  }
  await sincronizarCarrito().catch(() => { avisoCarrito.textContent = t('Solicitud guardada. Recarga para ver el carrito.'); });
  return true;
}
