function leerDemo(clave) {
  try { return JSON.parse(sessionStorage.getItem('monfergra-demo-' + clave) || '[]'); }
  catch { return []; }
}
function anotarDemo(clave, dato) {
  try { sessionStorage.setItem('monfergra-demo-' + clave, JSON.stringify([...leerDemo(clave), dato])); return true; }
  catch { return false; }
}
function mostrarObra(contenedor, obra) {
  const figura = document.createElement('figure');
  const foto = document.createElement('img');
  foto.src = obra.imagen;
  foto.alt = obra.titulo;
  foto.className = 'foto-servicio';
  const pie = document.createElement('figcaption');
  pie.textContent = [obra.titulo, obra.servicio, obra.anio, obra.destacada ? 'Destacada' : ''].filter(Boolean).join(' · ');
  figura.append(foto, pie);
  contenedor.append(figura);
}
