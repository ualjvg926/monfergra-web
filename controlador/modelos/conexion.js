// Conexión a MariaDB. Datos en .env (ver .env.ejemplo).
const mysql = require('mysql2/promise');
module.exports = mysql.createPool({
  host: process.env.BD_HOST,
  port: process.env.BD_PUERTO,
  user: process.env.BD_USUARIO,
  password: process.env.BD_CLAVE,
  database: process.env.BD_NOMBRE,
  dateStrings: true, // fechas como texto 'YYYY-MM-DD HH:mm:ss', sin conversiones de zona horaria
  waitForConnections: true,
  connectionLimit: 10
});
