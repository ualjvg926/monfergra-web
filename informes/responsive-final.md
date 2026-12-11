# Responsive y navegación móvil — Fase 5 (11/12/2026)

Rama `vista-correcciones-finales`, partiendo de `61131e4`. Navegador: Microsoft Edge (headless, Puppeteer) con axe-core 4.14.1, herramientas temporales fuera del repositorio. Servidor local `http://localhost:3000` y MariaDB locales, solo datos ficticios. `git fetch origin --prune`: sin cambios nuevos de los compañeros (`origin/main` y `origin/vista-conexion-api` no tienen commits que no estén ya aquí).

## 1. Resoluciones y pantallas

7 resoluciones pedidas (320×568, 375×667, 390×844, 768×1024, 1024×768, 1366×768, 1920×1080) más las dos orientaciones de tablet explícitas (768×1024 vertical y 1024×768 horizontal, que coinciden con dos de las anteriores).

28 estados por resolución → **252 mediciones** (9 pasadas × 28):
- Visitante (14): inicio, quiénes somos, obras, galería de obras, formulario de obras, piscinas, galería de piscinas, presupuesto de piscinas, socorrismo, formulario de socorrismo, contacto, opiniones y encuesta, carrito, facturación.
- Aviso de cookies, privacidad.
- Administrador en modo demostración (`admin.html?demo=1`): inicio de sesión y 11 paneles del menú lateral (con los submenús desplegados).

En cada estado se mide: desbordamiento horizontal de la página (`scrollWidth` > ancho útil), elementos visibles fuera del ancho (salvo dentro de `.tabla`), imágenes deformadas (proporción mostrada ≠ proporción natural), objetivos táctiles de menos de 24 px (WCAG 2.5.8; se excluyen enlaces dentro de texto) y altura de la cabecera. Más capturas representativas.

## 2. Problemas encontrados (antes)

| # | Problema | Evidencia |
|---|---|---|
| 1 | Los 7 enlaces del menú se apilan en varias líneas | Cabecera de **215 px a 320**, **177 a 375/390** y **140 a 768** (en una pantalla de 667 px de alto es más de un cuarto) |
| 2 | Enlaces del menú de solo ~21 px de alto | WCAG 2.5.8 (mínimo 24 px) en todas las resoluciones |
| 3 | Enlaces sueltos (migas, «Ver … →», pie «Privacidad/Cookies») y casillas de 16 px por debajo de 24 px | 17 de 28 estados por resolución con algún objetivo pequeño |
| 4 | Menú de privacidad en 217 px de alto a 375 (tras una primera versión de la corrección que lo apilaba también) | Detectado al medir; corregido limitando la columna al menú principal |

No se encontraron: desbordamiento horizontal (0 de 252), imágenes deformadas (0), textos cortados (0 elementos fuera del ancho) ni controles superpuestos. Las tablas del administrador se desplazan dentro de su contenedor `.tabla` (esperado). El aviso de cookies y el indicador de pasos caben a 320 px.

## 3. Correcciones

| Archivo | Cambio |
|---|---|
| `vista/index.html` | Botón `<button type="button" id="menu-boton" aria-expanded="false" aria-controls="menu-principal" hidden>Menú</button>` en la cabecera; el `<nav>` pasa a tener `id="menu-principal"`. Los enlaces y la navegación no cambian |
| `vista/vista.js` (final) | Menú plegable: se activa con `matchMedia('(max-width: 52rem)')`, actualiza `aria-expanded`, oculta el `<nav>` con `hidden` (sus enlaces no reciben foco), se cierra con Escape (foco al botón), al elegir una sección (el foco pasa al título de la pantalla, como en cualquier cambio) y al pasar a escritorio (botón oculto, menú visible). Sin JavaScript el menú queda siempre visible. Sin librerías, no es modal |
| `vista/estilo.css` (final) | Enlaces del menú y enlaces sueltos con `padding` vertical (≥ 24 px), casillas de 1,5 rem, enlaces del menú de 48 px en móvil, y columna solo para `#menu-principal` |

Punto de corte: 52 rem (832 px). Así la tablet vertical (768 px) usa el menú plegable; con 7 enlaces, en 768 px la cabecera ocupaba 3 líneas (168 px). Diseño conservado: mismos colores, tipografía y botón oscuro de siempre.

## 4. Resultados antes → después

| Resolución | Cabecera máx. antes → después | Desbordes | Estados con objetivos < 24 px antes → después |
|---|---|---|---|
| 320×568 | 215 → 88 px (visitante) | 0 → 0 | 17 → 0 |
| 375×667 | 177 → 88 | 0 → 0 | 17 → 0 |
| 390×844 | 177 → 88 | 0 → 0 | 17 → 0 |
| 768×1024 (tablet vertical) | 140–168 → 88 | 0 → 0 | 17 → 0 |
| 1024×768 (tablet horizontal) | 64 → 76 | 0 → 0 | 17 → 0 |
| 1366×768 | 64 → 76 | 0 → 0 | 17 → 0 |
| 1920×1080 | 64 → 76 | 0 → 0 | 17 → 0 |

Final: **0 incidencias en 252 mediciones**. En escritorio la cabecera crece 12 px por el relleno de los enlaces, sin cambiar la composición. (La cabecera de privacidad mide 160 px a 320–390 por sus 3 enlaces en varias líneas: es un menú propio de esa página, no el principal.)

## 5. Pruebas del menú móvil (Edge, 21 comprobaciones, 0 fallos)

- Cerrado a 375 px: botón visible, `aria-expanded="false"`, menú no visible, cabecera de 88 px.
- Tab desde el inicio llega a «Saltar al contenido», marca y botón **sin pasar por enlaces ocultos**.
- Enter y Espacio abren (`aria-expanded="true"`); Tab desde el botón va al primer enlace («Quiénes somos»).
- Los 7 enlaces miden 48 px de alto.
- Escape cierra y devuelve el foco al botón.
- Elegir una sección cierra el menú, navega y deja el foco en el título (`h1`). Elegir la sección en la que ya se está cierra el menú y lleva el foco al título (se corrigió: antes el foco se perdía en `body`).
- Redimensionado con el menú abierto: móvil → 1366 px deja el botón oculto, el menú visible y `aria-expanded="false"`; de vuelta a 375 px queda cerrado. A 320 px, abierto, no hay desbordamiento.
- Capturas: `evidencias-responsive/movil-375-menu-cerrado.png` y `movil-375-menu-abierto.png`.

## 6. Pruebas en tablet

768×1024 vertical: menú plegable, cabecera de 88 px, 0 desbordes, galerías y formularios en una columna. 1024×768 horizontal: menú completo en una línea (76 px), servicios en 3 columnas. axe a 768 px: 0 violaciones. Captura: `evidencias-responsive/tablet-768-vertical.png`. Panel del administrador a 375 px (demostración): sin desbordes; tabla con desplazamiento propio; captura `admin-375-demo.png`.

## 7. Regresiones de accesibilidad

- axe-core sobre los **35 estados** de la auditoría de la fase 4 (a 1280 px): **0 violaciones** (igual que antes).
- axe sobre el menú **cerrado** (375), **abierto** (375), escritorio (1366), tablet (768) y con el aviso de cookies a 375: **0 violaciones** en los 5.
- Foco visible (`:focus-visible` de la fase 4 se aplica al botón), enlace «Saltar al contenido» operativo (Tab 1), sin trampas de teclado (Escape y Tab salen del menú), nombre accesible «Menú», contraste del botón igual que el resto (blanco sobre `#202020`, 16,29:1) y del indicador de pasos (6,71:1) sin tocar.
- No repetidos: Lighthouse (100/100 en carrito, privacidad y administrador) ni axe sobre el panel real; los cambios no tocan esas páginas salvo el CSS compartido (relleno de enlaces y casillas), cubierto por el axe de 35 estados.

## 8. Pruebas del controlador

`npm test` desde `controlador/`: **347 comprobaciones, 343 superadas, 4 fallos** (los 4 de PDF en Node 22.20: detalle de solicitud, total, una sola línea y caracteres WinAnsi), igual que la referencia. El correo de rechazo no falló esta vez (es intermitente). Un primer intento, lanzado a la vez que la auditoría, dio un fallo extra en `subidas` por culpa de esa concurrencia, y se repitió solo.

## 9. Limitaciones

- **Panel de administrador real** (sesión): no se pidió iniciar sesión en esta fase; se probó el panel en modo demostración (mismo HTML y CSS). Los cambios de la fase 5 no tocan `admin.html`, `panel.js` ni el menú lateral.
- **Zoom real al 200 %** y **lector de pantalla**: siguen pendientes de comprobación manual (el cambio de anchura de ventana no equivale al zoom). No se declaran cumplidos.
- Sin dispositivo móvil físico; se usó Edge con ventana reducida.
- El número de artículos del carrito («Carrito (0)») queda dentro del menú plegado, no visible hasta abrirlo.
- Los 4 fallos de PDF en Node 22.20 y el correo de rechazo intermitente son los conocidos; no se ha tocado controlador ni pruebas.
- Las pruebas automáticas envían formularios ficticios al servidor local; no deben lanzarse a la vez que `npm test` (un `npm test` concurrente con la auditoría falló en `subidas` y se repitió solo).

## 10. Guion breve para el profesor

1. Abrir la web a 1366 px: cabecera en una línea con los 7 enlaces.
2. Reducir la ventana (o F12 → móvil 375 px): aparece el botón «Menú» y la cabecera mide 88 px en vez de 177.
3. Abrir con teclado (Tab hasta «Menú», Enter): se abre, cada enlace mide 48 px; Escape cierra.
4. Elegir «Piscinas»: el menú se cierra y el foco va al título.
5. Con el menú abierto, ensanchar la ventana: el menú vuelve a la barra horizontal sin quedar atascado.
6. Mostrar tablet 768 px (vertical) y 1024 px (horizontal), el carrito y el panel en demostración sin desplazamiento lateral.
