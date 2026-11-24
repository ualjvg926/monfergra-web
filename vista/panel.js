const demo = new URLSearchParams(location.search).get('demo') === '1';
const ejemplos = [
  {id:1, servicio:'Piscinas', visitante_nombre:'Comunidad de ejemplo', localidad:'Roquetas', descripcion:'Revisión de piscina', tipo_solicitud:'presupuesto',estado:'pendiente'},
  {id:2, servicio:'Socorrismo', visitante_nombre:'Comunidad de prueba', direccion_piscina:'Piscina de ejemplo',horario:'10:00–18:00',tipo_solicitud:'socorrismo',estado:'pendiente'}
];
function respuestaDemo(ruta, datos) {
  if (ruta === 'auth/yo') return {rol:'administrador'};
  if (ruta.includes('?estado=')) return ejemplos.filter(s => s.estado === ruta.split('=')[1]);
  if (ruta.endsWith('/confirmar')) {
    const fila = ejemplos.find(s => s.id === Number(ruta.split('/')[2]));
    fila.estado = 'confirmada';
    fila.fecha_hora_visita = datos.fecha_hora;
    return fila;
  }
  if (ruta === 'auth/logout') location.replace('admin.html');
}

let consultaActual = 0;
let resultados = [];
const filtro = document.querySelector('#buscar');
function filtrar() {
  const filas = document.querySelector('#filas');
  filas.replaceChildren();
  for (const fila of resultados) {
    const texto = [fila.id, fila.servicio, fila.visitante_nombre, fila.estado, fila.fecha_hora_visita].filter(Boolean).join(' · ');
    if (!texto.toLocaleLowerCase().includes(filtro.value.trim().toLocaleLowerCase())) continue;
    const linea = document.createElement('p');
    linea.textContent = texto;
    filas.append(linea);
  }
  if (!filas.children.length) filas.textContent = 'Sin resultados.';
}
filtro.oninput = filtrar;
async function cambiarPanel(clave, titulo) {
  const consulta = ++consultaActual;
  const busqueda = ['historicos','buscador'].includes(clave);
  const destino = busqueda ? 'consultas' : ['pendientes','contenidos'].includes(clave) ? clave : 'otros';
  for (const panel of document.querySelectorAll('.panel > article')) panel.hidden = panel.id !== destino;
  if (busqueda) {
    const estados = ['confirmada','completada','rechazada'];
    if (clave === 'buscador') estados.unshift('pendiente');
    document.querySelector('#consultas h2').textContent = titulo;
    resultados = [];
    filtro.value = '';
    document.querySelector('#filas').textContent = 'Cargando solicitudes…';
    try {
      const grupos = await Promise.all(estados.map(e => api('admin/solicitudes?estado='+e)));
      if (consulta !== consultaActual || gestion.hidden) return;
      resultados = grupos.flat().sort((a,b) => String(b.fecha_solicitud || '').localeCompare(String(a.fecha_solicitud || '')) || b.id-a.id);
      filtrar();
    } catch (error) { document.querySelector('#filas').textContent=''; fallo(error); }
  } else if (destino === 'otros') {
    document.querySelector('#otros h2').textContent = titulo;
    document.querySelector('#otros p').textContent = {
      pagos:'No hay pagos disponibles. Pendiente de conexión con facturación.',
      encuestas:'No hay respuestas disponibles para calcular la valoración media.',
      whatsapp:'El equipo debe configurar el número de WhatsApp de MONFERGRA para abrir las conversaciones.'
    }[clave];
    if (demo && clave === 'whatsapp') {
      const zona = document.querySelector('#otros p');
      zona.textContent = 'Conversación de ejemplo · Comunidad de prueba';
      const texto = document.createElement('label');
      texto.textContent = 'Respuesta de prueba';
      const entrada = document.createElement('textarea');
      const enviar = document.createElement('button');
      enviar.textContent = 'Añadir a la conversación de prueba';
      const aviso = document.createElement('small');
      aviso.className = 'error';
      const hilo = document.createElement('div');
      function pintarHilo() {
        hilo.replaceChildren();
        for (const mensaje of ['¿Cuál es el horario de la visita?', ...leerDemo('mensajes')]) {
          const linea = document.createElement('p');
          linea.textContent = mensaje;
          hilo.append(linea);
        }
      }
      pintarHilo();
      texto.append(entrada);
      zona.append(hilo,texto,aviso,enviar);
      enviar.onclick = () => {
        if (!entrada.value.trim()) { aviso.textContent = 'Escribe una respuesta.'; entrada.focus(); return; }
        if (!anotarDemo('mensajes', entrada.value.trim())) { aviso.textContent = 'No se pudo guardar la respuesta.'; return; }
        entrada.value = '';
        aviso.textContent = '';
        pintarHilo();
      };
    }
    if (demo && clave === 'encuestas') {
      const notas = leerDemo('encuestas');
      if (notas.length) document.querySelector('#otros p').textContent =
        'Media: ' + (notas.reduce((s,n)=>s+n.nota,0)/notas.length).toFixed(1) + ' / 5. ' +
        notas.map(n => n.nota + '/5 ' + n.comentario).join(' · ');
    }
    if (demo && clave === 'pagos') {
      const pagos = leerDemo('pagos');
      if (pagos.length) document.querySelector('#otros p').textContent = pagos.reverse().map(p => p.referencia + ' · ' + p.servicios + ' solicitudes · ' + p.estado).join(' | ');
    }
  }
}
for (const boton of document.querySelectorAll('[data-panel]')) boton.onclick = () => cambiarPanel(boton.dataset.panel, boton.textContent);
const obra = document.querySelector('#obra');
for (const campo of obra.querySelectorAll('input[required]')) {
  const aviso = document.createElement('small');
  aviso.className='error';
  campo.after(aviso);
  campo.oninvalid=()=>{aviso.textContent=campo.validationMessage};
  campo.oninput=()=>{
    campo.setCustomValidity(campo.name==='titulo' && !campo.value.trim() ? 'Escribe el título de la obra.' : '');
    if(campo.name==='foto' && campo.files.length && !campo.files[0].type.startsWith('image/')) campo.setCustomValidity('Selecciona una imagen.');
    aviso.textContent=campo.validationMessage;
  };
}
const obrasPanel = document.querySelector('#obras-panel');
if (demo) leerDemo('obras').forEach(item => mostrarObra(obrasPanel, item));
obra.onsubmit = async e => {
  e.preventDefault();
  const boton = obra.querySelector('button');
  boton.disabled = true;
  try {
    const archivo = obra.elements.foto.files[0];
    const imagen = await createImageBitmap(archivo);
    const escala = Math.min(1, 800 / Math.max(imagen.width, imagen.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.max(1, Math.round(imagen.width * escala));
    lienzo.height = Math.max(1, Math.round(imagen.height * escala));
    lienzo.getContext('2d').drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    imagen.close();
    const item = {titulo:obra.elements.titulo.value.trim(), servicio:obra.elements.servicio.value,
      anio:obra.elements.anio.value, destacada:obra.elements.destacada.checked, imagen:lienzo.toDataURL('image/webp', .75)};
    if (demo && !anotarDemo('obras', item)) throw new Error('No queda espacio para la imagen de prueba.');
    mostrarObra(obrasPanel, item);
    obra.reset();
    estado.textContent = 'Obra añadida a la demostración.';
  } catch (error) { estado.textContent = 'No se pudo añadir la obra. Comprueba la imagen y el espacio disponible.'; }
  finally { boton.disabled = false; }
};
