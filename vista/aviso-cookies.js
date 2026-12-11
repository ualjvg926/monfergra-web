// Aviso informativo: la web solo usa cookies técnicas, que no necesitan consentimiento (art. 22.2 LSSI).
(() => {
  const CLAVE = 'monfergra-aviso-cookies';
  const aviso = document.querySelector('#aviso-cookies');
  if (!aviso) return;
  try { if (localStorage.getItem(CLAVE) === '1') return; } catch { /* sin almacenamiento: se muestra siempre */ }
  aviso.hidden = false;
  const boton = aviso.querySelector('button');
  boton.addEventListener('click', () => {
    try { localStorage.setItem(CLAVE, '1'); } catch { /* nada */ }
    aviso.hidden = true;
    // Al ocultarse el botón con el foco, este se perdería: se lleva al título de la pantalla actual
    document.querySelector('main > section:not([hidden]) h1, main h1')?.focus();
  });
})();
