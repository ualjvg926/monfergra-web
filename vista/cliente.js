const acceso = document.querySelector('#acceso-cliente');
const estado = document.querySelector('#estado-cliente');
const panel = document.querySelector('#panel-cliente');
const cuenta = document.querySelector('#cuenta-cliente');
const documentos = document.querySelector('#documentos-cliente');
const reintentar = document.querySelector('#reintentar-cliente');
const salir = document.querySelector('#salir-cliente');
const formularios = document.querySelector('#formularios-cliente');
const registro = document.querySelector('#registro-cliente');
const avisoRegistro = document.querySelector('#aviso-registro');
const verSesion = document.querySelector('#ver-sesion');

async function api(ruta, metodo = 'GET', datos) {
  const respuesta = await fetch('/api/' + ruta, {
    method: metodo,
    cache: 'no-store',
    headers: datos ? { 'Content-Type': 'application/json' } : {},
    body: datos ? JSON.stringify(datos) : undefined
  });
  const resultado = await respuesta.json();
  if (!respuesta.ok || !resultado.ok) {
    throw Object.assign(new Error(traducirServidor(resultado.error)), { codigo: respuesta.status, campos: traducirCampos(resultado.campos) });
  }
  return resultado.data;
}

const porId = id => document.getElementById(id);
const menu = porId('menu-area');
const perfil = porId('perfil');
const clave = porId('cambio-clave');
const chat = porId('chat-cliente');
const filtros = porId('filtros-historial');
const anterior = porId('anterior');
const siguiente = porId('siguiente');
const tipoDoc = porId('tipo-documento');
const obraDoc = porId('obra-documento');
const secciones = [...panel.querySelectorAll('section')];
let guardado, misDocumentos = [], visita = 0, sesion = 0;

function nodo(tipo, contenido) {
  const elemento = document.createElement(tipo);
  if (contenido != null) elemento.textContent = contenido;
  return elemento;
}

function cabecera(privada) {
  for (const id of ['marca-web', 'vista-visitante', 'titulo-cliente']) porId(id).hidden = privada;
  for (const id of ['marca-area', 'menu-area', 'volver-web', 'salir-cliente']) porId(id).hidden = !privada;
  panel.hidden = !privada;
  document.body.classList.toggle('mi-area', privada);
}

function limpiar(form) {
  form.reset();
  for (const campo of form.querySelectorAll('[aria-describedby^="error-"]')) errorCampo(campo, '');
  const aviso = form.querySelector('[role=status]');
  if (aviso) aviso.textContent = '';
}

function limpiarArea() {
  sesion++;
  visita++;
  guardado = null;
  misDocumentos = [];
  respuestas = 0; // la conversación se vacía: otra cuenta no hereda el recuento
  cabecera(false);
  for (const form of [perfil, clave, chat, filtros]) limpiar(form);
  for (const id of ['cuenta-cliente', 'en-curso', 'resultados-historial', 'pagina', 'documentos-cliente', 'total-documentos', 'conversacion'])
    porId(id).replaceChildren();
  tipoDoc.value = obraDoc.value = '';
  document.title = t('Mi área · MONFERGRA');
}

function mostrarAcceso(mensaje = '') {
  limpiarArea();
  reintentar.hidden = true;
  formularios.hidden = false;
  estado.textContent = mensaje;
  acceso.elements.correo.focus();
}

function devolverFoco(anterior) {
  if ((!document.activeElement || document.activeElement === document.body) &&
      anterior?.isConnected && !anterior.closest('[hidden]')) anterior.focus();
}

function mensajeError(error) {
  return error.codigo ? error.message : t('El área de cliente requiere conexión con el servidor de MONFERGRA.');
}

function errorCampo(campo, mensaje) {
  campo.setAttribute('aria-invalid', String(Boolean(mensaje)));
  porId(campo.getAttribute('aria-describedby')).textContent = mensaje;
}

function falloArea(error, form) {
  if (error.codigo === 401) return mostrarAcceso(error.message);
  if (error.codigo === 403) return mostrarAcceso(t('Para crear una cuenta, cierra primero la sesión del panel de administración.'));
  const general = mensajeError(error);
  if (form) {
    const aviso = form.querySelector('[role=status]') || estado;
    estado.textContent = '';
    let juntoAlCampo = false;
    for (const [nombre, mensaje] of Object.entries(error.campos || {})) {
      if (!form.elements[nombre]) continue;
      errorCampo(form.elements[nombre], mensaje);
      if (mensaje === general) juntoAlCampo = true;
    }
    if (form === chat) {
      if (!error.campos?.contenido) errorCampo(chat.elements.contenido, general);
      juntoAlCampo = true;
    }
    aviso.textContent = juntoAlCampo ? '' : general;
    form.querySelector('[aria-invalid=true]')?.focus();
  } else {
    estado.textContent = general;
    reintentar.hidden = false;
    reintentar.focus();
  }
}

function tabla(zona, titulo, columnas, filas, vacio) {
  if (!filas.length) {
    zona.textContent = vacio;
    return;
  }
  const caja = nodo('div');
  caja.className = 'tabla';
  caja.tabIndex = 0;
  caja.setAttribute('role', 'region');
  caja.setAttribute('aria-label', titulo);
  const tabla = nodo('table');
  tabla.createCaption().textContent = titulo;
  tabla.caption.className = 'oculto';
  const cabecera = tabla.createTHead().insertRow();
  for (const columna of columnas) {
    const th = nodo('th', columna);
    th.scope = 'col';
    cabecera.append(th);
  }
  const cuerpo = tabla.createTBody();
  for (const fila of filas) {
    const tr = cuerpo.insertRow();
    for (const valor of fila) {
      const td = tr.insertCell();
      if (valor instanceof Node) td.append(valor);
      else td.textContent = valor;
    }
  }
  caja.append(tabla);
  zona.replaceChildren(caja);
}

function descarga(d, etiqueta) {
  if (!d) return t('Sin documento');
  const enlace = nodo('a', etiqueta);
  enlace.href = '/api/mi/documentos/' + encodeURIComponent(d.id) + '/pdf';
  enlace.hreflang = 'es';
  enlace.download = d.numero + '.pdf';
  const numero = nodo('span', ' ' + d.numero);
  numero.className = 'oculto';
  enlace.append(numero);
  return enlace;
}

const estados = {
  carrito: t('En el carrito'), pendiente_pago: t('Pendiente de pago'), cancelado: t('Pedido cancelado'),
  pendiente: t('Pendiente'), confirmada: t('Aceptado'), completada: t('Completado'), rechazada: t('Rechazado')
};

function situacion(s) {
  const celda = nodo('div');
  const etiqueta = nodo('span', estados[s.pedido_estado] || estados[s.estado]);
  etiqueta.className = 'estado-area';
  celda.append(etiqueta);
  if (s.estado === 'confirmada' && s.fecha_hora_visita)
    celda.append(nodo('div', t('Cita el {fecha} a las {hora}', { fecha: fechaCorta(s.fecha_hora_visita), hora: s.fecha_hora_visita.slice(11, 16) })));
  if (s.tipo_solicitud === 'socorrismo')
    celda.append(nodo('div', t('Del {desde} al {hasta}', { desde: fechaCorta(s.fecha_inicio), hasta: fechaCorta(s.fecha_fin) })));
  if (s.estado === 'rechazada') {
    if (s.devuelta_en) celda.append(nodo('div', t('Importe devuelto el {fecha}', { fecha: fechaCorta(s.devuelta_en) })));
    else if (Number(s.cobrada)) celda.append(nodo('div', t('Cobrada. La devolución se gestiona aparte.')));
  }
  return celda;
}

function presupuestos(items, historico) {
  const zona = porId(historico ? 'resultados-historial' : 'en-curso');
  const citas = new Map(misDocumentos.filter(d => d.tipo === 'presupuesto').map(d => [d.solicitud_id, d]));
  const columnas = [t('Nº'), t('Fecha'), t('Servicio')];
  if (historico) columnas.push(t('Importe'));
  columnas.push(t('Estado'), t('Descargar PDF'));
  const filas = items.map(s => {
    const fila = [s.id, fechaCorta(s.fecha_solicitud), t(s.servicio)];
    if (historico) fila.push(formatoEuros(s.importe));
    return [...fila, situacion(s), descarga(citas.get(s.id), t('Descargar PDF'))];
  });
  tabla(zona, historico ? t('Histórico de presupuestos') : t('Presupuestos en curso'), columnas, filas,
    historico ? t('No hay presupuestos con esos datos.') : t('No tienes presupuestos en curso.'));
  const pendientes = new Set(items.filter(s => s.pedido_estado === 'pendiente_pago').map(s => s.pedido_id));
  if (pendientes.size) {
    const aviso = nodo('p', pendientes.size === 1 ? t('Tienes un pedido sin pagar.') :
      t('Tienes {n} pedidos sin pagar.', { n: pendientes.size }));
    aviso.className = 'pendiente';
    for (const id of pendientes) {
      const enlace = nodo('a', t('Pagar el pedido nº {id}', { id }));
      enlace.href = 'index.html?pagar=' + id + '#pago';
      aviso.append(nodo('br'), enlace);
    }
    zona.prepend(aviso);
  }
}

function filtrarDocumentos() {
  const lista = misDocumentos.filter(d => (!tipoDoc.value || tipoDoc.value === d.tipo) &&
    (!obraDoc.value || d.servicios.includes(obraDoc.value)));
  porId('total-documentos').textContent = lista.length === 1 ? t('1 documento') : t('{n} documentos', { n: lista.length });
  tabla(documentos, t('Histórico de documentos'), [t('Documento'), t('Tipo'), t('Obra o servicio'), t('Fecha'), t('Descargar')],
    lista.map(d => {
      const pago = d.tipo === 'factura';
      return [pago ? t('Justificante {numero}', { numero: d.numero }) : t('Confirmación {numero}', { numero: d.numero }),
        pago ? t('Justificante de pago') : t('Confirmación de cita'), d.servicios.map(s => t(s)).join(', '),
        fechaCorta(d.fecha_emision), descarga(d, t('Descargar'))];
    }), t('No hay documentos con esos datos.'));
}
for (const select of [tipoDoc, obraDoc]) select.addEventListener('change', filtrarDocumentos);

function opcionesServicio(select, servicios, usarNombre) {
  const previo = select.value;
  select.replaceChildren(select.options[0]);
  for (const s of servicios) {
    const opcion = nodo('option', t(s.nombre));
    opcion.value = usarNombre ? s.nombre : s.id;
    select.append(opcion);
  }
  select.value = previo;
  if (select.selectedIndex < 0) select.selectedIndex = 0;
}

const tamano = 10;
let pagina = 0, aplicados = '', consulta = 0;
async function historial(indice, parametros = aplicados) {
  const turno = ++consulta, actual = visita;
  const boton = document.activeElement;
  const query = new URLSearchParams(parametros);
  query.set('limite', tamano);
  query.set('offset', indice * tamano);
  anterior.disabled = siguiente.disabled = true;
  estado.textContent = '';
  try {
    const { items, total } = await api('mi/solicitudes?' + query);
    if (actual !== visita || turno !== consulta) return;
    pagina = indice;
    aplicados = parametros;
    presupuestos(items, true);
    const paginas = Math.max(1, Math.ceil(total / tamano));
    porId('pagina').textContent = t('Página {actual} de {total}', { actual: pagina + 1, total: paginas });
    anterior.disabled = pagina === 0;
    siguiente.disabled = pagina + 1 >= paginas;
    if ([anterior, siguiente].includes(boton) && document.activeElement === document.body)
      (boton.disabled ? (boton === anterior ? siguiente : anterior) : boton).focus();
  } catch (error) {
    if (actual === visita && turno === consulta) {
      porId('resultados-historial').replaceChildren();
      porId('pagina').textContent = '';
      falloArea(error, error.campos ? filtros : null);
    }
  }
}

filtros.addEventListener('submit', event => {
  event.preventDefault();
  const { desde, hasta } = filtros.elements;
  for (const campo of [desde, hasta]) errorCampo(campo, campo.validity.badInput ? t('Escribe una fecha válida en formato AAAA-MM-DD.') : '');
  if (desde.value && hasta.value && desde.value > hasta.value)
    errorCampo(hasta, t('La fecha final no puede ser anterior a la inicial.'));
  const incorrecto = filtros.querySelector('[aria-invalid=true]');
  if (incorrecto) return incorrecto.focus();
  historial(0, new URLSearchParams(new FormData(filtros)).toString());
});
porId('quitar-filtros').addEventListener('click', () => { limpiar(filtros); historial(0, ''); });
anterior.addEventListener('click', () => historial(pagina - 1));
siguiente.addEventListener('click', () => historial(pagina + 1));

const actualizarChat = porId('actualizar-chat');
const estadoChat = porId('estado-chat');
let lectura = 0, respuestas = 0;
function conversacion({ mensajes }) {
  const zona = porId('conversacion');
  respuestas = mensajes.filter(m => m.emisor === 'administrador').length;
  if (!mensajes.length) {
    zona.textContent = t('Aún no hay mensajes. Escribe el primero.');
    return;
  }
  const lista = nodo('ul');
  for (const m of mensajes) {
    const propio = m.emisor === 'visitante';
    const item = nodo('li');
    if (propio) item.className = 'propio';
    item.append(nodo('strong', propio ? t('Tú') : 'MONFERGRA'),
      nodo('small', ' · ' + fechaCorta(m.fecha) + ' ' + m.fecha.slice(11, 16)), nodo('p', m.contenido));
    lista.append(item);
  }
  zona.replaceChildren(lista);
  zona.scrollTop = zona.scrollHeight;
}

async function leerChat(anunciar = false) {
  const foco = document.activeElement;
  const previas = respuestas;
  estadoChat.textContent = '';
  const actual = visita, turno = ++lectura;
  actualizarChat.disabled = true;
  estado.textContent = '';
  try {
    const datos = await api('chat/mensajes');
    if (actual !== visita || turno !== lectura) return;
    conversacion(datos);
    if (anunciar) {
      const n = respuestas - previas;
      estadoChat.textContent = n <= 0 ? t('No hay respuestas nuevas.') :
        n === 1 ? t('1 respuesta nueva.') : t('{n} respuestas nuevas.', { n });
    }
  } catch (error) {
    if (actual === visita && turno === lectura) falloArea(error);
  } finally {
    if (turno === lectura) {
      actualizarChat.disabled = false;
      devolverFoco(foco);
    }
  }
}
actualizarChat.addEventListener('click', () => leerChat(true));

function mostrarPerfil(datos) {
  guardado = datos;
  cuenta.textContent = datos.nombre + ' · ' + t('Elige una opción');
  for (const nombre of ['nombre', 'persona_contacto', 'nif', 'telefono', 'direccion', 'correo'])
    perfil.elements[nombre].value = datos[nombre] ?? '';
}

function validarPerfil(campos) {
  const persona_contacto = campos.persona_contacto.value.trim();
  const nombre = campos.nombre.value.trim(), nif = campos.nif.value.trim();
  const direccion = campos.direccion.value.trim(), telefono = campos.telefono.value.trim();
  errorCampo(campos.nombre, !nombre ? t('Escribe tu nombre.') : nombre.length > 100 ? t('Máximo 100 caracteres.') : '');
  errorCampo(campos.persona_contacto, persona_contacto.length > 100 ? t('Máximo 100 caracteres.') : '');
  errorCampo(campos.nif, nif && !/^[A-Za-z0-9-]{8,15}$/.test(nif) ? t('Usa de 8 a 15 letras, números o guiones.') : '');
  errorCampo(campos.telefono, telefono.length > 20 ? t('Máximo 20 caracteres.') :
    telefono && !PATRON_TELEFONO.test(telefono) ? t('Escribe de 9 a 15 cifras, con espacios y un + inicial si lo necesitas.') : '');
  errorCampo(campos.direccion, direccion.length > 255 ? t('Máximo 255 caracteres.') : '');
  return { nombre, persona_contacto, nif, direccion, telefono };
}

function validarClave(campos) {
  const actual = campos.actual.value, nueva = campos.nueva.value;
  errorCampo(campos.actual, actual ? '' : t('Escribe tu contraseña actual.'));
  errorCampo(campos.nueva, errorClave(nueva) || (actual === nueva ? t('La contraseña nueva debe ser distinta de la actual.') : ''));
  errorCampo(campos.repetir, !campos.repetir.value ? t('Repite la contraseña.') :
    campos.repetir.value !== nueva ? t('Las contraseñas no coinciden.') : '');
  return { actual, nueva };
}

for (const form of [filtros, perfil, clave, chat]) {
  form.addEventListener('input', event => {
    if (event.target.name !== 'correo') errorCampo(event.target, '');
    if (event.target === clave.elements.nueva) errorCampo(clave.elements.repetir, '');
    if (event.target === filtros.elements.desde) errorCampo(filtros.elements.hasta, '');
    const aviso = form.querySelector('[role=status]');
    if (aviso) aviso.textContent = '';
  });
}

function prepararEnvio(form, ruta, validar, confirmar) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const enviar = form.querySelector('button:not([type=button])');
    if (enviar.disabled) return;
    estado.textContent = '';
    const aviso = form.querySelector('[role=status]');
    if (aviso) aviso.textContent = '';
    const datos = validar(form.elements);
    const incorrecto = form.querySelector('[aria-invalid=true]');
    if (incorrecto) return incorrecto.focus();
    const cuentaActual = sesion;
    const foco = document.activeElement;
    if (form === chat) lectura++;
    for (const boton of form.querySelectorAll('button')) boton.disabled = true;
    try {
      const resultado = await api(ruta, form === chat ? 'POST' : 'PUT', datos);
      if (sesion === cuentaActual) confirmar(resultado, datos);
    } catch (error) {
      if (sesion === cuentaActual) falloArea(error, form);
    } finally {
      for (const boton of form.querySelectorAll('button')) boton.disabled = false;
      devolverFoco(foco);
    }
  });
}

prepararEnvio(perfil, 'mi/datos', validarPerfil, datos => {
  mostrarPerfil(datos);
  porId('estado-perfil').textContent = t('Datos actualizados.');
});
porId('cancelar-perfil').addEventListener('click', () => {
  limpiar(perfil);
  mostrarPerfil(guardado);
  location.hash = 'inicio';
});
prepararEnvio(clave, 'mi/contrasena', validarClave, () => {
  limpiar(clave);
  porId('estado-clave').textContent = t('Contraseña cambiada. Las demás sesiones abiertas se han cerrado.');
});
prepararEnvio(chat, 'chat/mensajes', campos => {
  const contenido = campos.contenido.value.trim();
  errorCampo(campos.contenido, contenido ? '' : t('Escribe un mensaje.'));
  return { contenido };
}, (resultado, datos) => {
  conversacion(resultado);
  estadoChat.textContent = t('Mensaje enviado.');
  const campo = chat.elements.contenido;
  if (campo.value.trim() === datos.contenido) campo.value = '';
  campo.focus();
});

async function cargarSolicitudes() {
  const filas = [];
  let pagina = await api('mi/solicitudes');
  while (pagina.items.length) {
    filas.push(...pagina.items);
    if (filas.length >= pagina.total) break;
    pagina = await api('mi/solicitudes?offset=' + filas.length);
  }
  return filas;
}

// Una respuesta lenta no debe sustituir la sección a la que ya se ha navegado.
async function navegar() {
  if (panel.hidden) return;
  const actual = ++visita;
  const id = secciones.find(s => '#' + s.id === location.hash)?.id || 'inicio';
  if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
  for (const seccion of secciones) seccion.hidden = seccion.id !== id;
  for (const enlace of menu.querySelectorAll('a')) {
    if (enlace.hash === (id === 'historico' ? '#presupuestos' : '#' + id)) enlace.setAttribute('aria-current', 'page');
    else enlace.removeAttribute('aria-current');
  }
  const titulo = porId(id).querySelector('h1');
  document.title = (id === 'inicio' ? '' : titulo.textContent + ' · ') + t('Mi área · MONFERGRA');
  estado.textContent = '';
  reintentar.hidden = true;
  titulo.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (id === 'incidencias') return leerChat();
  if (!['presupuestos', 'historico', 'documentos'].includes(id)) return;
  const zona = id === 'presupuestos' ? porId('en-curso') : id === 'historico' ? porId('resultados-historial') : documentos;
  zona.textContent = t('Cargando…');
  if (id === 'historico') {
    limpiar(filtros);
    anterior.disabled = siguiente.disabled = true;
    porId('pagina').textContent = '';
    filtros.querySelectorAll('button').forEach(b => { b.disabled = true; });
  }
  try {
    const [docs, datos] = await Promise.all([api('mi/documentos'),
      id === 'presupuestos' ? cargarSolicitudes() : api('servicios')]);
    if (actual !== visita) return;
    misDocumentos = docs;
    if (id === 'presupuestos') {
      presupuestos(datos.filter(s => s.pedido_estado !== 'cancelado' && ['pendiente', 'confirmada'].includes(s.estado)), false);
    } else if (id === 'documentos') {
      opcionesServicio(obraDoc, datos, true);
      filtrarDocumentos();
    } else {
      opcionesServicio(filtros.elements.servicio, datos, false);
      filtros.querySelectorAll('button').forEach(b => { b.disabled = false; });
      await historial(0, '');
    }
  } catch (error) {
    if (actual === visita) {
      zona.replaceChildren();
      falloArea(error);
    }
  }
}

async function abrirPanel() {
  limpiarArea();
  const actual = sesion;
  formularios.hidden = reintentar.hidden = true;
  estado.textContent = t('Comprobando la sesión…');
  try {
    const datos = await api('mi/datos');
    if (actual !== sesion) return;
    mostrarPerfil(datos);
    for (const form of [acceso, registro]) limpiar(form);
    verSesion.hidden = true;
    cabecera(true);
    await navegar();
  } catch (error) {
    if (actual !== sesion) return;
    if (error.codigo === 401) mostrarAcceso();
    else falloArea(error);
  }
}
document.querySelector('.saltar').addEventListener('click', event => {
  event.preventDefault();
  document.querySelector('main h1:not([hidden], [hidden] *)')?.focus();
});
window.addEventListener('hashchange', navegar);

function errorClave(clave) {
  if (clave.length < 8) return t('Escribe al menos 8 caracteres.');
  if (new TextEncoder().encode(clave).length > 72) return t('Usa como máximo 72 bytes. Las tildes y otros signos pueden ocupar más de uno.');
  if (!/\p{L}/u.test(clave) || !/\d/.test(clave)) return t('La contraseña debe llevar letras y números.');
  return '';
}

function datosRegistro(campos) {
  const nombre = campos.nombre.value.trim();
  const correo = campos.correo.value.trim();
  const telefono = campos.telefono.value.trim();
  const contrasena = campos.contrasena.value;
  const privacidad = campos.privacidad.checked;
  errorCampo(campos.nombre, !nombre ? t('Escribe tu nombre.') : nombre.length > 100 ? t('Máximo 100 caracteres.') : '');
  errorCampo(campos.correo, correo.length > 150 ? t('Máximo 150 caracteres.') :
    PATRON_CORREO.test(correo) ? '' : t('Escribe un correo válido, por ejemplo nombre@dominio.es.'));
  errorCampo(campos.telefono, telefono.length > 20 ? t('Máximo 20 caracteres.') :
    telefono && !PATRON_TELEFONO.test(telefono) ? t('Escribe de 9 a 15 cifras, con espacios y un + inicial si lo necesitas.') : '');
  errorCampo(campos.contrasena, errorClave(contrasena));
  errorCampo(campos.repetir, !campos.repetir.value ? t('Repite la contraseña.') :
    campos.repetir.value !== contrasena ? t('Las contraseñas no coinciden.') : '');
  errorCampo(campos.privacidad, privacidad ? '' : t('Acepta la política de privacidad para continuar.'));
  return { nombre, correo, telefono, contrasena, privacidad };
}

function datosAcceso({ correo, contrasena }) {
  errorCampo(correo, correo.validity.valid ? '' : t('Escribe un correo electrónico válido.'));
  errorCampo(contrasena, contrasena.value ? '' : t('Escribe tu contraseña.'));
  return { correo: correo.value.trim(), contrasena: contrasena.value };
}

function prepararAcceso(form, ruta, validar, aviso) {
  form.addEventListener('input', event => {
    errorCampo(event.target, '');
    if (event.target === registro.elements.contrasena) errorCampo(registro.elements.repetir, '');
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const botones = formularios.querySelectorAll('button');
    if (form.querySelector('button').disabled) return;
    estado.textContent = avisoRegistro.textContent = '';
    verSesion.hidden = true;
    const datos = validar(form.elements);
    const incorrecto = form.querySelector('[aria-invalid=true]');
    if (incorrecto) return incorrecto.focus();
    for (const boton of botones) boton.disabled = true;
    try {
      await api(ruta, 'POST', datos);
      history.replaceState(null, '', '#inicio');
      await abrirPanel();
    } catch (error) {
      aviso.textContent = error.codigo ? error.message : t('No se pudo conectar. Comprueba la conexión e inténtalo de nuevo.');
      if (error.codigo === 409) verSesion.hidden = false;
      for (const [nombre, mensaje] of Object.entries(error.campos || {})) {
        if (form.elements[nombre]) errorCampo(form.elements[nombre], mensaje);
      }
      const campo = form.querySelector('[aria-invalid=true]');
      if (campo) campo.focus();
      else if (form === registro) aviso.focus(); // Incluye el aviso de límite de registros (429).
      else form.elements.contrasena.focus();
    } finally {
      for (const boton of botones) boton.disabled = false;
    }
  });
}

prepararAcceso(acceso, 'auth/login', datosAcceso, estado);
prepararAcceso(registro, 'auth/registro', datosRegistro, avisoRegistro);
verSesion.addEventListener('click', abrirPanel);

salir.addEventListener('click', async () => {
  salir.disabled = true;
  try {
    await api('auth/logout', 'POST');
    mostrarAcceso(t('Sesión cerrada.'));
  } catch (error) { estado.textContent = mensajeError(error); }
  finally { salir.disabled = false; }
});
reintentar.addEventListener('click', () => panel.hidden ? abrirPanel() : navegar());
// También se comprueba la sesión al volver desde la caché del navegador.
window.addEventListener('pageshow', abrirPanel);
