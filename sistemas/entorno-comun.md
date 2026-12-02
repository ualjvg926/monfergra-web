# Entorno común de desarrollo · MONFERGRA (Equipo 10)

Procedimiento comprobado en Windows 11 el 28/11/2026. Basado en las directrices de XAMPP de Marcos.

## 1. Lo que debe coincidir en todos los portátiles

| Punto | Valor |
| --- | --- |
| XAMPP | 8.2.12 (MariaDB 10.4.32). No usar 8.3 o superior: traen MariaDB 10.11 |
| Base de datos | `monfergra`, utf8mb4, tablas InnoDB |
| Puerto MySQL | 3306 |
| Usuario de la aplicación | `monfergra_app`, con permisos solo sobre `monfergra` |
| Node.js | misma LTS (v26) |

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
5. Arrancar MySQL en el XAMPP Control Panel, crear la base con el script de Jose y cargar los scripts de `controlador/bd/` en el orden del README.
6. `npm run dev` y comprobar `http://localhost:3000/api/salud`.
7. Antes de trabajar cada día: `git pull`.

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
