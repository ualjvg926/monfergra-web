const acceso = document.querySelector('#acceso-cliente');
const estado = document.querySelector('#estado-cliente');
const panel = document.querySelector('#panel-cliente');
const cuenta = document.querySelector('#cuenta-cliente');
const pedidos = document.querySelector('#pedidos-cliente');
const documentos = document.querySelector('#documentos-cliente');
const reintentar = document.querySelector('#reintentar-cliente');
const salir = document.querySelector('#salir-cliente');
const enviar = acceso.querySelector('button');

async function api(ruta, metodo = 'GET', datos) {
  const respuesta = await fetch('/api/' + ruta, {
    method: metodo,
    cache: 'no-store',
    headers: datos ? { 'Content-Type': 'application/json' } : {},
    body: datos ? JSON.stringify(datos) : undefined
  });
  const resultado = await respuesta.json();
  if (!respuesta.ok || !resultado.ok) {
    throw Object.assign(new Error(resultado.error), { codigo: respuesta.status, campos: resultado.campos });
  }
  return resultado.data;
}

function mostrarAcceso(mensaje = '') {
  panel.hidden = true;
  cuenta.textContent = '';
  pedidos.replaceChildren();
  documentos.replaceChildren();
  acceso.hidden = false;
  estado.textContent = mensaje;
  acceso.elements.correo.focus();
}

function avisar(error) {
  estado.textContent = error.codigo ? error.message : 'El área de cliente requiere conexión con el servidor de MONFERGRA.';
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
  carrito: 'En el carrito',
  pendiente_pago: 'Pendiente de pago',
  pagado: 'Pagado',
  cancelado: 'Cancelado'
};

function enlaceDocumento(documento) {
  const enlace = document.createElement('a');
  enlace.href = '/api/mi/documentos/' + encodeURIComponent(documento.id) + '/pdf';
  enlace.textContent = 'PDF ' + documento.numero;
  return enlace;
}

async function abrirPanel(moverFoco = false) {
  reintentar.hidden = true;
  panel.hidden = true;
  estado.textContent = 'Comprobando la sesión…';
  try {
    const perfil = await api('mi/datos');
    const [misPedidos, misDocumentos] = await Promise.all([api('mi/pedidos'), api('mi/documentos')]);
    cuenta.textContent = perfil.nombre + ' · ' + perfil.correo;
    mostrarLista(pedidos, misPedidos, p => {
      return texto('Pedido n.º ' + p.id + ' · ' + (estadosPedido[p.estado] || p.estado));
    }, 'Aún no tienes pedidos.');
    mostrarLista(documentos, misDocumentos, enlaceDocumento, 'Aún no tienes documentos.');
    acceso.hidden = true;
    panel.hidden = false;
    estado.textContent = '';
    if (moverFoco) document.querySelector('#titulo-cliente').focus();
  } catch (error) {
    if (error.codigo === 401) mostrarAcceso();
    else if (error.codigo === 403) mostrarAcceso('Accede con una cuenta de cliente.');
    else {
      acceso.hidden = true;
      avisar(error);
      reintentar.hidden = false;
      reintentar.focus();
    }
  }
}

acceso.addEventListener('input', event => errorCampo(event.target, ''));
acceso.addEventListener('submit', async event => {
  event.preventDefault();
  const { correo, contrasena } = acceso.elements;
  errorCampo(correo, correo.validity.valid ? '' : 'Escribe un correo electrónico válido.');
  errorCampo(contrasena, contrasena.value ? '' : 'Escribe tu contraseña.');
  const campoInvalido = acceso.querySelector('[aria-invalid=true]');
  if (campoInvalido) return campoInvalido.focus();
  enviar.disabled = true;
  estado.textContent = '';
  try {
    await api('auth/login', 'POST', { correo: correo.value.trim(), contrasena: contrasena.value });
    acceso.reset();
    await abrirPanel(true);
  } catch (error) {
    avisar(error);
    for (const [nombre, mensaje] of Object.entries(error.campos || {})) {
      if (acceso.elements[nombre]) errorCampo(acceso.elements[nombre], mensaje);
    }
    (acceso.querySelector('[aria-invalid=true]') || contrasena).focus();
  } finally { enviar.disabled = false; }
});

salir.addEventListener('click', async () => {
  salir.disabled = true;
  try {
    await api('auth/logout', 'POST');
    mostrarAcceso('Sesión cerrada.');
  } catch (error) { avisar(error); }
  finally { salir.disabled = false; }
});
reintentar.addEventListener('click', () => abrirPanel(true));
window.addEventListener('pageshow', event => { if (event.persisted) abrirPanel(); });
abrirPanel();
