// Sesión del administrador, llamadas a la API y navegación entre las secciones de panel.js.
const demo = new URLSearchParams(location.search).get('demo') === '1';
const acceso = document.querySelector('#acceso');
const gestion = document.querySelector('#gestion');
const estado = document.querySelector('#estado');
const zona = document.querySelector('#zona');
const reintentar = document.querySelector('#reintentar');
const salir = document.querySelector('#salir');
const correoAdmin = document.querySelector('#correo-admin');

async function api(ruta, metodo = 'GET', datos) {
  if (demo) return respuestaDemo(ruta, metodo, datos);
  const archivos = datos instanceof FormData;
  const respuesta = await fetch('/api/' + ruta, {
    method: metodo,
    cache: 'no-store',
    headers: datos && !archivos ? { 'Content-Type': 'application/json' } : {},
    body: !datos || archivos ? datos : JSON.stringify(datos)
  });
  const resultado = await respuesta.json();
  if (!respuesta.ok || !resultado.ok) {
    throw Object.assign(new Error(resultado.error || 'No se pudo completar la operación.'), {
      codigo: respuesta.status, campos: resultado.campos || {}
    });
  }
  return resultado.data;
}

function mostrarAcceso() {
  correoAdmin.hidden = true;
  correoAdmin.textContent = '';
  liberarPdf();
  zona.replaceChildren();
  gestion.hidden = true;
  acceso.hidden = false;
  acceso.elements.usuario.focus();
}

function fallo(error) {
  if (error.codigo === 401 || error.codigo === 403) mostrarAcceso();
  estado.textContent = error.codigo ? error.message : 'No se pudo conectar con el controlador. Abre el panel desde el servidor de MONFERGRA.';
}

function errorCampo(campo, mensaje) {
  campo.setAttribute('aria-invalid', String(Boolean(mensaje)));
  document.getElementById(campo.getAttribute('aria-describedby')).textContent = mensaje;
}

// Cada visita dibuja en un bloque nuevo: una respuesta lenta de otra sección no puede pisar la actual.
let visita = 0;
async function abrir(clave) {
  const turno = ++visita;
  liberarPdf(); // panel.js: el PDF preparado de la pantalla anterior
  const bloque = nuevo('div', 'Cargando…');
  zona.replaceChildren(bloque);
  for (const boton of document.querySelectorAll('[data-panel]')) {
    boton.removeAttribute('aria-current');
    if (boton.dataset.panel === clave) {
      boton.setAttribute('aria-current', 'page');
      for (let d = boton.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
    }
  }
  try {
    const nodos = await vistas[clave]();
    if (turno === visita) bloque.replaceChildren(...nodos);
  } catch (error) {
    if (turno !== visita) return;
    bloque.textContent = '';
    fallo(error);
  }
}
for (const boton of document.querySelectorAll('[data-panel]')) {
  boton.onclick = async () => {
    estado.textContent = '';
    await abrir(boton.dataset.panel);
    if (matchMedia('(max-width: 42rem)').matches) zona.scrollIntoView(); // en móvil el menú queda encima
  };
}

async function abrirPanel(sesion) {
  correoAdmin.textContent = sesion.correo || '';
  correoAdmin.hidden = !sesion.correo;
  acceso.reset();
  acceso.hidden = true;
  gestion.hidden = false;
  estado.textContent = demo ? 'Panel de demostración con datos ficticios.' : '';
  await abrir('inicio');
}

async function iniciar() {
  reintentar.hidden = true;
  correoAdmin.hidden = true;
  correoAdmin.textContent = '';
  try {
    if (!demo && location.protocol === 'file:') throw new Error();
    const sesion = await api('auth/yo');
    if (sesion.rol === 'administrador') await abrirPanel(sesion);
    else { mostrarAcceso(); estado.textContent = 'Accede con una cuenta de administración.'; }
  } catch (error) {
    if (error.codigo === 401) { mostrarAcceso(); estado.textContent = ''; }
    else { fallo(error); reintentar.hidden = false; }
  }
}

acceso.onsubmit = async event => {
  event.preventDefault();
  const usuario = acceso.elements.usuario;
  const contrasena = acceso.elements.contrasena;
  errorCampo(usuario, usuario.value.trim() ? '' : 'Escribe tu usuario.');
  errorCampo(contrasena, contrasena.value ? '' : 'Escribe tu contraseña.');
  const invalido = acceso.querySelector('[aria-invalid=true]');
  if (invalido) return invalido.focus();
  const boton = acceso.querySelector('button');
  boton.disabled = true;
  try {
    await api('auth/admin/login', 'POST', { usuario: usuario.value.trim(), contrasena: contrasena.value });
    await iniciar();
  } catch (error) {
    // Un 401 aquí es «usuario o contraseña incorrectos», no una sesión caducada.
    estado.textContent = error.message;
    for (const [nombre, mensaje] of Object.entries(error.campos || {})) {
      if (acceso.elements[nombre]) errorCampo(acceso.elements[nombre], mensaje);
    }
  } finally { boton.disabled = false; }
};
window.addEventListener('pageshow', event => { if (event.persisted) iniciar(); });
acceso.oninput = event => errorCampo(event.target, '');
reintentar.onclick = iniciar;
salir.onclick = async () => {
  salir.disabled = true;
  try {
    await api('auth/logout', 'POST');
    mostrarAcceso();
    estado.textContent = 'Sesión cerrada.';
  } catch (error) { fallo(error); }
  finally { salir.disabled = false; }
};
