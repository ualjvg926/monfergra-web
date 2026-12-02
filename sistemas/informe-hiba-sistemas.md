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
