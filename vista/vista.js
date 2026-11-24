const forms = document.querySelectorAll('form[data-servicio]');
const requests = [];
const messages = {
  nombre: 'Escribe tu nombre y apellidos.',
  telefono: 'Escribe tu número de teléfono con su prefijo si corresponde.',
  correo: 'Escribe un correo completo, por ejemplo, nombre@dominio.es.',
  localidad: 'Escribe la localidad del servicio.',
  descripcion: 'Cuéntanos qué necesitas para poder preparar el presupuesto.',
  privacidad: 'Acepta la política de privacidad para continuar.',
  direccion_piscina: 'Indica la dirección de la piscina.',
  fecha_inicio: 'Elige la fecha de inicio.',
  fecha_fin: 'Elige una fecha final igual o posterior al inicio.',
  horario: 'Indica el horario para el que necesitas socorrista.',
  fotos: 'Elige archivos de imagen para adjuntar las fotos.'
};

function validate(field) {
  let valid = field.checkValidity();
  if (field.required && field.type !== 'checkbox') valid = valid && Boolean(field.value.trim());
  if (field.name === 'telefono') valid = /^\+?[\d ]{9,15}$/.test(field.value.trim()) && /\d{9,15}/.test(field.value.replace(/ /g, ''));
  if (field.name === 'correo') valid = valid && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value.trim());
  if (field.name === 'fecha_fin') valid = valid && field.value >= field.form.elements.fecha_inicio.value;
  if (field.name === 'fotos') valid = [...field.files].every(file => file.type.startsWith('image/'));
  field.setAttribute('aria-invalid', String(!valid));
  document.getElementById('error-' + field.id).textContent = valid ? '' : messages[field.name];
  return valid;
}

function drawCart() {
  const list = document.querySelector('#lista');
  document.querySelector('#tramitar').hidden = !requests.length;
  list.replaceChildren();
  document.querySelector('#cantidad').textContent = requests.length;
  if (!requests.length) list.textContent = 'El carrito está vacío.';
  for (const request of requests) {
    const row = document.createElement('article');
    const title = document.createElement('h2');
    title.textContent = 'Solicitud de ' + request.get('servicio');
    const detail = document.createElement('p');
    detail.textContent = request.has('direccion_piscina')
      ? [request.get('direccion_piscina'), request.get('fecha_inicio'), request.get('fecha_fin'), request.get('horario')].join(' · ')
      : request.get('localidad') + ' · ' + request.get('descripcion');
    const remove = document.createElement('button');
    remove.textContent = 'Quitar solicitud';
    remove.onclick = async () => {
      remove.disabled = true;
      try {
        if (request.has('id')) await recurso('carrito/' + encodeURIComponent(request.get('id')), 'DELETE');
      } catch (error) {
        avisoCarrito.textContent = error.message;
        remove.disabled = false;
        return;
      }
      requests.splice(requests.indexOf(request), 1);
      drawCart();
      document.querySelector('#carrito h1').focus();
    };
    row.append(title, detail, remove);
    list.append(row);
  }
}

function showPage() {
  const sections = [...document.querySelectorAll('main > section')];
  const page = sections.find(section => '#' + section.id === location.hash) || sections[0];
  for (const section of sections) section.hidden = section !== page;
  document.title = page.querySelector('h1').textContent + ' · MONFERGRA';
  const target = document.getElementById(location.hash.slice(1));
  if (target && target !== page && page.contains(target)) {
    target.tabIndex = -1;
    target.focus();
    target.scrollIntoView();
  } else {
    page.querySelector('h1').focus();
  }
}

for (const form of forms) {
  form.addEventListener('input', event => {
    if (event.target.name === 'fecha_inicio' && form.elements.fecha_fin.value) validate(form.elements.fecha_fin);
    if (event.target.getAttribute('aria-invalid') === 'true') validate(event.target);
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const invalid = [...form.querySelectorAll('input, textarea')].filter(field => !validate(field));
    if (invalid.length) return invalid[0].focus();
    const request = new FormData(form);
    request.set('servicio', form.dataset.servicio);
    const boton = form.querySelector('button');
    if (boton.disabled) return;
    boton.disabled = true;
    let aviso = form.querySelector('[role=status]');
    if (!aviso) {
      aviso = document.createElement('p');
      aviso.setAttribute('role', 'status');
      boton.before(aviso);
    }
    aviso.textContent = '';
    try {
      await guardarLinea(form, request);
    } catch (error) {
      aviso.textContent = error.message;
      for (const [nombre, texto] of Object.entries(error.campos || {})) {
        const campo = form.elements[nombre];
        if (!campo) continue;
        campo.setAttribute('aria-invalid', 'true');
        document.getElementById('error-' + campo.id).textContent = texto;
      }
      return;
    } finally { boton.disabled = false; }
    requests.push(request);
    form.reset();
    drawCart();
    location.hash = 'carrito';
  });
}
window.addEventListener('hashchange', showPage);
drawCart();
showPage();
