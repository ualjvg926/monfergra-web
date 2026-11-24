const seleccion = selector => document.querySelector(selector);
let justificante = [];
let aprobado = null;

function resumenPedido() {
  return requests.map(linea => linea.get('servicio') + ' · ' + (linea.get('localidad') || linea.get('direccion_piscina')));
}

function revisarPedido() {
  const ruta = location.hash;
  if (['#pago', '#confirmacion'].includes(ruta) && !requests.length) location.replace('#carrito');
  if (ruta === '#resultado' && aprobado === null) location.replace('#carrito');
  const datos = ruta === '#resultado' ? justificante : resumenPedido();
  for (const lista of document.querySelectorAll('.resumen')) {
    lista.replaceChildren(...datos.map(texto => {
      const li = document.createElement('li');
      li.textContent = texto;
      return li;
    }));
  }
}

for (const id of ['encuesta', 'mensaje', 'facturacion']) {
  const form = document.getElementById(id);
  function comprobar(campo) {
    const valido = campo.checkValidity() && Boolean(campo.value.trim());
    const aviso = document.getElementById('aviso-' + campo.id);
    aviso.textContent = valido ? '' : campo.type === 'email' ? 'Escribe un correo válido.' :
      'Completa el campo «' + campo.labels[0].textContent + '».';
    campo.setAttribute('aria-invalid', String(!valido));
    return valido;
  }
  form.oninput = event => {
    form.querySelector('[role=status]').textContent = '';
    if (event.target.getAttribute('aria-invalid') === 'true') comprobar(event.target);
  };
  form.onsubmit = event => {
    event.preventDefault();
    const errores = [...form.querySelectorAll('[required]')].filter(campo => !comprobar(campo));
    if (errores.length) return errores[0].focus();
    if (id === 'facturacion') location.hash = 'pago';
    else if (id === 'encuesta') {
      const ok = anotarDemo('encuestas', {nota: Number(form.querySelector('select').value), comentario: form.querySelector('textarea').value.trim()});
      form.querySelector('[role=status]').textContent = ok ? 'Valoración de prueba guardada en esta pestaña.' : 'No se pudo guardar la prueba en esta pestaña.';
      if (ok) form.reset();
    } else form.querySelector('[role=status]').textContent = 'Prueba completada. Los datos no se han enviado.';
  };
}
function resolverPago(exito) {
  if (!requests.length) return;
  justificante = resumenPedido();
  aprobado = exito;
  seleccion('#resultado-texto').textContent = exito ? 'Justificante de prueba · Pago simulado aprobado.' : 'Pago de prueba rechazado. Puedes volver a intentarlo.';
  seleccion('#reintento').hidden = exito;
  if (exito) {
    anotarDemo('pagos', {referencia: 'DEMO-' + Date.now(), servicios: justificante.length, estado:'Aprobado (simulado)'});
    for (let i = requests.length - 1; i >= 0; i--) {
      if (!requests[i].has('id')) requests.splice(i, 1);
    }
    drawCart();
    seleccion('#facturacion').reset();
  }
  location.hash = 'resultado';
}
seleccion('#aprobar').onclick = () => resolverPago(true);
seleccion('#rechazar').onclick = () => resolverPago(false);
window.addEventListener('hashchange', revisarPedido);
revisarPedido();

const destacadas = document.querySelector('#destacadas');
for (const obra of leerDemo('obras')) {
  const galeria = obra.servicio === 'Piscinas' ? '#galeria-piscinas' : '#galeria-obras';
  mostrarObra(document.querySelector(galeria + ' .galeria'), obra);
  if (obra.destacada) {
    destacadas.hidden = false;
    mostrarObra(destacadas, obra);
  }
}
