// Secciones del panel. Cada vista devuelve los nodos que se muestran en la zona de trabajo.

/* ---------- Piezas comunes ---------- */

const titulo = texto => nuevo('h2', texto);

// etiqueta: nombre accesible más concreto (empieza por el texto visible), p. ej. «Borrar la oferta X»
function boton(texto, accion, etiqueta) {
  const elemento = nuevo('button', texto, { type: 'button' });
  if (etiqueta) elemento.setAttribute('aria-label', etiqueta);
  elemento.onclick = async () => {
    const conFoco = document.activeElement === elemento;
    elemento.disabled = true; // desactivarlo le quita el foco: se le devuelve si sigue en pantalla
    estado.textContent = '';
    try { await accion(); } catch (error) { fallo(error); }
    finally {
      elemento.disabled = false;
      if (conFoco && elemento.isConnected && document.activeElement === document.body) elemento.focus();
    }
  };
  return elemento;
}

function tabla(cabeceras, filas, vacio = 'No hay datos que mostrar.') {
  if (!filas.length) return nuevo('p', vacio);
  const t = nuevo('table');
  const cabecera = t.createTHead().insertRow();
  cabecera.append(...cabeceras.map(texto => nuevo('th', texto, { scope: 'col' })));
  const cuerpo = t.createTBody();
  for (const fila of filas) {
    const tr = cuerpo.insertRow();
    for (const valor of fila) tr.insertCell().append(...[valor].flat().filter(v => v !== null && v !== undefined));
  }
  const envoltura = nuevo('div', null, { className: 'tabla' });
  envoltura.append(t);
  // En móvil la tabla se desplaza dentro de su caja: sin botones dentro, la caja recibe el foco para moverla con las flechas
  if (!t.querySelector('button, a, input')) {
    Object.assign(envoltura, { tabIndex: 0 });
    envoltura.setAttribute('role', 'region');
    envoltura.setAttribute('aria-label', 'Tabla de resultados');
  }
  return envoltura;
}

let contador = 0;
// campos: { name, label, type, options:[[valor, texto]], value, checked, required, ... }
function formulario(campos, textoBoton, enviar) {
  const form = nuevo('form', null, { noValidate: true });
  for (const { label, options, value, checked, ...propiedades } of campos) {
    const id = 'campo-' + ++contador;
    const etiqueta = nuevo('label', label, { htmlFor: id });
    const campo = nuevo(options ? 'select' : propiedades.type === 'textarea' ? 'textarea' : 'input');
    if (propiedades.type === 'textarea') delete propiedades.type;
    for (const [valor, texto] of options || []) campo.append(nuevo('option', texto, { value: valor }));
    Object.assign(campo, propiedades, { id });
    if (value !== undefined && value !== null) campo.value = value;
    if (checked) campo.checked = true;
    const aviso = nuevo('small', null, { className: 'error', id: 'error-' + id });
    aviso.setAttribute('aria-live', 'polite');
    campo.setAttribute('aria-describedby', aviso.id);
    campo.oninput = () => errorCampo(campo, '');
    form.append(etiqueta, campo, aviso);
  }
  const enviarBoton = nuevo('button', textoBoton);
  form.append(enviarBoton);
  form.onsubmit = async event => {
    event.preventDefault();
    const incorrectos = [...form.querySelectorAll('input, select, textarea')].filter(campo => {
      const vacio = campo.required && !['checkbox', 'file'].includes(campo.type) && !campo.value.trim();
      const mensaje = vacio ? 'Completa este campo.' : campo.checkValidity() ? '' : campo.validationMessage;
      errorCampo(campo, mensaje);
      return mensaje;
    });
    if (incorrectos.length) return incorrectos[0].focus();
    const conFoco = document.activeElement === enviarBoton;
    enviarBoton.disabled = true; // como en boton(): desactivarlo le quita el foco
    estado.textContent = '';
    try { await enviar(form); }
    catch (error) {
      for (const [nombre, mensaje] of Object.entries(error.campos || {})) {
        if (form.elements[nombre]) errorCampo(form.elements[nombre], mensaje);
      }
      form.querySelector('[aria-invalid=true]')?.focus();
      fallo(error);
    } finally {
      enviarBoton.disabled = false;
      if (conFoco && enviarBoton.isConnected && document.activeElement === document.body) enviarBoton.focus();
    }
  };
  return form;
}

const opciones = servicios => servicios.map(s => [s.id, s.nombre]);
const recientes = lista => lista.sort((a, b) => String(b.fecha_solicitud || '').localeCompare(String(a.fecha_solicitud || '')) || b.id - a.id);
const tipo = s => s.tipo_solicitud === 'presupuesto' ? 'Visita' : 'Reserva';
// El servidor solo confirma solicitudes de pedidos pagados (adminSolicitudControlador.js, 409 si no). Las de pedidos
// sin pagar se listan marcadas y se pueden rechazar; las de pedidos cancelados (7 días sin pagar) ya no se listan.
const sinPagar = s => s.estado === 'pendiente' && s.pedido_estado !== 'pagado';
const porDevolver = s => s.estado === 'rechazada' && Boolean(s.cobrada) && !s.devuelta_en;
const estadoSolicitud = s => s.estado + (sinPagar(s) ? (s.pedido_estado === 'cancelado' ? ' · pedido cancelado' : ' · sin pagar')
  : porDevolver(s) ? ' · por devolver' : s.devuelta_en ? ' · devuelta' : '');
async function volverA(clave, mensaje) {
  await abrir(clave);
  estado.textContent = mensaje;
  zona.focus();
}

/* ---------- Solicitudes ---------- */

// Las URL y el orden de las fotos vienen tal cual del servidor (s.fotos = [{ orden, url }]); la imagen
// se pide con la cookie de sesión del administrador.
function fotosSolicitud(s) {
  const lista = s.fotos || [];
  if (!lista.length) return [nuevo('p', 'El cliente no adjuntó fotos.')];
  const galeria = nuevo('div', null, { className: 'galeria' });
  for (const { orden, url } of lista) {
    const figura = nuevo('figure');
    galeria.append(figura);
    // Solo se usa si es la ruta propia de la API (nada de «javascript:» ni direcciones externas)
    if (!/^\/api\/admin\/solicitudes\/\d+\/fotos\/\d+$/.test(url)) { figura.append(nuevo('p', 'No se pudo cargar la foto ' + orden + '.')); continue; }
    const imagen = nuevo('img', null, { src: url, alt: 'Foto ' + orden + ' de ' + lista.length + ' adjuntada por el cliente a la solicitud nº ' + s.id, loading: 'lazy' });
    imagen.onerror = () => figura.replaceChildren(nuevo('p', 'No se pudo cargar la foto ' + orden + '.'));
    const enlace = nuevo('a', 'Ver la foto ' + orden + ' a tamaño completo', { href: url, target: '_blank', rel: 'noopener' });
    const pie = nuevo('figcaption');
    pie.append(enlace);
    figura.append(imagen, pie);
  }
  return [galeria];
}

// Solo hay un PDF preparado a la vez: su URL blob vive mientras sus enlaces estén en pantalla. Al preparar otro,
// abrir otra solicitud, cambiar de sección o salir, se quita de la lista y se libera un minuto después (margen
// para la pestaña que lo esté cargando).
let pdfPreparado = null, pedidosPdf = 0;
function liberarPdf() {
  const direccion = pdfPreparado;
  pdfPreparado = null;
  if (direccion) setTimeout(() => URL.revokeObjectURL(direccion), 60000);
}

// Pide el PDF con la sesión y deja en `acceso` dos enlaces explícitos para abrirlo o descargarlo. Además lo abre en
// otra pestaña si el navegador aún conserva la pulsación: con una respuesta lenta la pierde y bloquearía la ventana.
// Los errores del servidor (409 «todavía no…», 404) se muestran en el panel, no como JSON suelto.
async function abrirPdf(url, nombre, descripcion, acceso) {
  const vez = ++pedidosPdf;
  const vigente = () => vez === pedidosPdf && acceso.isConnected;
  let pdf;
  try {
    const respuesta = await fetch(url, { cache: 'no-store' });
    if (!respuesta.ok) {
      const json = await respuesta.json().catch(() => null);
      throw Object.assign(new Error(json?.error || 'No se pudo obtener el documento (error ' + respuesta.status + ').'), { codigo: respuesta.status });
    }
    pdf = await respuesta.blob();
    if (pdf.type !== 'application/pdf') throw Object.assign(new Error('El servidor no ha devuelto un PDF.'), { codigo: respuesta.status });
  } catch (error) {
    if (!vigente()) return;
    throw error.codigo ? error : new Error();
  }
  if (!vigente()) return;
  liberarPdf();
  const direccion = pdfPreparado = URL.createObjectURL(pdf);
  const abrirEnlace = nuevo('a', 'Abrir ' + descripcion, { href: direccion, target: '_blank', rel: 'noopener' });
  const descargar = nuevo('a', 'Descargar ' + descripcion, { href: direccion, download: nombre });
  abrirEnlace.onclick = () => { estado.textContent = 'Documento abierto en otra pestaña: ' + nombre + '.'; };
  // El navegador no avisa de cuándo termina la descarga: solo se puede decir que ha empezado
  descargar.onclick = () => { estado.textContent = 'Descarga iniciada: ' + nombre + '. Consulta las descargas del navegador.'; };
  acceso.replaceChildren('Documento preparado: ', abrirEnlace, ' ', descargar);
  const ventana = navigator.userActivation?.isActive === false ? null : window.open(direccion, '_blank');
  if (ventana && !ventana.closed) {
    ventana.opener = null;
    estado.textContent = 'Documento abierto en otra pestaña: ' + nombre + '. También puedes abrirlo o descargarlo desde los enlaces.';
  } else {
    estado.textContent = 'Documento preparado: ' + nombre + '. Usa «Abrir» o «Descargar» para verlo.';
    abrirEnlace.focus();
  }
}

function detalle(s, regreso) {
  liberarPdf();
  const lista = nuevo('dl');
  for (const [nombre, valor] of [
    ['Cliente', s.visitante_nombre], ['Correo', s.visitante_correo], ['Teléfono', s.visitante_telefono],
    ['Servicio', s.servicio], ['Estado', estadoSolicitud(s)], ['Solicitada', fecha(s.fecha_solicitud)],
    [s.pedido_estado === 'pagado' ? 'Importe pagado' : 'Importe (sin pagar)', s.importe && euros(s.importe)], ['Localidad', s.localidad], ['Descripción', s.descripcion],
    ['Piscina', s.direccion_piscina], ['Inicio', fecha(s.fecha_inicio)], ['Fin', fecha(s.fecha_fin)],
    ['Horario', s.horario], ['Observaciones', s.observaciones], ['Visita', fecha(s.fecha_hora_visita)]
  ]) if (valor) lista.append(nuevo('dt', nombre), nuevo('dd', valor));
  const presupuesto = s.tipo_solicitud === 'presupuesto';
  const nodos = [titulo('Solicitud nº ' + s.id), lista];
  if (presupuesto) nodos.push(nuevo('h3', 'Fotos adjuntas'), ...fotosSolicitud(s));

  // Solo una operación a la vez; el servidor vuelve a comprobar el estado (409 si ya cambió).
  let ocupado = false;
  async function transicion(accion, datos, hecho) {
    if (ocupado) return;
    ocupado = true;
    try {
      await api('admin/solicitudes/' + s.id + '/' + accion, 'PATCH', datos);
      await volverA(regreso, hecho);
    } catch (error) {
      if ([404, 409].includes(error.codigo)) { // el listado muestra el estado real
        await abrir(regreso);
        zona.focus(); // el botón pulsado ya no existe: sin esto el foco se perdería
      }
      throw error;
    } finally { ocupado = false; }
  }

  nodos.push(nuevo('h3', 'Acciones'));
  if (s.estado === 'pendiente' && s.pedido_estado === 'cancelado') {
    nodos.push(nuevo('p', 'El pedido nº ' + s.pedido_id + ' está cancelado porque no se pagó a tiempo: sus solicitudes ya no se gestionan.'));
  } else if (sinPagar(s)) {
    nodos.push(nuevo('p', 'El pedido nº ' + s.pedido_id + ' aún no está pagado: la solicitud se podrá confirmar cuando se pague. ' +
      'Si no se paga en 7 días, el pedido se cancela.'), boton('Rechazar solicitud', async () => {
      if (!confirm('¿Rechazar la solicitud nº ' + s.id + '? Se avisará al cliente por correo y no se puede deshacer. El pedido no está pagado.')) return;
      await transicion('rechazar', undefined, 'Solicitud nº ' + s.id + ' rechazada.');
    }));
  } else if (s.estado === 'pendiente') {
    // Como confirmarCita.js: ni una hora ya pasada ni más de un año vista
    const campos = presupuesto ? [{ name: 'fecha_hora', label: 'Fecha y hora de la visita', type: 'datetime-local', required: true,
      min: ahora().slice(0, 16).replace(' ', 'T'), max: unAnioISO() + 'T23:59' }] : [];
    nodos.push(formulario(campos, presupuesto ? 'Confirmar cita' : 'Confirmar socorrismo', async form => {
      const cita = presupuesto ? form.elements.fecha_hora.value : '';
      if (!confirm('¿Confirmar la solicitud nº ' + s.id + (cita ? ' con visita el ' + fecha(cita.replace('T', ' ')) : '') +
        '? Se enviará al cliente el documento de confirmación.')) return;
      await transicion('confirmar', presupuesto ? { fecha_hora: cita } : {}, 'Solicitud nº ' + s.id + ' confirmada.');
    }), boton('Rechazar solicitud', async () => {
      if (!confirm('¿Rechazar la solicitud nº ' + s.id + '? Se avisará al cliente por correo y no se puede deshacer. ' +
        'El importe pagado no se devuelve automáticamente: la devolución se gestiona aparte.')) return;
      await transicion('rechazar', undefined, 'Solicitud nº ' + s.id + ' rechazada.');
    }));
  } else if (s.estado === 'confirmada') {
    nodos.push(boton('Marcar como completada', async () => {
      if (!confirm('¿Marcar la solicitud nº ' + s.id + ' como completada? Indica que el servicio ya se ha prestado y no se puede deshacer.')) return;
      await transicion('completar', undefined, 'Solicitud nº ' + s.id + ' completada.');
    }));
  } else if (porDevolver(s)) {
    nodos.push(nuevo('p', 'Solicitud rechazada y cobrada. Haz la devolución fuera de la web y anótala aquí después.'),
      boton('Marcar como devuelta', async () => {
        if (!confirm('¿Ya has devuelto ' + euros(s.importe) + ' de la solicitud nº ' + s.id + '? ' +
          'Esto solo lo anota: no mueve dinero, no avisa al cliente y no se puede deshacer.')) return;
        await transicion('devolver', undefined, 'Devolución de la solicitud nº ' + s.id + ' anotada.');
      }));
  } else {
    nodos.push(nuevo('p', s.devuelta_en ? 'Solicitud rechazada. Devolución anotada el ' + fecha(s.devuelta_en) + '.'
      : s.estado === 'rechazada' ? 'Solicitud rechazada: no admite más cambios.' : 'Solicitud completada: no admite más cambios.'));
  }

  nodos.push(nuevo('h3', 'Documentos'));
  if (demo) nodos.push(nuevo('p', 'En la demostración no hay documentos PDF: abre el panel desde el servidor.'));
  else {
    const acceso = nuevo('div'); // enlaces del PDF preparado
    if (['confirmada', 'completada'].includes(s.estado)) {
      nodos.push(boton('Ver documento de confirmación (PDF)', () => abrirPdf('/api/admin/solicitudes/' + s.id + '/documento',
        'confirmacion-solicitud-' + s.id + '.pdf', 'el documento de confirmación de la solicitud nº ' + s.id + ' (PDF)', acceso)));
    } else nodos.push(nuevo('p', s.estado === 'pendiente' ? 'El documento de confirmación se genera al confirmar la solicitud.' : 'Una solicitud rechazada no tiene documento de confirmación.'));
    if (s.pedido_id) {
      nodos.push(' ', s.pedido_estado === 'pagado'
        ? boton('Ver factura del pedido nº ' + s.pedido_id + ' (PDF)', () => abrirPdf('/api/admin/pedidos/' + s.pedido_id + '/factura',
          'factura-pedido-' + s.pedido_id + '.pdf', 'la factura del pedido nº ' + s.pedido_id + ' (PDF)', acceso))
        : nuevo('p', 'El pedido nº ' + s.pedido_id + ' no está pagado: todavía no tiene factura.'));
    }
    nodos.push(acceso);
  }
  nodos.push(nuevo('br'), boton('Volver al listado', () => abrir(regreso)));
  zona.replaceChildren(...nodos);
  zona.focus();
}

const pendientesTabla = (lista, regreso, vacio = 'No hay solicitudes pendientes.') => tabla(['Fecha', 'Nombre', 'Servicio', 'Localidad', 'Tipo', 'Estado', 'Acción'],
  lista.map(s => [fecha(s.fecha_solicitud), s.visitante_nombre, s.servicio, s.localidad || s.direccion_piscina, tipo(s), estadoSolicitud(s),
    s.estado === 'pendiente' && !sinPagar(s)
      ? boton('Confirmar', () => detalle(s, regreso), 'Confirmar o rechazar la solicitud nº ' + s.id)
      : boton('Ver', () => detalle(s, regreso), 'Ver la solicitud nº ' + s.id)]),
  vacio);

const vistas = {
  async inicio() {
    const mes = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' }).slice(0, 7);
    const [anio, numero] = mes.split('-').map(Number);
    const ultimo = new Date(Date.UTC(anio, numero, 0)).getUTCDate();
    const [pendientes, chats, contactos, pagos] = await Promise.all([
      api('admin/solicitudes?estado=pendiente'), api('admin/chats'), api('admin/contactos?estado=pendiente'),
      // `suma` la calcula el servidor con todos los pagos aceptados del filtro, no solo con las filas devueltas
      api('admin/historicos/pagos?estado=aceptado&limite=1&desde=' + mes + '-01&hasta=' + mes + '-' + ultimo)
    ]);
    const tarjetas = nuevo('div', null, { className: 'servicios' });
    for (const [nombre, valor] of [
      ['Presupuestos pendientes', pendientes.length],
      ['Mensajes sin atender', chats.sin_leer + contactos.length],
      ['Ventas del mes', pagos.suma === undefined ? 'No disponible' : euros(pagos.suma)]
    ]) {
      const tarjeta = nuevo('article', nombre);
      tarjeta.append(nuevo('p', valor, { className: 'total' }));
      tarjetas.append(tarjeta);
    }
    return [titulo('Resumen'), tarjetas, nuevo('h3', 'Pendiente hoy'), pendientesTabla(recientes(pendientes).slice(0, 5), 'inicio'),
      nuevo('h3', 'Accesos rápidos'), boton('Buscar presupuesto', () => abrir('buscador')), ' ',
      boton('Dar de alta una obra', () => abrir('alta')), ' ', boton('Ver encuestas', () => abrir('encuestas')), ' ',
      boton('Ver históricos', () => abrir('historicoPresupuestos'))];
  },

  async pendientes() {
    const [lista, citas] = await Promise.all([api('admin/solicitudes?estado=pendiente'), api('admin/solicitudes?estado=confirmada')]);
    return [titulo('Presupuestos pendientes'), boton('Actualizar', () => abrir('pendientes')), pendientesTabla(recientes(lista), 'pendientes'),
      nuevo('h3', 'Citas y reservas confirmadas'), pendientesTabla(recientes(citas), 'pendientes', 'No hay solicitudes confirmadas por completar.')];
  },

  async buscador() {
    const grupos = await Promise.all(['pendiente', 'confirmada', 'completada', 'rechazada'].map(e => api('admin/solicitudes?estado=' + e)));
    const todas = recientes(grupos.flat());
    const salida = nuevo('div');
    const form = formulario([
      { name: 'nombre', label: 'Nombre' },
      { name: 'servicio', label: 'Servicio', options: [['', 'Todos'], ...SERVICIOS.map(s => [s, s])] },
      { name: 'dia', label: 'Fecha de solicitud', type: 'date' },
      { name: 'localidad', label: 'Localidad' }
    ], 'Buscar', async () => filtrar());
    function filtrar() {
      const { nombre, servicio, dia, localidad } = Object.fromEntries(new FormData(form));
      const contiene = (texto, busca) => String(texto || '').toLocaleLowerCase().includes(busca.trim().toLocaleLowerCase());
      const filas = todas.filter(s => contiene(s.visitante_nombre, nombre) && (!servicio || s.servicio === servicio) &&
        (!dia || String(s.fecha_solicitud).startsWith(dia)) && contiene(s.localidad || s.direccion_piscina, localidad));
      salida.replaceChildren(filas.length ? pendientesTabla(filas, 'buscador') : nuevo('p', 'Sin resultados.'));
    }
    filtrar();
    return [titulo('Buscador de presupuestos'), form, salida];
  },

  /* ---------- Mensajes ---------- */

  async chat() {
    const { chats } = await api('admin/chats');
    const conversacion = nuevo('div');
    async function mostrar(chat, mensajes) {
      mensajes ||= (await api('admin/chats/' + chat.id + '/mensajes')).mensajes;
      conversacion.replaceChildren(nuevo('h3', 'Conversación con ' + chat.nombre),
        ...mensajes.map(m => nuevo('p', (m.emisor === 'administrador' ? 'MONFERGRA' : chat.nombre) + ' · ' + fecha(m.fecha) + ': ' + m.contenido)),
        formulario([{ name: 'contenido', label: 'Respuesta', type: 'textarea', maxLength: 1000, required: true }], 'Enviar respuesta', async form => {
          const respuesta = await api('admin/chats/' + chat.id + '/mensajes', 'POST', { contenido: form.elements.contenido.value });
          await mostrar(chat, respuesta.mensajes);
        }));
    }
    return [titulo('Conversaciones'), tabla(['Nombre', 'Último mensaje', 'Fecha', 'Sin leer', 'Acción'],
      chats.map(c => {
        const nombre = nuevo(c.sin_leer ? 'strong' : 'span', c.nombre);
        const sinLeer = nuevo('span', c.sin_leer);
        return [nombre, c.ultimo_mensaje, fecha(c.ultima_fecha), sinLeer, boton('Abrir', async () => {
          await mostrar(c);
          sinLeer.textContent = 0; // abrir la conversación la marca como leída
          nombre.style.fontWeight = 'normal';
        })];
      }), 'No hay conversaciones.'), conversacion];
  },

  async contactos() {
    const [pendientes, respondidos] = await Promise.all([api('admin/contactos?estado=pendiente'), api('admin/contactos?estado=respondido')]);
    return [titulo('Mensajes del formulario de contacto'),
      tabla(['Fecha', 'Nombre', 'Contacto', 'Mensaje', 'Estado'], [...pendientes, ...respondidos].map(c => [
        fecha(c.fecha), c.nombre, c.contacto, c.mensaje,
        c.estado !== 'pendiente' ? 'Respondido' : boton('Marcar respondido', async () => {
          await api('admin/contactos/' + c.id + '/respondido', 'PATCH');
          await volverA('contactos', 'Mensaje marcado como respondido.');
        })
      ]), 'No hay mensajes.')];
  },

  /* ---------- Contenidos ---------- */

  async obras() {
    const [obras, servicios] = await Promise.all([api('admin/obras'), api('servicios')]);
    const editor = nuevo('div');
    const datos = (o, cambios) => ({ servicio_id: o.servicio_id, titulo: o.titulo, anio: o.anio ?? '', destacada: o.destacada, ...cambios });
    const editar = o => editor.replaceChildren(nuevo('h3', 'Editar obra'), formulario([
      { name: 'servicio_id', label: 'Servicio', options: opciones(servicios), value: o.servicio_id },
      { name: 'titulo', label: 'Título', value: o.titulo, maxLength: 150, required: true },
      { name: 'anio', label: 'Año', type: 'number', value: o.anio, min: 1950 }
    ], 'Guardar cambios', async form => {
      await api('admin/obras/' + o.id, 'PUT', datos(o, Object.fromEntries(new FormData(form))));
      await volverA('obras', 'Obra actualizada.');
    }));
    return [titulo('Obras publicadas'), boton('Dar de alta una obra', () => abrir('alta')),
      tabla(['Título', 'Servicio', 'Año', 'En inicio', 'Acciones'], obras.map(o => [
        o.titulo, o.servicio, String(o.anio ?? ''), o.destacada ? 'Destacada' : 'No',
        [boton('Editar', () => editar(o)), ' ',
          boton(o.destacada ? 'Quitar destacado' : 'Destacar', async () => {
            await api('admin/obras/' + o.id, 'PUT', datos(o, { destacada: !o.destacada }));
            await volverA('obras', 'Destacados actualizados.');
          }), ' ',
          boton('Borrar', async () => {
            if (!confirm('¿Borrar «' + o.titulo + '» y sus fotos? No se puede deshacer.')) return;
            await api('admin/obras/' + o.id, 'DELETE');
            await volverA('obras', 'Obra borrada.');
          })]
      ]), 'Aún no hay obras publicadas.'), editor];
  },

  async alta() {
    const servicios = (await api('servicios')).filter(s => s.tipo_solicitud === 'presupuesto');
    return [titulo('Dar de alta una obra'), formulario([
      { name: 'servicio_id', label: 'Servicio', options: opciones(servicios) },
      { name: 'titulo', label: 'Título', maxLength: 150, required: true },
      { name: 'anio', label: 'Año', type: 'number', min: 1950, max: new Date().getFullYear() + 1, required: true },
      { name: 'fotos', label: 'Fotos (hasta 10 JPG, PNG o WebP de 5 MB)', type: 'file', multiple: true, required: true, accept: 'image/jpeg,image/png,image/webp' },
      { name: 'destacada', label: 'Destacar en la portada', type: 'checkbox', value: 'true' }
    ], 'Publicar', async form => {
      const envio = new FormData(form);
      envio.set('destacada', form.elements.destacada.checked);
      await api('admin/obras', 'POST', envio);
      await volverA('obras', 'Obra publicada.');
    }), boton('Cancelar', () => abrir('obras'))];
  },

  async servicios() {
    const lista = await api('admin/servicios');
    const editor = nuevo('div');
    const filas = lista.map(s => {
      const importe = nuevo('span', euros(s.importe_fijo));
      const cantidad = nuevo('span', String(s.ofertas_activas));
      const cerrar = () => {
        editor.replaceChildren();
        cambiar.focus();
      };
      const cambiar = boton('Cambiar importe', () => {
        const form = formulario([
          { name: 'importe_fijo', label: 'Importe de reserva en euros', inputMode: 'decimal', required: true,
            value: Number(s.importe_fijo).toFixed(2).replace('.', ',') }
        ], 'Guardar', async form => {
          const campo = form.elements.importe_fijo;
          const valor = campo.value.trim().replace(',', '.');
          if (!/^\d{1,6}(\.\d{1,2})?$/.test(valor) || Number(valor) <= 0) {
            errorCampo(campo, 'Escribe un importe entre 0,01 y 999999,99 € con dos decimales como máximo.');
            return campo.focus();
          }
          const actualizado = await api('admin/servicios/' + s.id, 'PATCH', { importe_fijo: valor });
          Object.assign(s, actualizado);
          importe.textContent = euros(s.importe_fijo);
          cantidad.textContent = String(s.ofertas_activas);
          if (!form.isConnected) return;
          cerrar();
          estado.textContent = 'Importe de «' + s.nombre + '» actualizado: ' + importe.textContent + '.';
        });
        form.append(boton('Cancelar', cerrar));
        editor.replaceChildren(nuevo('h3', 'Cambiar importe de «' + s.nombre + '»'), form);
        form.elements.importe_fijo.select();
        form.elements.importe_fijo.focus();
      }, 'Cambiar importe de ' + s.nombre);
      return [s.nombre, s.tipo_solicitud === 'presupuesto' ? 'Presupuesto' : 'Socorrismo', importe, cantidad, cambiar];
    });
    return [titulo('Servicios'),
      nuevo('p', 'El importe nuevo se aplica a los pedidos nuevos. Lo ya pedido o pagado no cambia. El recuento incluye las ofertas programadas.'),
      tabla(['Servicio', 'Tipo', 'Importe de reserva', 'Ofertas activas', 'Acción'], filas), editor];
  },

  async ofertas() {
    const [ofertas, servicios] = await Promise.all([api('admin/ofertas'), api('servicios')]);
    const editor = nuevo('div');
    // Como ofertaControlador.js: la reserva no puede salir gratis (porcentaje < 100 e importe final de al menos 0,01 €,
    // contando el redondeo al céntimo de logica/importes.js). Las ofertas de antes que la dejan en 0,00 € se señalan.
    const errorValor = ({ servicio_id, tipo_descuento, valor }) => {
      const base = Math.round(Number(servicios.find(s => String(s.id) === String(servicio_id))?.importe_fijo) * 100);
      const v = Math.round(Number(String(valor).replace(',', '.')) * 100);
      if (tipo_descuento === 'porcentaje' && v >= 10000) return 'El porcentaje tiene que ser menor que 100: la reserva no puede salir gratis.';
      const queda = tipo_descuento === 'porcentaje' ? Math.round(base * (10000 - v) / 10000) : base - v;
      return base > 0 && queda < 1 ? 'Con este descuento la reserva de ' + euros(base / 100) + ' quedaría en 0,00 €. Usa un descuento menor: la reserva no puede salir gratis.' : '';
    };
    const situacion = o => (!o.activa ? 'Quitada' : o.fecha_fin < hoyISO() ? 'Caducada' : o.fecha_inicio > hoyISO() ? 'Programada' : 'Activa') +
      (o.activa && errorValor(o) ? ' · deja la reserva en 0,00 €: edítala o quítala' : '');
    const editar = o => editor.replaceChildren(nuevo('h3', o.id ? 'Editar oferta' : 'Nueva oferta'), formulario([
      { name: 'servicio_id', label: 'Servicio', options: opciones(servicios), value: o.servicio_id },
      { name: 'titulo', label: 'Título', value: o.titulo, maxLength: 150, required: true },
      { name: 'descripcion', label: 'Condiciones (opcional)', value: o.descripcion, maxLength: 255 },
      { name: 'tipo_descuento', label: 'Tipo de descuento', options: [['porcentaje', 'Porcentaje'], ['importe', 'Importe en euros']], value: o.tipo_descuento },
      { name: 'valor', label: 'Descuento', type: 'number', min: 0.01, step: 0.01, value: o.valor, required: true },
      { name: 'fecha_inicio', label: 'Fecha de inicio', type: 'date', value: o.fecha_inicio?.slice(0, 10), required: true },
      { name: 'fecha_fin', label: 'Fecha de fin', type: 'date', value: o.fecha_fin?.slice(0, 10), required: true },
      { name: 'orden', label: 'Posición en el inicio', type: 'number', min: 1, max: 99, value: o.orden ?? 1 }
    ], o.id ? 'Guardar cambios' : 'Crear oferta', async form => {
      const datos = { ...Object.fromEntries(new FormData(form)), activa: o.id ? Boolean(o.activa) : true };
      const error = errorValor(datos);
      if (error) { errorCampo(form.elements.valor, error); return form.elements.valor.focus(); }
      await api('admin/ofertas' + (o.id ? '/' + o.id : ''), o.id ? 'PUT' : 'POST', datos);
      await volverA('ofertas', 'Oferta guardada.');
    }));
    return [titulo('Ofertas del inicio'), boton('+ Nueva oferta', () => editar({})),
      tabla(['Oferta', 'Servicio', 'Vigencia', 'Estado', 'Acciones'], ofertas.map(o => [
        o.titulo, o.servicio, fecha(o.fecha_inicio?.slice(0, 10)) + ' – ' + fecha(o.fecha_fin?.slice(0, 10)), situacion(o),
        [boton('Editar', () => editar(o), 'Editar la oferta ' + o.titulo), ' ',
          boton(o.activa ? 'Quitar' : 'Reactivar', async () => {
            await api('admin/ofertas/' + o.id + '/activa', 'PATCH', { activa: !o.activa });
            await volverA('ofertas', 'Oferta actualizada.');
          }, (o.activa ? 'Quitar la oferta ' : 'Reactivar la oferta ') + o.titulo), ' ',
          boton('Borrar', async () => {
            if (!confirm('¿Borrar la oferta «' + o.titulo + '»? No se puede deshacer. Si ya se ha usado en alguna solicitud no se podrá borrar: quítala en su lugar.')) return;
            try { await api('admin/ofertas/' + o.id, 'DELETE'); }
            catch (error) {
              if (error.codigo === 404) await abrir('ofertas'); // ya no existe: se recarga el listado
              throw error;
            }
            await volverA('ofertas', 'Oferta borrada.');
          }, 'Borrar la oferta ' + o.titulo)]
      ]), 'Aún no hay ofertas.'), editor];
  },

  /* ---------- Encuestas ---------- */

  async encuestas() {
    const todas = await api('admin/encuestas');
    const salida = nuevo('div');
    const form = formulario([
      { name: 'servicio', label: 'Servicio', options: [['', 'Todos'], ...SERVICIOS.map(s => [s, s])] },
      { name: 'desde', label: 'Desde', type: 'date' }
    ], 'Filtrar', async () => filtrar());
    function enInicio(e) {
      const casilla = nuevo('input', null, { type: 'checkbox', checked: Boolean(e.publicada) });
      casilla.setAttribute('aria-label', 'Mostrar en inicio la opinión ' + e.id);
      casilla.onchange = async () => {
        try {
          await api('admin/encuestas/' + e.id, 'PATCH', { publicada: casilla.checked });
          e.publicada = casilla.checked;
          estado.textContent = casilla.checked ? 'Opinión publicada.' : 'Opinión retirada del inicio.';
        } catch (error) { casilla.checked = !casilla.checked; fallo(error); }
      };
      return casilla;
    }
    function filtrar() {
      const { servicio, desde } = Object.fromEntries(new FormData(form));
      const filas = todas.filter(e => (!servicio || e.servicio === servicio) && (!desde || String(e.fecha).slice(0, 10) >= desde));
      const media = filas.length ? (filas.reduce((s, e) => s + e.puntuacion, 0) / filas.length).toFixed(1) : null;
      salida.replaceChildren(nuevo('p', media ? 'Valoración media: ' + media + ' / 5 (' + filas.length + (filas.length === 1 ? ' respuesta)' : ' respuestas)') : 'Sin respuestas.', { className: 'total' }),
        tabla(['Fecha', 'Servicio', 'Nota', 'Comentario', 'Nombre', 'En inicio'],
          filas.map(e => [fecha(e.fecha), e.servicio, String(e.puntuacion), e.comentario, e.nombre_mostrado, enInicio(e)])));
    }
    filtrar();
    return [titulo('Encuestas'), form, salida];
  },

  /* ---------- Históricos ---------- */

  historicoPresupuestos: () => historico('Histórico de presupuestos', 'presupuestos',
    ['pendiente', 'confirmada', 'completada', 'rechazada'], ['Fecha', 'Nombre', 'Servicio', 'Localidad', 'Estado', 'Visita'],
    s => [fecha(s.fecha_solicitud), s.visitante_nombre, s.servicio, s.localidad, s.estado, fecha(s.fecha_hora_visita)], true),

  historicoPagos: () => historico('Histórico de pagos', 'pagos', ['aceptado', 'rechazado'],
    ['Fecha', 'Operación', 'Pedido', 'Cliente', 'Importe', 'Estado'],
    p => [fecha(p.fecha), p.numero_operacion, String(p.pedido_id ?? ''), p.visitante_nombre, euros(p.importe), p.estado])
};

// El servidor aplica todos los filtros (también el servicio) antes de paginar y devuelve el total de todas las
// páginas: aquí solo se pide una página cada vez (limite + offset) y se recorre con «anterior» y «siguiente».
const POR_PAGINA = 50;
async function historico(nombre, ruta, estados, cabeceras, fila, conServicio) {
  const salida = nuevo('div');
  let filtros, turno = 0;
  const form = formulario([
    { name: 'estado', label: 'Estado', options: [['', 'Todos'], ...estados.map(e => [e, e])] },
    // Solo visitas técnicas: las reservas de Socorrismo no son presupuestos
    ...conServicio ? [{ name: 'servicio', label: 'Servicio', options: [['', 'Todos'], ...SERVICIOS.slice(0, 2).map(s => [s, s])] }] : [],
    { name: 'desde', label: 'Desde', type: 'date' },
    { name: 'hasta', label: 'Hasta', type: 'date' },
    { name: 'q', label: 'Buscar por nombre o referencia', maxLength: 100 }
  ], 'Filtrar', filtrar);
  function filtrar() { // las páginas siguientes usan los filtros aplicados, no lo que se haya escrito después
    filtros = new URLSearchParams([...new FormData(form)].filter(([, valor]) => valor));
    return cargar(0);
  }
  async function cargar(offset, enfocar) {
    const vez = ++turno;
    let datos;
    try { datos = await api('admin/historicos/' + ruta + '?' + new URLSearchParams([...filtros, ['limite', POR_PAGINA], ['offset', offset]])); }
    catch (error) {
      if (vez !== turno) return;
      // Sin listado: el anterior podría no corresponder a los filtros pedidos
      const aviso = nuevo('p', 'No se ha podido cargar el listado. Vuelve a pulsar «Filtrar».', { tabIndex: -1 });
      salida.replaceChildren(aviso);
      if (enfocar) aviso.focus();
      throw error; // fallo() muestra el motivo (o el acceso si la sesión ha caducado)
    }
    if (vez !== turno) return; // llegó tarde: ya se pidió otra página u otro filtro
    const { items, total } = datos;
    if (!items.length && offset) return cargar(0, enfocar); // el listado ha cambiado y esta página ya no existe
    const hasta = offset + items.length;
    const resumen = nuevo('p', !total ? '' : total === items.length ? total + (total === 1 ? ' resultado.' : ' resultados.')
      : 'Resultados ' + (offset + 1) + '–' + hasta + ' de ' + total + ' (página ' + (offset / POR_PAGINA + 1) + ' de ' + Math.ceil(total / POR_PAGINA) + ').', { tabIndex: -1 });
    const paginas = nuevo('nav');
    paginas.setAttribute('aria-label', 'Páginas del ' + nombre.toLowerCase());
    if (offset) paginas.append(boton('Página anterior', () => cargar(Math.max(0, offset - POR_PAGINA), true)));
    if (hasta < total) paginas.append(boton('Página siguiente', () => cargar(hasta, true)));
    salida.replaceChildren(resumen, tabla(cabeceras, items.map(fila), 'Sin resultados.'), ...paginas.childElementCount ? [paginas] : []);
    if (enfocar) resumen.focus(); // el botón pulsado se ha sustituido: el foco va al rango que se muestra ahora
  }
  await filtrar();
  return [titulo(nombre), form, salida];
}

iniciar();
