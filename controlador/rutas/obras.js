const express = require('express');
const router = express.Router();
const { CARPETA_OBRAS } = require('../almacen/fotos');
router.get('/', require('../controladores/obraControlador').listar);
// Imágenes públicas de las obras (nombres aleatorios; sin listado de carpeta)
router.use('/imagenes', express.static(CARPETA_OBRAS, { index: false, dotfiles: 'deny',
  setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff') }));
module.exports = router;
