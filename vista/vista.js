const forms = document.querySelectorAll('form[data-servicio]');
const requests = [];
const messages = {
  nombre: t('Escribe tu nombre y apellidos.'),
  telefono: t('Escribe un teléfono válido: de 9 a 15 cifras, con espacios y un + inicial si lo necesitas (máximo 20 caracteres).'),
  correo: t('Escribe un correo completo, por ejemplo, nombre@dominio.es.'),
  localidad: t('Escribe la localidad del servicio.'),
  descripcion: t('Cuéntanos qué necesitas para poder preparar el presupuesto.'),
  privacidad: t('Acepta la política de privacidad para continuar.'),
  direccion_piscina: t('Indica la dirección de la piscina.'),
  fecha_inicio: t('Elige una fecha de inicio entre hoy y dentro de un año.'),
  fecha_fin: t('Elige una fecha final igual o posterior al inicio y como máximo dentro de un año.'),
  horario: t('Indica el horario para el que necesitas socorrista.'),
  fotos: t('Adjunta como máximo 5 fotos JPG, PNG o WebP de hasta 5 MB cada una.')
};

function validate(field) {
  let valid = field.checkValidity();
  if (field.required && field.type !== 'checkbox') valid = valid && Boolean(field.value.trim());
  if (field.name === 'telefono') valid = PATRON_TELEFONO.test(field.value.trim()) && field.value.trim().length <= 20;
  if (field.name === 'correo') valid = valid && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value.trim());
  if (field.name === 'fecha_fin') valid = valid && field.value >= field.form.elements.fecha_inicio.value;
  if (field.name === 'fecha_inicio') valid = valid && field.value >= hoyISO();
  if (field.name === 'fotos') valid = field.files.length <= 5 && [...field.files].every(file =>
    ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 5 * 1024 * 1024);
  field.setAttribute('aria-invalid', String(!valid));
  document.getElementById('error-' + field.id).textContent = valid ? '' : messages[field.name];
  return valid;
}

function drawCart() {
  const list = document.querySelector('#lista');
  document.querySelector('#tramitar').hidden = !requests.length;
  list.replaceChildren();
  for (const contador of document.querySelectorAll('#cantidad, #cantidad-movil')) {
    contador.textContent = requests.length;
  }
  if (!requests.length) list.textContent = t('El carrito está vacío.');
  for (const request of requests) {
    const row = document.createElement('article');
    const title = document.createElement('h2');
    title.textContent = t('Solicitud de {servicio}', { servicio: t(request.get('servicio')) });
    const detail = document.createElement('p');
    detail.lang = 'es';
    detail.textContent = request.has('direccion_piscina')
      ? [request.get('direccion_piscina'), fechaCorta(request.get('fecha_inicio')), fechaCorta(request.get('fecha_fin')), request.get('horario')].join(' · ')
      : request.get('localidad') + ' · ' + request.get('descripcion');
    const importe = nuevo('p', !request.get('importe') ? t('Importe pendiente de confirmar.') :
      t('Importe: {importe}', { importe: euros(request.get('importe')) }) +
      (Number(request.get('importe')) < Number(request.get('importe_original')) ? ' ' + t('(oferta aplicada)') : ''));
    const fotos = Number(request.get('total_fotos') ?? request.getAll('fotos').filter(foto => foto.size).length);
    if (fotos) importe.textContent += ' · ' + t('Fotos adjuntas: {cantidad}', { cantidad: fotos });
    const remove = document.createElement('button');
    remove.textContent = t('Quitar solicitud');
    remove.onclick = async () => {
      remove.disabled = true;
      try {
        if (request.has('id')) await recurso('carrito/' + encodeURIComponent(request.get('id')), 'DELETE');
      } catch (error) {
        if (error.codigo !== 404) { // 404: el servidor ya no la tenía, se quita también aquí
          avisoCarrito.textContent = error.message;
          remove.disabled = false;
          return;
        }
      }
      requests.splice(requests.indexOf(request), 1);
      drawCart();
      document.querySelector('#carrito h1').focus();
    };
    row.append(title, detail, importe, remove);
    list.append(row);
  }
  if (requests.length && requests.every(request => request.get('importe'))) {
    list.append(nuevo('p', t('Total: {importe}', { importe: euros(requests.reduce((suma, r) => suma + Number(r.get('importe')), 0)) }), { className: 'total' }));
  }
}

function showPage(mover = true) {
  const sections = [...document.querySelectorAll('main > section')];
  const page = sections.find(section => '#' + section.id === location.hash) || sections[0];
  for (const section of sections) section.hidden = section !== page;
  document.title = page.querySelector('h1').textContent + ' · MONFERGRA';
  if (!mover) return; // al cargar la web el foco no se mueve: el primer Tab llega a «Saltar al contenido»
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
    const conFoco = document.activeElement === boton; // como en panel.js: desactivarlo le quita el foco
    boton.disabled = true;
    let aviso = form.querySelector('[role=status]');
    if (!aviso) {
      aviso = document.createElement('p');
      aviso.setAttribute('role', 'status');
      boton.before(aviso);
    }
    aviso.textContent = '';
    try {
      if (!await guardarLinea(form, request)) requests.push(request);
    } catch (error) {
      aviso.textContent = error.message;
      for (const [nombre, texto] of Object.entries(error.campos || {})) {
        const campo = form.elements[nombre];
        if (!campo) continue;
        campo.setAttribute('aria-invalid', 'true');
        document.getElementById('error-' + campo.id).textContent = texto;
      }
      // Foco en el primer campo inválido en el orden del formulario (solo si existe y es visible)
      [...form.querySelectorAll('[aria-invalid=true]')].find(campo => campo.offsetParent)?.focus();
      return;
    } finally {
      boton.disabled = false;
      if (conFoco && document.activeElement === document.body) boton.focus(); // error sin campo (403, 429…): el foco no se pierde
    }
    form.reset();
    drawCart();
    location.hash = 'carrito';
  });
}
// Mismo intervalo que el servidor: desde hoy hasta el mismo día del año que viene (checkValidity comprueba min y max)
for (const campo of document.querySelectorAll('[name=fecha_inicio], [name=fecha_fin]')) Object.assign(campo, { min: hoyISO(), max: unAnioISO() });
document.querySelector('.saltar').onclick = event => {
  event.preventDefault(); // la navegación usa el fragmento de la URL, así que solo se mueve el foco
  document.querySelector('main > section:not([hidden]) h1').focus();
};
window.addEventListener('hashchange', () => showPage());
drawCart();
showPage(false);

// Menú plegable en móvil: solo se activa con JavaScript
{
  const boton = document.querySelector('#menu-boton');
  const menu = document.querySelector('#menu-principal');
  const movil = matchMedia('(max-width: 52rem)');
  const abrir = abierto => {
    boton.setAttribute('aria-expanded', abierto);
    menu.hidden = movil.matches && !abierto; // oculto, sus enlaces no reciben el foco
  };
  const ajustar = () => { boton.hidden = !movil.matches; abrir(false); };
  boton.addEventListener('click', () => abrir(boton.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', event => {
    const enlace = event.target.closest('a');
    if (!movil.matches || !enlace) return;
    abrir(false);
    boton.focus(); // si cambia la pantalla, showPage() lleva después el foco al título
    if (enlace.hash === location.hash) { event.preventDefault(); showPage(); } // misma pantalla: no hay hashchange
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || boton.getAttribute('aria-expanded') !== 'true') return;
    abrir(false);
    boton.focus();
  });
  movil.addEventListener('change', ajustar);
  ajustar();
}
