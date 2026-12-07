// Secciones del panel. Cada vista devuelve los nodos que se muestran en la zona de trabajo.

/* ---------- Piezas comunes ---------- */

const titulo = texto => nuevo('h2', texto);

function boton(texto, accion) {
  const elemento = nuevo('button', texto, { type: 'button' });
  elemento.onclick = async () => {
    elemento.disabled = true;
    estado.textContent = '';
    try { await accion(); } catch (error) { fallo(error); }
    finally { elemento.disabled = false; }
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
    enviarBoton.disabled = true;
    estado.textContent = '';
    try { await enviar(form); }
    catch (error) {
      for (const [nombre, mensaje] of Object.entries(error.campos || {})) {
        if (form.elements[nombre]) errorCampo(form.elements[nombre], mensaje);
      }
      form.querySelector('[aria-invalid=true]')?.focus();
      fallo(error);
    } finally { enviarBoton.disabled = false; }
  };
  return form;
}

const opciones = servicios => servicios.map(s => [s.id, s.nombre]);
const recientes = lista => lista.sort((a, b) => String(b.fecha_solicitud || '').localeCompare(String(a.fecha_solicitud || '')) || b.id - a.id);
const tipo = s => s.tipo_solicitud === 'presupuesto' ? 'Visita' : 'Reserva';
async function volverA(clave, mensaje) {
  await abrir(clave);
  estado.textContent = mensaje;
  zona.focus();
}

/* ---------- Solicitudes ---------- */

function detalle(s, regreso) {
  const lista = nuevo('dl');
  for (const [nombre, valor] of [
    ['Cliente', s.visitante_nombre], ['Correo', s.visitante_correo], ['Teléfono', s.visitante_telefono],
    ['Servicio', s.servicio], ['Estado', s.estado], ['Solicitada', fecha(s.fecha_solicitud)],
    ['Importe pagado', s.importe && euros(s.importe)], ['Localidad', s.localidad], ['Descripción', s.descripcion],
    ['Piscina', s.direccion_piscina], ['Inicio', fecha(s.fecha_inicio)], ['Fin', fecha(s.fecha_fin)],
    ['Horario', s.horario], ['Observaciones', s.observaciones], ['Visita', fecha(s.fecha_hora_visita)]
  ]) if (valor) lista.append(nuevo('dt', nombre), nuevo('dd', valor));
  const presupuesto = s.tipo_solicitud === 'presupuesto';
  const nodos = [titulo('Solicitud nº ' + s.id), lista];
  if (presupuesto) nodos.push(nuevo('p', 'Las fotos adjuntas aún no se pueden ver: falta una ruta en el servidor.'));
  if (s.estado === 'pendiente') {
    const campos = presupuesto ? [{ name: 'fecha_hora', label: 'Fecha y hora de la visita', type: 'datetime-local', required: true, min: hoyISO() + 'T00:00' }] : [];
    nodos.push(formulario(campos, presupuesto ? 'Confirmar cita' : 'Confirmar socorrismo', async form => {
      try {
        await api('admin/solicitudes/' + s.id + '/confirmar', 'PATCH', presupuesto ? { fecha_hora: form.elements.fecha_hora.value } : {});
      } catch (error) {
        if ([404, 409].includes(error.codigo)) await abrir(regreso);
        throw error;
      }
      await volverA(regreso, 'Solicitud nº ' + s.id + ' confirmada.');
    }));
  }
  nodos.push(boton('Volver al listado', () => abrir(regreso)));
  zona.replaceChildren(...nodos);
  zona.focus();
}

const pendientesTabla = (lista, regreso) => tabla(['Fecha', 'Nombre', 'Servicio', 'Localidad', 'Tipo', 'Estado', 'Acción'],
  lista.map(s => [fecha(s.fecha_solicitud), s.visitante_nombre, s.servicio, s.localidad || s.direccion_piscina, tipo(s), s.estado,
    boton(s.estado === 'pendiente' ? 'Confirmar' : 'Ver', () => detalle(s, regreso))]),
  'No hay solicitudes pendientes.');

const vistas = {
  async inicio() {
    const [pendientes, chats, contactos, pagos] = await Promise.all([
      api('admin/solicitudes?estado=pendiente'), api('admin/chats'), api('admin/contactos?estado=pendiente'),
      api('admin/historicos/pagos?estado=aceptado&limite=200&desde=' + hoyISO().slice(0, 8) + '01')
    ]);
    const tarjetas = nuevo('div', null, { className: 'servicios' });
    // ponytail: suma como máximo 200 pagos del mes; si se supera, el servidor tendrá que dar el total.
    for (const [nombre, valor] of [
      ['Presupuestos pendientes', pendientes.length],
      ['Mensajes sin atender', chats.sin_leer + contactos.length],
      ['Ventas del mes', euros(pagos.items.reduce((suma, p) => suma + Number(p.importe), 0))]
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
    const lista = await api('admin/solicitudes?estado=pendiente');
    return [titulo('Presupuestos pendientes'), boton('Actualizar', () => abrir('pendientes')), pendientesTabla(recientes(lista), 'pendientes')];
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

  async ofertas() {
    const [ofertas, servicios] = await Promise.all([api('admin/ofertas'), api('servicios')]);
    const editor = nuevo('div');
    const situacion = o => !o.activa ? 'Quitada' : o.fecha_fin < hoyISO() ? 'Caducada' : o.fecha_inicio > hoyISO() ? 'Programada' : 'Activa';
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
      await api('admin/ofertas' + (o.id ? '/' + o.id : ''), o.id ? 'PUT' : 'POST', datos);
      await volverA('ofertas', 'Oferta guardada.');
    }));
    return [titulo('Ofertas del inicio'), boton('+ Nueva oferta', () => editar({})),
      tabla(['Oferta', 'Servicio', 'Vigencia', 'Estado', 'Acciones'], ofertas.map(o => [
        o.titulo, o.servicio, fecha(o.fecha_inicio?.slice(0, 10)) + ' – ' + fecha(o.fecha_fin?.slice(0, 10)), situacion(o),
        [boton('Editar', () => editar(o)), ' ', boton(o.activa ? 'Quitar' : 'Reactivar', async () => {
          await api('admin/ofertas/' + o.id + '/activa', 'PATCH', { activa: !o.activa });
          await volverA('ofertas', 'Oferta actualizada.');
        })]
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

async function historico(nombre, ruta, estados, cabeceras, fila, conServicio) {
  const salida = nuevo('div');
  const form = formulario([
    { name: 'estado', label: 'Estado', options: [['', 'Todos'], ...estados.map(e => [e, e])] },
    ...conServicio ? [{ name: 'servicio', label: 'Servicio', options: [['', 'Todos'], ...SERVICIOS.slice(0, 2).map(s => [s, s])] }] : [],
    { name: 'desde', label: 'Desde', type: 'date' },
    { name: 'hasta', label: 'Hasta', type: 'date' },
    { name: 'q', label: 'Buscar por nombre o referencia', maxLength: 100 }
  ], 'Filtrar', () => cargar());
  async function cargar() {
    const { servicio, ...filtros } = Object.fromEntries(new FormData(form));
    const consulta = new URLSearchParams({ ...filtros, limite: 200 });
    const datos = await api('admin/historicos/' + ruta + '?' + consulta);
    // ponytail: el servidor no filtra por servicio, así que se filtra aquí sobre las 200 filas más recientes.
    const items = servicio ? datos.items.filter(s => s.servicio === servicio) : datos.items;
    salida.replaceChildren(tabla(cabeceras, items.map(fila), 'Sin resultados.'),
      nuevo('small', datos.total > datos.items.length ? 'Se muestran los ' + datos.items.length + ' más recientes de ' + datos.total + '. Acota las fechas.' : ''));
  }
  await cargar();
  return [titulo(nombre), form, salida];
}

iniciar();
