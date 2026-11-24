const acceso = document.querySelector('#acceso');
const gestion = document.querySelector('#gestion');
const estado = document.querySelector('#estado');
const lista = document.querySelector('#lista');
const reintentar = document.querySelector('#reintentar');
const actualizar = document.querySelector('#actualizar');
const salir = document.querySelector('#salir');

async function api(ruta, metodo = 'GET', datos) {
  if (demo) return respuestaDemo(ruta, datos);
  const respuesta = await fetch('/api/' + ruta, {
    method: metodo,
    cache: 'no-store',
    headers: datos ? { 'Content-Type': 'application/json' } : {},
    body: datos ? JSON.stringify(datos) : undefined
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
  lista.replaceChildren();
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

function tarjeta(solicitud) {
  const ficha = document.createElement('details');
  const titulo = document.createElement('summary');
  titulo.textContent = '#' + solicitud.id + ' · ' + solicitud.servicio + ' · ' + solicitud.visitante_nombre;
  ficha.append(titulo);
  const presupuesto = solicitud.tipo_solicitud === 'presupuesto';
  const detalles = [
    ['Correo', solicitud.visitante_correo], ['Teléfono', solicitud.visitante_telefono],
    ['Localidad', solicitud.localidad], ['Descripción', solicitud.descripcion],
    ['Piscina', solicitud.direccion_piscina], ['Inicio', solicitud.fecha_inicio?.slice(0, 10)],
    ['Fin', solicitud.fecha_fin?.slice(0, 10)], ['Horario', solicitud.horario],
    ['Observaciones', solicitud.observaciones]
  ];
  const form = document.createElement('form');
  form.noValidate = true;
  for (const [nombre, valor] of detalles) {
    if (!valor) continue;
    const linea = document.createElement('p');
    linea.textContent = nombre + ': ' + valor;
    form.append(linea);
  }
  const fecha = document.createElement('input');
  if (presupuesto) {
    fecha.type = 'datetime-local';
    fecha.id = 'cita-' + solicitud.id;
    const etiqueta = document.createElement('label');
    etiqueta.htmlFor = fecha.id;
    etiqueta.textContent = 'Fecha y hora de la visita';
    const aviso = document.createElement('small');
    aviso.id = 'error-' + fecha.id;
    aviso.className = 'error';
    fecha.required = true;
    fecha.setAttribute('aria-describedby', aviso.id);
    fecha.oninput = () => errorCampo(fecha, '');
    form.append(etiqueta, fecha, aviso);
  }
  const confirmar = document.createElement('button');
  confirmar.textContent = presupuesto ? 'Confirmar cita' : 'Confirmar socorrismo';
  form.append(confirmar);
  ficha.append(form);
  form.onsubmit = async event => {
    event.preventDefault();
    if (presupuesto && !fecha.value) {
      errorCampo(fecha, 'Indica la fecha y la hora de la visita.');
      fecha.focus();
      return;
    }
    confirmar.disabled = true;
    try {
      await api('admin/solicitudes/' + solicitud.id + '/confirmar', 'PATCH', presupuesto ? { fecha_hora: fecha.value } : {});
      ficha.remove();
      if (!lista.children.length) lista.textContent = 'No hay solicitudes pendientes.';
      estado.textContent = 'Solicitud #' + solicitud.id + ' confirmada.';
      actualizar.focus();
    } catch (error) {
      if (error.campos?.fecha_hora) {
        errorCampo(fecha, error.campos.fecha_hora);
        fecha.focus();
      }
      fallo(error);
      if ([404, 409].includes(error.codigo)) await cargar();
    } finally {
      confirmar.disabled = false;
    }
  };
  return ficha;
}

async function cargar() {
  actualizar.disabled = true;
  lista.replaceChildren();
  try {
    const solicitudes = await api('admin/solicitudes?estado=pendiente');
    if (gestion.hidden) return;
    lista.replaceChildren(...solicitudes.map(tarjeta));
    if (!solicitudes.length) lista.textContent = 'No hay solicitudes pendientes.';
  } catch (error) {
    fallo(error);
  } finally {
    actualizar.disabled = false;
  }
}

async function abrirPanel() {
  acceso.reset();
  acceso.hidden = true;
  gestion.hidden = false;
  cambiarPanel('pendientes', 'Pendientes');
  estado.textContent = '';
  actualizar.focus();
  await cargar();
  if (demo) estado.textContent = 'Panel de demostración con datos ficticios.';
}

async function iniciar() {
  reintentar.hidden = true;
  try {
    if (!demo && location.protocol === 'file:') throw new Error();
    const sesion = await api('auth/yo');
    if (sesion.rol === 'administrador') await abrirPanel();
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
    await abrirPanel();
  } catch (error) {
    fallo(error);
    for (const [nombre, mensaje] of Object.entries(error.campos || {})) {
      if (acceso.elements[nombre]) errorCampo(acceso.elements[nombre], mensaje);
    }
  } finally { boton.disabled = false; }
};
acceso.oninput = event => errorCampo(event.target, '');
actualizar.onclick = () => { estado.textContent = ''; cargar(); };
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
iniciar();
