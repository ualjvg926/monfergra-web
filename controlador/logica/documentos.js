// LÓGICA de los documentos PDF: justificante de pago (tipo «factura») y confirmación de cita
// (tipo «presupuesto»). Solo maqueta: no toca la base de datos ni el disco.
//   justificante({ numero, fechaEmision, pedido, visitante, solicitudes, pago, simulado }) -> Buffer
//   cita({ numero, fechaEmision, solicitud }) -> Buffer
// Los datos de la empresa salen del .env (EMPRESA_*); lo que no esté puesto, no se escribe.
const { Pdf, Maquetador, ANCHO, ALTO, GRIS, AZUL, anchoTexto } = require('./pdf');

const empresa = () => ({
  nombre: process.env.EMPRESA_NOMBRE || 'MONFERGRA S.L.',
  nif: process.env.EMPRESA_NIF || '',
  direccion: process.env.EMPRESA_DIRECCION || '',
  telefono: process.env.EMPRESA_TELEFONO || '',
  correo: process.env.EMPRESA_CORREO || ''
});

// Las fechas llegan de la base como texto 'AAAA-MM-DD HH:mm:ss', sin conversiones de zona horaria
const fechaES = (t) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(t || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
const horaES = (t) => { const m = /[ T](\d{2}):(\d{2})/.exec(String(t || '')); return m ? `${m[1]}:${m[2]}` : ''; };
const euros = (n) => `${Number(n).toFixed(2).replace('.', ',')} €`;

function nuevoDocumento(titulo, subtitulo) {
  const e = empresa();
  const pdf = new Pdf({ titulo, autor: e.nombre });
  const m = new Maquetador(pdf);
  pdf.texto(m.margen, m.y + 20, 'MONFERGRA', { tam: 22, negrita: true, color: AZUL });
  // Datos de la empresa a la derecha, si están en el .env
  const lineas = [e.nombre !== 'MONFERGRA S.L.' || e.nif || e.direccion || e.telefono || e.correo ? e.nombre : '',
    e.nif && `NIF ${e.nif}`, e.direccion, e.telefono && `Tel. ${e.telefono}`, e.correo].filter(Boolean);
  lineas.forEach((l, i) => pdf.texto(ANCHO - m.margen - anchoTexto(l, 8.5), m.y + 10 + i * 11, l, { tam: 8.5, color: GRIS }));
  m.y += Math.max(30, lineas.length * 11 + 6);
  m.regla();
  m.espacio(8);
  m.titulo(titulo);
  if (subtitulo) m.parrafo(subtitulo, { tam: 10.5, color: GRIS });
  m.espacio(10);
  pdf.pie = (p, n, total) => {
    p.linea(m.margen, ALTO - 46, ANCHO - m.margen, ALTO - 46);
    p.texto(m.margen, ALTO - 32, `${e.nombre} · Documento generado automáticamente`, { tam: 8, color: GRIS });
    const texto = `Página ${n} de ${total}`;
    p.texto(ANCHO - m.margen - anchoTexto(texto, 8), ALTO - 32, texto, { tam: 8, color: GRIS });
  };
  return { pdf, m };
}

// Texto de una línea del pedido: qué se reserva y dónde
function concepto(s) {
  const que = s.tipo_solicitud === 'presupuesto' ? 'Reserva de visita técnica' : 'Reserva de socorrista';
  const donde = s.tipo_solicitud === 'presupuesto' ? s.localidad
    : [s.direccion_piscina, s.fecha_inicio && `del ${fechaES(s.fecha_inicio)} al ${fechaES(s.fecha_fin)}`].filter(Boolean).join(', ');
  return [`${que} · ${s.servicio}`, donde, s.oferta && `oferta: ${s.oferta}`].filter(Boolean).join(' · ');
}

function justificante({ numero, fechaEmision, pedido, visitante, solicitudes, pago, simulado }) {
  // «Justificante de pago», no «Factura»: una factura necesita los datos fiscales de la empresa (ver README).
  // El número (FAC-…) se mantiene porque es el que guarda la base de datos.
  const { pdf, m } = nuevoDocumento(`Justificante de pago ${numero}`, `Pedido nº ${pedido.id}`);
  m.par('Fecha de emisión', fechaES(fechaEmision));
  m.par('Pedido', `nº ${pedido.id}`);
  m.par('Operación', pago.numero_operacion);
  m.par('Fecha del pago', [fechaES(pago.fecha), horaES(pago.fecha)].filter(Boolean).join(' '));
  m.espacio(10);
  m.parrafo('Datos del cliente', { tam: 11, negrita: true, color: AZUL });
  m.par('Nombre', visitante.nombre);
  m.par('Domicilio', visitante.direccion);
  m.par('NIF', visitante.nif);
  m.par('Correo', visitante.correo);
  m.espacio(12);
  m.tabla([{ titulo: 'Concepto', ancho: m.ancho - 90 }, { titulo: 'Importe', ancho: 90, alinear: 'der' }],
    solicitudes.map((s) => [concepto(s), euros(s.importe)]));
  // El justificante conserva el importe registrado aunque cambie el estado de las solicitudes.
  const total = pago.importe;
  m.espacio(6);
  m.parrafo(`Total (IVA incluido): ${euros(total)}`, { tam: 13, negrita: true, alinear: 'der' });
  m.espacio(14);
  if (simulado) {
    m.parrafo('Pago simulado (modo de pruebas): este documento no tiene validez fiscal y no se ha hecho ningún cargo real.',
      { tam: 9.5, negrita: true, color: [0.62, 0.35, 0] });
  }
  return pdf.buffer();
}

function cita({ numero, fechaEmision, solicitud: s }) {
  const presupuesto = s.tipo_solicitud === 'presupuesto';
  const { pdf, m } = nuevoDocumento(presupuesto ? 'Confirmación de cita' : 'Confirmación de reserva de socorrista',
    `Solicitud nº ${s.id} · ${s.servicio}`);
  m.par('Documento', numero);
  m.par('Fecha de emisión', fechaES(fechaEmision));
  m.espacio(10);
  m.parrafo('Datos de contacto', { tam: 11, negrita: true, color: AZUL });
  m.par('Nombre', s.visitante_nombre);
  m.par('Correo', s.visitante_correo);
  m.par('Teléfono', s.visitante_telefono);
  m.espacio(12);
  if (presupuesto) {
    m.parrafo('Visita técnica', { tam: 11, negrita: true, color: AZUL });
    m.par('Fecha y hora', [fechaES(s.fecha_hora_visita), horaES(s.fecha_hora_visita) && `a las ${horaES(s.fecha_hora_visita)}`].filter(Boolean).join(' '));
    m.par('Localidad', s.localidad);
    m.par('Descripción', s.descripcion);
  } else {
    m.parrafo('Reserva de socorrista', { tam: 11, negrita: true, color: AZUL });
    m.par('Piscina', s.direccion_piscina);
    m.par('Del', fechaES(s.fecha_inicio));
    m.par('Al', fechaES(s.fecha_fin));
    m.par('Horario', s.horario);
    m.par('Observaciones', s.observaciones);
  }
  m.espacio(14);
  const e = empresa();
  const contacto = [e.telefono && `al ${e.telefono}`, e.correo && `a ${e.correo}`].filter(Boolean).join(' o ');
  m.parrafo(`Si necesitas cambiar la cita, ponte en contacto con MONFERGRA${contacto ? ` ${contacto}` : ''}.`,
    { tam: 9.5, color: GRIS });
  return pdf.buffer();
}

module.exports = { justificante, cita, empresa, fechaES, horaES, euros, concepto };
