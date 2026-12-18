const acceso = document.querySelector('#acceso-cliente');
const estado = document.querySelector('#estado-cliente');
const panel = document.querySelector('#panel-cliente');
const cuenta = document.querySelector('#cuenta-cliente');
const pedidos = document.querySelector('#pedidos-cliente');
const documentos = document.querySelector('#documentos-cliente');
const reintentar = document.querySelector('#reintentar-cliente');
const salir = document.querySelector('#salir-cliente');
const formularios = document.querySelector('#formularios-cliente');
const registro = document.querySelector('#registro-cliente');
const avisoRegistro = document.querySelector('#aviso-registro');
const verSesion = document.querySelector('#ver-sesion');
const solicitudes = document.querySelector('#solicitudes-cliente');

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

function mostrarAcceso(mensaje = '') {
  panel.hidden = true;
  cuenta.textContent = '';
  pedidos.replaceChildren();
  documentos.replaceChildren();
  solicitudes.replaceChildren();
  formularios.hidden = false;
  estado.textContent = mensaje;
  acceso.elements.correo.focus();
}

function avisar(error) {
  estado.textContent = error.codigo ? error.message : t('El área de cliente requiere conexión con el servidor de MONFERGRA.');
}

function errorCampo(campo, mensaje) {
  campo.setAttribute('aria-invalid', String(Boolean(mensaje)));
  document.getElementById(campo.getAttribute('aria-describedby')).textContent = mensaje;
}

function texto(contenido) {
  return document.createTextNode(contenido);
}

function mostrarLista(zona, items, itemVisible, vacio) {
  if (!items.length) {
    zona.textContent = vacio;
    return;
  }
  const lista = document.createElement('ul');
  for (const item of items) {
    const linea = document.createElement('li');
    linea.append(itemVisible(item));
    lista.append(linea);
  }
  zona.replaceChildren(lista);
}

const estadosPedido = {
  carrito: t('En el carrito'),
  pendiente_pago: t('Pendiente de pago'),
  pagado: t('Pagado'),
  cancelado: t('Cancelado')
};

function enlaceDocumento(documento) {
  const enlace = document.createElement('a');
  enlace.hreflang = 'es';
  enlace.href = '/api/mi/documentos/' + encodeURIComponent(documento.id) + '/pdf';
  enlace.textContent = 'PDF ' + documento.numero;
  return enlace;
}

const estadosSolicitud = {
  pendiente: t('Pendiente'), confirmada: t('Confirmada'), rechazada: t('Rechazada'), completada: t('Completada')
};

function describirSolicitud(s) {
  const tipo = s.tipo_solicitud === 'socorrismo' ? t('Reserva de socorrista') : t('Presupuesto');
  let situacion = estadosSolicitud[s.estado] || s.estado;
  if (s.estado === 'rechazada') {
    if (s.devuelta_en) situacion = t('Rechazada · importe devuelto el {fecha}', { fecha: fechaCorta(s.devuelta_en) });
    else if (Number(s.cobrada)) situacion = t('Rechazada · cobrada. La devolución se gestiona aparte');
  } else if (s.pedido_estado === 'cancelado') situacion = t('Pedido cancelado');
  const partes = [t('Solicitud n.º {id}', { id: s.id }), t(s.servicio), tipo, situacion];
  for (const [etiqueta, valor] of [
    [t('Solicitada el'), s.fecha_solicitud], [t('Fecha de inicio'), s.fecha_inicio], [t('Fecha de fin'), s.fecha_fin],
    [t('Confirmación'), s.fecha_confirmacion], [t('Rechazo'), s.fecha_rechazo], [t('Finalización'), s.fecha_completada]
  ]) {
    if (valor) partes.push(etiqueta + ' ' + fechaCorta(valor));
  }
  if (s.fecha_hora_visita) partes.push(t('Cita el {fecha} a las {hora}', { fecha: fechaCorta(s.fecha_hora_visita), hora: s.fecha_hora_visita.slice(11, 16) }));
  return texto(partes.join(' · '));
}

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

async function abrirPanel(moverFoco = false) {
  formularios.hidden = true;
  reintentar.hidden = true;
  panel.hidden = true;
  estado.textContent = t('Comprobando la sesión…');
  try {
    const perfil = await api('mi/datos');
    const [misPedidos, misDocumentos, misSolicitudes] = await Promise.all([
      api('mi/pedidos'), api('mi/documentos'), cargarSolicitudes()
    ]);
    cuenta.textContent = perfil.nombre + ' · ' + perfil.correo;
    mostrarLista(pedidos, misPedidos, p => {
      const total = p.total == null ? '' : ' · ' + t('Total {importe}', { importe: formatoEuros(p.total) });
      return texto(t('Pedido n.º {id} · {estado}{total}', { id: p.id, estado: estadosPedido[p.estado] || p.estado, total }));
    }, t('Aún no tienes pedidos.'));
    mostrarLista(solicitudes, misSolicitudes, describirSolicitud, t('Aún no tienes solicitudes.'));
    mostrarLista(documentos, misDocumentos, enlaceDocumento, t('Aún no tienes documentos.'));
    for (const form of [acceso, registro]) {
      form.reset();
      for (const campo of form.querySelectorAll('[aria-describedby]')) errorCampo(campo, '');
    }
    avisoRegistro.textContent = '';
    verSesion.hidden = true;
    panel.hidden = false;
    estado.textContent = '';
    if (moverFoco) document.querySelector('#titulo-cliente').focus();
  } catch (error) {
    if (error.codigo === 401) mostrarAcceso();
    else if (error.codigo === 403) mostrarAcceso(t('Para crear una cuenta, cierra primero la sesión del panel de administración.'));
    else {
      avisar(error);
      reintentar.hidden = false;
      reintentar.focus();
    }
  }
}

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
      await abrirPanel(true);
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
verSesion.addEventListener('click', () => abrirPanel(true));

salir.addEventListener('click', async () => {
  salir.disabled = true;
  try {
    await api('auth/logout', 'POST');
    mostrarAcceso(t('Sesión cerrada.'));
  } catch (error) { avisar(error); }
  finally { salir.disabled = false; }
});
reintentar.addEventListener('click', () => abrirPanel(true));
window.addEventListener('pageshow', event => { if (event.persisted) abrirPanel(); });
abrirPanel();
