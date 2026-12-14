# Informe individual de Hiba · Sistemas y seguridad de MONFERGRA

Mi responsabilidad es el entorno donde se ejecuta la web: que todo el equipo tenga la misma configuración, el servidor de desarrollo común, el hosting y el despliegue, y la revisión de usuarios, contraseñas y permisos antes de publicar. No modifico `vista/` ni `controlador/`: los cambios de código que propongo los hacen Juan o Marcos. Trabajo con ayuda de Claude; en cada apartado distingo lo que comprobé yo y lo que preparó la herramienta.

## 28 de noviembre de 2026 · Instalación del entorno común

**Trabajo.** Instalé las herramientas acordadas en las directrices de Marcos y comprobé sus versiones en PowerShell:

| Herramienta | Versión | Comprobación |
| --- | --- | --- |
| XAMPP | 8.2.12 (Apache 2.4.58, MariaDB 10.4.32, PHP 8.2.12, phpMyAdmin 5.2.1) | `readme_en.txt` de `C:\xampp` |
| Node.js | v26.13.1 (LTS) | `node -v` |
| npm | 11.20.0 | `npm -v` |
| Git | 2.56.1 | `git --version` |
| Visual Studio Code | instalado | — |

Cloné el repositorio en `C:\TecnologiasWeb\monfergra-web`, fuera de OneDrive, para que la sincronización no interfiera con `node_modules`.

**Incidencias y solución** (útiles para el resto del equipo):

1. **MySQL no arranca: puerto 3306 ocupado.** El MariaDB de Dolibarr (`C:\dolibarr\bin\mariadb\mariadb10.6.5`), que uso en otra asignatura, se inicia como servicio de Windows y ocupa el 3306. Solución: detener ese servicio en `services.msc` antes de arrancar MySQL de XAMPP. No se cambia el puerto para mantener la configuración común.
2. **`npm` bloqueado en PowerShell** («la ejecución de scripts está deshabilitada»). Solución: `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`, que solo afecta a mi usuario y permite los scripts locales. Alternativa sin cambiar la política: `npm.cmd` o la consola `cmd`.
3. **El clonado fallaba** con *Repository not found* y después con *Password authentication is not supported*. Git usaba otra cuenta guardada y no tenía activado el gestor de credenciales. Solución: `git config --global credential.helper manager` y clonar con el usuario en la URL (`https://<usuario>@github.com/...`), que abre el inicio de sesión en el navegador.

**Motivo.** Reproducir exactamente el entorno común para que lo que funciona en un portátil funcione en todos.

## 2 de diciembre de 2026 · Estado y primera revisión de seguridad

**Trabajo.** Revisé el estado del repositorio (último cambio: 26/11, Marcos) y los archivos de configuración y permisos del controlador sin modificarlos. La revisión completa está en `sistemas/revision-seguridad.md` y el procedimiento de instalación en `sistemas/entorno-comun.md`.

**Comprobaciones reales.** Versiones de las herramientas (tabla anterior), clonado correcto y lectura de `servidor.js`, `.env.ejemplo`, `.gitignore`, `middleware/permisos.js`, `middleware/limite.js`, `modelos/conexion.js` y los scripts de `controlador/bd/`.

**Pendiente** (actualizado en el apartado siguiente).
- Instalar dependencias (`npm install`), crear mi `.env` y arrancar el backend con MySQL cuando Dolibarr esté detenido.
- Importar la base oficial de Jose (`monfergra.sql` aún no está en el repositorio).
- Prueba conjunta con Marcos (documento de entrega del frontend, punto 4): rol administrador exigido, sesión caducada y doble confirmación rechazada.
- Comparativa de servidores web y de hosting con soporte para Node.js y MariaDB (SP6) y propuesta de despliegue (30/11 a 07/12).

## 2 de diciembre de 2026 · Base de datos local y configuración

**Trabajo.**
- Detuve y dejé en inicio manual los servicios de Dolibarr (`doliwampmysqld` en el 3306 y `doliwampapache` en el 80).
- MySQL de XAMPP seguía sin arrancar. Con el botón *Netstat* de XAMPP vi otro `mysqld.exe` escuchando en 3306 y 33060 (puerto propio de MySQL Server 8), de otra asignatura. Detuve su servicio y lo dejé en manual.
- Arranqué MySQL (3306) y Apache (80, 443) desde el XAMPP Control Panel.
- Instalé las dependencias del backend con `npm install` (express, express-session, mysql2, bcryptjs, multer, dotenv).
- Creé mi `controlador/.env` a partir de `.env.ejemplo` con un secreto de sesión aleatorio de 48 caracteres. Comprobé con `git check-ignore` que Git lo ignora.
- Desde phpMyAdmin creé la base `monfergra` (utf8mb4, `utf8mb4_unicode_ci`) y el usuario `monfergra_app`@`localhost` con permisos solo sobre esa base, igual que `controlador/bd/usuario_local.sql`.

**Motivo.** Tener la capa de datos lista para importar el script de Jose y arrancar el backend igual que el resto del equipo.

**Comprobaciones reales.** XAMPP muestra MySQL en el puerto 3306 y Apache en 80 y 443. phpMyAdmin lista la base `monfergra` con utf8mb4 y el usuario `monfergra_app`. `node_modules` contiene las seis dependencias del `package.json`.

**Incidencia para el equipo.** Si alguien tiene instalado MySQL Server 8 o Dolibarr, MySQL de XAMPP no arrancará: hay que detener esos servicios (añadido a `sistemas/entorno-comun.md`).

**Pendiente.**
- Importar las tablas: falta que Jose suba `monfergra.sql` al repositorio. Después, cargar las semillas de `controlador/bd/` y arrancar `npm run dev`.
- Prueba conjunta con Marcos de roles y sesiones.
- Comparativa de servidores web y hosting con Node.js (SP6) y propuesta de despliegue.

## 9 de diciembre de 2026 · Informe de hosting comercial

**Trabajo.** Preparé el informe de hosting comercial que pidió el profesor (SP6). Incluye los tipos de hosting y el elegido para MONFERGRA (gestionado para Node.js), los servicios de un hosting con una comparativa de Hostinger, OVHcloud y DigitalOcean, la recomendación (Hostinger) y los pasos de puesta en marcha. Se lo entregué al profesor en PDF y lo compartí con el equipo.

**Motivo.** El servidor está hecho en Node.js, así que el hosting tiene que admitirlo. Además, el cliente necesita una solución que no le obligue a administrar un servidor.

**Comprobaciones reales.** Precios y características consultados el 9/12 en las webs de los proveedores. Marcos contrastó el informe con el controlador ese mismo día (`informes/marcos-controlador.md`). Encontró un fallo en el paso 3: `monfergra.sql` no se puede importar en un hosting porque crea la base. También vio que faltaban los servicios iniciales.

## 13 de diciembre de 2026 · Revisión final y documentación del despliegue

**Trabajo.**
- Leí los cambios del 9 al 13/12: controlador de Marcos (sesiones en la base, clientes, PDF, correo, herramientas de hosting, 464 pruebas), vista de Juan e informes de auditoría.
- Actualicé `revision-seguridad.md`. De los 10 puntos, 6 quedan resueltos en código (1, 3, 4, 5, 7 y 10), el 6 resuelto en código pero pendiente de configurar en el hosting, el 2 parcial y el 8 y el 9 pendientes del hosting. Añadí la lista de los 12 elementos de seguridad de la web, con los mensajes para enseñarlos en la defensa, y 5 puntos nuevos para el despliegue.
- Pasé el informe de hosting al repositorio (`informe-hosting-comercial.md`, versión 2). El paso 3 ahora usa `modelo/monfergra_hosting.sql` y `controlador/bd/servicios_produccion.sql`.
- Escribí `despliegue.md`: requisitos del hosting, pasos, variables de producción y listas de comprobación antes y después de publicar.
- Actualicé `entorno-comun.md`: orden de importación de la base, `npm run crear-admin`, `npm test` y versión de referencia de Node (26 LTS).

**Motivo.** El README, la revisión del 9/12 y el informe de integración marcaban mi documentación como desactualizada y pedían subir el informe de hosting a `sistemas/`.

**Comprobaciones reales.** El estado de cada punto lo contrasté con el código de `main` (`servidor.js`, `middleware/`, `.env.ejemplo`) y con los informes. Las pruebas de servidor de mi lista están cubiertas por `npm test`: 464 comprobaciones y 0 fallos según Marcos (13/12), y 347 de 347 en la reauditoría independiente.

**Pruebas en mi equipo.** Hice `git pull` (hasta `8c74c1f`), `npm install` (0 vulnerabilidades) y `npm test` con MySQL de XAMPP arrancado. Resultado: **463 comprobaciones superadas y 1 fallo**. El fallo está en «facturaConDosProcesos», la prueba que arranca un segundo servidor para generar la misma factura desde dos procesos: la conexión se cortó (`TypeError: terminated`). Es una prueba de tiempos, de las que el README de las pruebas avisa que dependen del equipo. Todas las pruebas de seguridad de mi lista pasaron. Queda pendiente de revisar con Marcos.

**Pendiente.**
- Despliegue: depende de que el cliente decida quién contrata el hosting, de los importes reales y de una cuenta de correo del dominio. La guía está en `despliegue.md`.

**Ayuda de la herramienta.** Claude leyó el repositorio, contrastó los puntos con el código y redactó los documentos. Yo revisé el resultado, decidí la recomendación de hosting y subí los cambios.
