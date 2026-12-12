// Escritor de PDF mínimo y sin dependencias: páginas A4 con texto (Helvetica), líneas y rectángulos.
// Los PDF son los justificantes y las confirmaciones de cita; no hace falta nada más.
//   const pdf = new Pdf({ titulo });  pdf.texto(x, y, 'Hola', { tam, negrita, color });  pdf.buffer() -> Buffer
//   Coordenadas en puntos desde la esquina SUPERIOR izquierda (A4: 595 x 842).
//   Texto en WinAnsi (cp1252): vale para el español; un carácter que no esté ahí se escribe como «?».
//   Maquetador lleva el cursor vertical, ajusta líneas largas y pasa de página.
const ANCHO = 595.28, ALTO = 841.89;

// Anchos de los caracteres 32..255 (milésimas de punto), de las métricas estándar de Helvetica
const ANCHOS = {
  normal: [
  278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,
  556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,
  667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,
  556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,
  556,556,222,556,333,1000,556,556,333,1000,667,333,1000,556,611,556,556,222,222,333,333,350,556,1000,
  333,1000,500,333,944,556,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,
  400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,
  667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,
  556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,
  611,556,556,556,556,500,556,500
  ],
  negrita: [
  278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,
  556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,
  667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,
  611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,
  556,611,278,556,500,1000,556,556,333,1000,667,333,1000,611,611,611,611,278,278,500,500,350,556,1000,
  333,1000,556,333,944,611,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,
  400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,
  667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,
  556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,
  611,611,611,611,611,556,611,556
  ]
};

// Caracteres de cp1252 que no están en Latin-1
const EXTRA = new Map([
  [0x20ac, 0x80], [0x201a, 0x82], [0x0192, 0x83], [0x201e, 0x84], [0x2026, 0x85], [0x2020, 0x86], [0x2021, 0x87],
  [0x02c6, 0x88], [0x2030, 0x89], [0x0160, 0x8a], [0x2039, 0x8b], [0x0152, 0x8c], [0x017d, 0x8e], [0x2018, 0x91],
  [0x2019, 0x92], [0x201c, 0x93], [0x201d, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97], [0x02dc, 0x98],
  [0x2122, 0x99], [0x0161, 0x9a], [0x203a, 0x9b], [0x0153, 0x9c], [0x017e, 0x9e], [0x0178, 0x9f]
]);

// Texto -> bytes cp1252 (los caracteres de control se escriben como espacio)
function bytes(texto) {
  return Buffer.from([...String(texto)].map((ch) => {
    const p = ch.codePointAt(0);
    if (p < 32) return 32;
    if (p < 0x80 || (p >= 0xa0 && p <= 0xff)) return p;
    return EXTRA.get(p) ?? 0x3f;
  }));
}

function anchoTexto(texto, tam, negrita = false) {
  const tabla = negrita ? ANCHOS.negrita : ANCHOS.normal;
  let suma = 0;
  for (const b of bytes(texto)) suma += tabla[b - 32];
  return (suma * tam) / 1000;
}

const num = (n) => String(Math.round(n * 100) / 100);
const rgb = (c) => c.map(num).join(' ');
const utf16 = (texto) => 'feff' + Buffer.from(String(texto), 'utf16le').swap16().toString('hex');

class Pdf {
  constructor({ titulo = '', autor = '' } = {}) {
    this.meta = { titulo, autor };
    this.paginas = [];
    this.pie = null; // (pdf, numeroDePagina, totalDePaginas) -> dibuja el pie de cada página
    this.pagina();
  }

  pagina() {
    this.actual = [];
    this.paginas.push(this.actual);
    return this;
  }

  // y = línea base del texto
  texto(x, y, cadena, { tam = 10, negrita = false, color = [0.11, 0.14, 0.17] } = {}) {
    this.actual.push(`BT ${rgb(color)} rg /${negrita ? 'F2' : 'F1'} ${num(tam)} Tf 1 0 0 1 ${num(x)} ${num(ALTO - y)} Tm <${bytes(cadena).toString('hex')}> Tj ET`);
  }

  linea(x1, y1, x2, y2, { grosor = 0.6, color = [0.74, 0.78, 0.82] } = {}) {
    this.actual.push(`${rgb(color)} RG ${num(grosor)} w ${num(x1)} ${num(ALTO - y1)} m ${num(x2)} ${num(ALTO - y2)} l S`);
  }

  rect(x, y, ancho, alto, { relleno = null, borde = null, grosor = 0.6 } = {}) {
    if (!relleno && !borde) return;
    const colores = `${relleno ? `${rgb(relleno)} rg ` : ''}${borde ? `${rgb(borde)} RG ${num(grosor)} w ` : ''}`;
    this.actual.push(`${colores}${num(x)} ${num(ALTO - y - alto)} ${num(ancho)} ${num(alto)} re ${relleno && borde ? 'B' : relleno ? 'f' : 'S'}`);
  }

  buffer() {
    const total = this.paginas.length;
    if (this.pie) this.paginas.forEach((p, i) => { this.actual = p; this.pie(this, i + 1, total); });
    const cuerpos = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      `<< /Type /Pages /Kids [${this.paginas.map((_, i) => `${6 + 2 * i} 0 R`).join(' ')}] /Count ${total} >>`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      `<< /Title <${utf16(this.meta.titulo)}> /Author <${utf16(this.meta.autor)}> /Producer <${utf16('MONFERGRA')}> >>`
    ].map((c) => Buffer.from(c, 'latin1'));
    for (const ops of this.paginas) {
      const flujo = Buffer.from(ops.join('\n'), 'latin1');
      cuerpos.push(Buffer.from(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ANCHO} ${ALTO}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cuerpos.length + 2} 0 R >>`, 'latin1'));
      cuerpos.push(Buffer.concat([Buffer.from(`<< /Length ${flujo.length} >>\nstream\n`, 'latin1'), flujo,
        Buffer.from('\nendstream', 'latin1')]));
    }
    const partes = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')];
    const posiciones = [];
    let largo = partes[0].length;
    cuerpos.forEach((c, i) => {
      posiciones.push(largo);
      const objeto = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`, 'latin1'), c, Buffer.from('\nendobj\n', 'latin1')]);
      partes.push(objeto);
      largo += objeto.length;
    });
    const xref = `xref\n0 ${cuerpos.length + 1}\n0000000000 65535 f \n` +
      posiciones.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('');
    partes.push(Buffer.from(`${xref}trailer\n<< /Size ${cuerpos.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${largo}\n%%EOF\n`, 'latin1'));
    return Buffer.concat(partes);
  }
}

const GRIS = [0.36, 0.41, 0.45], AZUL = [0.06, 0.24, 0.37], CLARO = [0.93, 0.95, 0.97];

class Maquetador {
  constructor(pdf, { margen = 50, arriba = 50, abajo = 62 } = {}) {
    this.pdf = pdf;
    this.margen = margen;
    this.arriba = arriba;
    this.abajo = abajo;
    this.ancho = ANCHO - 2 * margen;
    this.y = arriba;
  }

  // Si no caben `alto` puntos en lo que queda de página, pasa a la siguiente
  asegurar(alto) {
    if (this.y + alto <= ALTO - this.abajo) return false;
    this.pdf.pagina();
    this.y = this.arriba;
    return true;
  }

  espacio(alto) { this.y += alto; }

  // Parte el texto en líneas que caben en `ancho` (por palabras; una palabra más larga se corta)
  lineas(texto, ancho, tam, negrita) {
    const salida = [];
    for (const parrafo of String(texto).split('\n')) {
      let actual = '';
      for (const palabra of parrafo.split(/\s+/).filter(Boolean)) {
        const prueba = actual ? `${actual} ${palabra}` : palabra;
        if (anchoTexto(prueba, tam, negrita) <= ancho) { actual = prueba; continue; }
        if (actual) salida.push(actual);
        actual = '';
        // La palabra no cabe en una línea: se corta en trozos sumando el ancho letra a letra, en una sola pasada
        // (antes se probaba trozo a trozo y una palabra de miles de letras paraba el servidor casi un segundo)
        let trozo = '', unidades = 0; // ancho del trozo en milésimas del tamaño de letra, como anchoTexto
        for (const letra of palabra) {
          const u = anchoTexto(letra, 1000, negrita);
          if (trozo && ((unidades + u) * tam) / 1000 > ancho) { salida.push(trozo); trozo = ''; unidades = 0; }
          trozo += letra;
          unidades += u;
        }
        actual = trozo;
      }
      salida.push(actual);
    }
    return salida;
  }

  parrafo(texto, { tam = 10, negrita = false, color, alinear = 'izq', x = this.margen, ancho = this.ancho, interlineado = 1.4 } = {}) {
    const alto = tam * interlineado;
    for (const linea of this.lineas(texto, ancho, tam, negrita)) {
      this.asegurar(alto);
      const w = anchoTexto(linea, tam, negrita);
      const xl = alinear === 'der' ? x + ancho - w : alinear === 'centro' ? x + (ancho - w) / 2 : x;
      if (linea) this.pdf.texto(xl, this.y + tam, linea, { tam, negrita, color });
      this.y += alto;
    }
  }

  titulo(texto, tam = 18) {
    this.parrafo(texto, { tam, negrita: true, color: AZUL, interlineado: 1.3 });
  }

  // Línea horizontal de margen a margen
  regla() {
    this.pdf.linea(this.margen, this.y, this.margen + this.ancho, this.y);
    this.y += 6;
  }

  // «Etiqueta   valor»: la etiqueta en gris y negrita; el valor puede ocupar varias líneas
  par(etiqueta, valor, { anchoEtiqueta = 112, tam = 10 } = {}) {
    if (valor === undefined || valor === null || valor === '') return;
    const lineas = this.lineas(valor, this.ancho - anchoEtiqueta, tam, false);
    const alto = tam * 1.4;
    this.asegurar(alto);
    this.pdf.texto(this.margen, this.y + tam, etiqueta, { tam, negrita: true, color: GRIS });
    for (const linea of lineas) {
      this.asegurar(alto);
      if (linea) this.pdf.texto(this.margen + anchoEtiqueta, this.y + tam, linea, { tam });
      this.y += alto;
    }
  }

  // columnas: [{ titulo, ancho, alinear }]; filas: [[texto, ...]]. Repite la cabecera al cambiar de página.
  tabla(columnas, filas, { tam = 9.5 } = {}) {
    const relleno = 5, alto = tam * 1.4;
    const cabecera = () => {
      this.asegurar(alto + 2 * relleno);
      this.pdf.rect(this.margen, this.y, this.ancho, alto + 2 * relleno, { relleno: CLARO });
      let x = this.margen;
      for (const c of columnas) {
        const w = anchoTexto(c.titulo, tam, true);
        this.pdf.texto(c.alinear === 'der' ? x + c.ancho - relleno - w : x + relleno, this.y + relleno + tam, c.titulo, { tam, negrita: true, color: GRIS });
        x += c.ancho;
      }
      this.y += alto + 2 * relleno;
    };
    cabecera();
    for (const fila of filas) {
      const celdas = fila.map((t, i) => this.lineas(t, columnas[i].ancho - 2 * relleno, tam, false));
      const altura = Math.max(...celdas.map((l) => l.length)) * alto + 2 * relleno;
      if (this.asegurar(altura)) cabecera();
      let x = this.margen;
      celdas.forEach((lineas, i) => {
        lineas.forEach((linea, k) => {
          const w = anchoTexto(linea, tam);
          const xl = columnas[i].alinear === 'der' ? x + columnas[i].ancho - relleno - w : x + relleno;
          if (linea) this.pdf.texto(xl, this.y + relleno + tam + k * alto, linea, { tam });
        });
        x += columnas[i].ancho;
      });
      this.y += altura;
      this.pdf.linea(this.margen, this.y, this.margen + this.ancho, this.y);
    }
  }
}

module.exports = { Pdf, Maquetador, anchoTexto, ANCHO, ALTO, GRIS, AZUL, CLARO };
