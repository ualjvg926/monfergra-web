// Utilidades comunes de visitante y administración, y memoria de la demostración.
const SERVICIOS = ['Obras y mantenimiento', 'Piscinas', 'Socorrismo'];

function leerDemo(clave) {
  try { return JSON.parse(sessionStorage.getItem('monfergra-demo-' + clave) || '[]'); }
  catch { return []; }
}
function guardarDemo(clave, lista) {
  try { sessionStorage.setItem('monfergra-demo-' + clave, JSON.stringify(lista)); return true; }
  catch { return false; }
}
const anotarDemo = (clave, dato) => guardarDemo(clave, [...leerDemo(clave), dato]);

// El texto entra siempre con textContent: nada de lo que escribe un usuario se interpreta como HTML.
function nuevo(etiqueta, texto, propiedades) {
  const elemento = document.createElement(etiqueta);
  if (texto !== undefined && texto !== null) elemento.textContent = texto;
  return Object.assign(elemento, propiedades);
}
// El panel de administración carga demo.js sin idioma.js.
const euros = valor => typeof formatoEuros === 'function' ? formatoEuros(valor)
  : Number(valor).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
// 'AAAA-MM-DD HH:mm:ss' (formato del servidor) -> 'DD/MM/AAAA HH:mm'
const fecha = texto => !texto ? '' : String(texto).slice(0, 10).split('-').reverse().join('/') +
  (String(texto).length > 10 ? ' ' + String(texto).slice(11, 16) : '');
const ahora = () => new Date().toLocaleString('sv');
const hoyISO = () => ahora().slice(0, 10);
// Último día admitido en citas y reservas: el mismo día del año que viene (validadores/comun.js, dentroDeUnAnio)
const unAnioISO = () => { const f = new Date(); f.setFullYear(f.getFullYear() + 1); return f.toLocaleString('sv').slice(0, 10); };

function mostrarObra(contenedor, obra) {
  const figura = nuevo('figure');
  const foto = nuevo('img', null, { src: obra.imagen, alt: obra.titulo, className: 'foto-servicio', loading: 'lazy' });
  const pie = nuevo('figcaption');
  foto.lang = 'es';
  pie.append(nuevo('span', obra.titulo, { lang: 'es' }));
  const servicio = typeof t === 'function' ? t(obra.servicio) : obra.servicio;
  const destacada = typeof t === 'function' ? t('Destacada') : 'Destacada';
  for (const dato of [servicio, obra.anio, obra.destacada && destacada]) {
    if (dato) pie.append(' · ', String(dato));
  }
  figura.append(foto, pie);
  contenedor.append(figura);
}

// Los mensajes de error se anuncian al lector de pantalla cuando aparecen.
for (const aviso of document.querySelectorAll('.error')) aviso.setAttribute('aria-live', 'polite');
