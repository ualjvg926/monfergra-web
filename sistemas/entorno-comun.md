# Entorno común de desarrollo · MONFERGRA (Equipo 10)

Procedimiento comprobado en Windows 11 (28/11/2026) y **actualizado el 13/12/2026** con el estado actual del repositorio.

## 1. Lo que debe coincidir en todos los portátiles

| Punto | Valor |
| --- | --- |
| XAMPP | 8.2.12 (MariaDB 10.4.32). No usar 8.3 o superior: traen MariaDB 10.11 |
| Base de datos | `monfergra`, utf8mb4, tablas InnoDB |
| Puerto MySQL | 3306 |
| Usuario de la aplicación | `monfergra_app`, con permisos solo sobre `monfergra` |
| Node.js | 22.2 o posterior (`engines` de `package.json`). Versión de referencia del equipo: **26 LTS** (la de Marcos y la mía); la auditoría también pasó con la 24.22.3 |

Descarga de XAMPP 8.2.12: https://sourceforge.net/projects/xampp/files/XAMPP%20Windows/8.2.12/ (archivo `xampp-windows-x64-8.2.12-0-VS16-installer.exe`). Node.js: https://nodejs.org/es/download. Git: https://git-scm.com/download/win.

## 2. Pasos

1. Instalar XAMPP en `C:\xampp` (Apache, MySQL, PHP, phpMyAdmin), Node.js LTS y Git.
2. Configurar Git una vez:
   ```
   git config --global user.name "Nombre Apellido"
   git config --global user.email "correo-de-GitHub"
   git config --global credential.helper manager
   ```
3. Clonar fuera de OneDrive:
   ```
   mkdir C:\TecnologiasWeb
   cd C:\TecnologiasWeb
   git clone https://<usuario-github>@github.com/ualjvg926/monfergra-web.git
   ```
4. Backend:
   ```
   cd monfergra-web\controlador
   npm install
   copy .env.ejemplo .env
   ```
   En el `.env`, cambiar `SESION_SECRETO` por uno propio: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
5. Base de datos (MySQL arrancado en XAMPP, phpMyAdmin → Importar), en este orden:
   1. `modelo/monfergra.sql` (crea la base y sus 20 tablas).
   2. `modelo/sesiones.sql` (tabla de sesiones).
   3. `controlador/bd/usuario_local.sql`, `semilla_local.sql` y `semilla_solicitudes_local.sql`.
   4. Crear el administrador: `npm run crear-admin` (pide usuario y contraseña; no se escriben en ningún archivo).
   5. `controlador/bd/semilla_chat_local.sql`.

   Si ya tenías la base `monfergra` con tablas: importar `modelo/sesiones.sql` y `modelo/actualizar_09-12.sql`. `monfergra.sql` no sobrescribe una base que ya existe.
6. `npm run dev` y comprobar `http://localhost:3000/api/salud`.
7. Pruebas automáticas: `npm test` (con MySQL arrancado; crea y borra bases temporales y no toca `monfergra`). Debe terminar sin fallos.
8. Antes de trabajar cada día: `git pull`.

## 3. Problemas conocidos

| Síntoma | Causa | Solución |
| --- | --- | --- |
| MySQL: «Port 3306 in use» | Otro MySQL/MariaDB instalado como servicio (Dolibarr: `doliwampmysqld`; MySQL Server 8: `MySQL80`, que también usa el 33060) | Ver quién ocupa el puerto con el botón *Netstat* de XAMPP y detener ese servicio en `services.msc` (inicio manual); no cambiar el puerto |
| Apache: puerto 80 ocupado | Apache de Dolibarr (`doliwampapache`) u otro servidor web | Detener ese servicio |
| `npm` «ejecución de scripts deshabilitada» | Política de PowerShell | `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` o usar `npm.cmd` |
| `Repository not found` al clonar | Git usa otra cuenta de GitHub | Poner el usuario en la URL de clonado |
| `Password authentication is not supported` | Falta el gestor de credenciales | `git config --global credential.helper manager` |
| Errores o lentitud con `node_modules` | Proyecto dentro de OneDrive | Clonar en `C:\TecnologiasWeb` |
| phpMyAdmin no abre | PHP de XAMPP necesita Visual C++ 2019 | Instalar el redistribuible de Microsoft |
| `npm test`: no conecta con MariaDB | MySQL parado o `root` con contraseña | Arrancar MySQL; si `root` tiene clave: `$env:PRUEBAS_BD_CLAVE = 'tu_clave'; npm test` |
| El servidor avisa de columnas que faltan | Base creada antes del 9/12 | Importar `modelo/actualizar_09-12.sql` |
