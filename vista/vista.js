const form = document.querySelector('form');
const requests = [];
const messages = {
  nombre: 'Escribe tu nombre y apellidos.',
  telefono: 'Escribe tu número de teléfono con su prefijo si corresponde.',
  correo: 'Escribe un correo completo, por ejemplo, nombre@dominio.es.',
  localidad: 'Escribe la localidad del servicio.',
  descripcion: 'Cuéntanos qué necesitas para poder preparar el presupuesto.',
  privacidad: 'Acepta la política de privacidad para continuar.',
  fotos: 'Elige archivos de imagen para adjuntar las fotos.'
};

function validate(field) {
  let valid = field.checkValidity();
  if (field.required && field.type !== 'checkbox') valid = valid && Boolean(field.value.trim());
  if (field.id === 'telefono') {
    const digits = field.value.replace(/[\s().-]/g, '');
    valid = /^\+?\d{7,15}$/.test(digits);
  }
  if (field.id === 'fotos') valid = [...field.files].every(file => file.type.startsWith('image/'));
  field.setAttribute('aria-invalid', String(!valid));
  document.getElementById('error-' + field.id).textContent = valid ? '' : messages[field.id];
  return valid;
}

function drawCart() {
  const list = document.querySelector('#lista');
  list.replaceChildren();
  document.querySelector('#cantidad').textContent = requests.length;
  if (!requests.length) list.textContent = 'El carrito está vacío.';
  for (const request of requests) {
    const row = document.createElement('article');
    const title = document.createElement('h2');
    title.textContent = 'Solicitud de piscinas';
    const detail = document.createElement('p');
    detail.textContent = request.get('localidad') + ' · ' + request.get('descripcion');
    const remove = document.createElement('button');
    remove.textContent = 'Quitar solicitud';
    remove.onclick = () => {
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

form.addEventListener('input', event => {
  if (event.target.getAttribute('aria-invalid') === 'true') validate(event.target);
});
form.addEventListener('submit', event => {
  event.preventDefault();
  const invalid = [...form.querySelectorAll('input, textarea')].filter(field => !validate(field));
  if (invalid.length) return invalid[0].focus();
  requests.push(new FormData(form));
  form.reset();
  drawCart();
  location.hash = 'carrito';
});
window.addEventListener('hashchange', showPage);
drawCart();
showPage();
