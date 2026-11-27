const ExcelJS = require('exceljs');
const path = require('path');

const ETIQUETA_TIPO = {
  enviado: 'Enviados',
  recibido: 'Recibidos',
  rebote: 'Rebotes',
  chat: 'Chats',
};

function formatearDireccion(addrObj) {
  if (!addrObj || !Array.isArray(addrObj.value) || addrObj.value.length === 0) {
    return '';
  }
  return addrObj.value
    .map((item) => (item.name ? `${item.name} <${item.address}>` : item.address))
    .filter(Boolean)
    .join(', ');
}

function formatearAdjuntos(adjuntosReales = []) {
  if (!Array.isArray(adjuntosReales) || adjuntosReales.length === 0) {
    return '';
  }
  return adjuntosReales
    .map((adj, idx) => adj.filename || `adjunto_${idx + 1}`)
    .filter(Boolean)
    .join(', ');
}

function construirFilaCorreo({ numero, mail, tipo, adjuntosReales = [] }) {
  const fecha =
    mail.date instanceof Date && !Number.isNaN(mail.date.getTime())
      ? mail.date.toISOString().replace('T', ' ').slice(0, 19)
      : '';

  return {
    numero,
    fecha,
    de: formatearDireccion(mail.from),
    para: formatearDireccion(mail.to),
    asunto: mail.subject || '(Sin asunto)',
    tipo: ETIQUETA_TIPO[tipo] || tipo,
    adjuntos: formatearAdjuntos(adjuntosReales),
  };
}

async function generarReporteExcel(filas, rutaSalida) {
  const workbook = new ExcelJS.Workbook();
  const hoja = workbook.addWorksheet('Escrutinio');

  hoja.columns = [
    { header: 'N°', key: 'numero', width: 8 },
    { header: 'Fecha', key: 'fecha', width: 22 },
    { header: 'De', key: 'de', width: 35 },
    { header: 'Para', key: 'para', width: 35 },
    { header: 'Asunto', key: 'asunto', width: 50 },
    { header: 'Tipo', key: 'tipo', width: 15 },
    { header: 'Adjuntos', key: 'adjuntos', width: 45 },
  ];

  hoja.getRow(1).font = { bold: true };
  hoja.views = [{ state: 'frozen', ySplit: 1 }];

  for (const fila of filas) {
    hoja.addRow(fila);
  }

  const archivoExcel = path.join(rutaSalida, 'reporte_escrutinio.xlsx');
  await workbook.xlsx.writeFile(archivoExcel);
  return archivoExcel;
}

module.exports = {
  construirFilaCorreo,
  generarReporteExcel,
};