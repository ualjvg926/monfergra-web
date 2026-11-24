const avisoCarrito = document.createElement('p');
avisoCarrito.setAttribute('role', 'status');
document.querySelector('#lista').before(avisoCarrito);
let catalogo = null;
async function recurso(ruta, metodo = 'GET', cuerpo) {
  const respuesta = await fetch('/api/' + ruta, {
    method: metodo, headers: cuerpo ? {'Content-Type':'application/json'} : {},
    body: cuerpo ? JSON.stringify(cuerpo) : undefined
  });
  const json = await respuesta.json();
  if (!json.ok) throw Object.assign(new Error(json.error), {campos:json.campos});
  return json.data;
}
const modoServidor = (async () => {
  if (!['http:', 'https:'].includes(location.protocol) || location.hostname.endsWith('.github.io')) return false;
  try { await recurso('salud'); } catch { return false; }
  try {
    catalogo = await recurso('servicios');
    const carrito = await recurso('carrito');
    for (const linea of carrito.lineas) {
      const datos = new FormData();
      for (const [k,v] of Object.entries(linea)) datos.set(k,v);
      requests.push(datos);
    }
    drawCart();
  } catch { catalogo = null; avisoCarrito.textContent = 'No se pudo cargar el carrito. Recarga para reintentar.'; }
  return true;
})();

async function guardarLinea(form, datos) {
  if (!await modoServidor) return;
  if (!catalogo) throw new Error('Catálogo no disponible. Recarga la página.');
  const servicio = catalogo.find(s => s.nombre === form.dataset.servicio);
  if (!servicio) throw new Error('Servicio no disponible en el catálogo.');
  if (form.elements.fotos?.files.length) throw new Error('El servidor aún no admite fotos. Retíralas para continuar.');
  const cuerpo = Object.fromEntries(datos);
  delete cuerpo.fotos;
  cuerpo.servicio_id = servicio.id;
  const linea = await recurso('carrito','POST',cuerpo);
  datos.set('id',linea.id);
}
