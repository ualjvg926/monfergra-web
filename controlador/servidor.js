// Servidor del controlador de MONFERGRA: sirve la API y la carpeta vista/.
require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');

const app = express();
const PUERTO = process.env.PUERTO || 3000;

app.use(express.json());
app.use(session({
  secret: process.env.SESION_SECRETO || 'desarrollo',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax' }
}));

// Comprobación rápida de que la API responde
app.get('/api/salud', (req, res) => res.json({ ok: true, data: { estado: 'activo' } }));

app.use('/api', require('./rutas'));

// Vista (archivos de Juan, solo se leen)
app.use(express.static(path.join(__dirname, '..', 'vista')));

// Rutas /api desconocidas
app.use('/api', (req, res) => res.status(404).json({ ok: false, error: 'Ruta no encontrada' }));

// Errores no controlados
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ ok: false, error: 'Error interno del servidor' });
});

require('./almacen/fotos').limpiarAntiguas();
setInterval(() => require('./almacen/fotos').limpiarAntiguas(), 60 * 60 * 1000).unref();

app.listen(PUERTO, () => console.log(`MONFERGRA en http://localhost:${PUERTO}`));
