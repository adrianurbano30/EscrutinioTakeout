const { esAdjuntoReal } = require('./adjuntos');

const ETIQUETAS = {
  enviado: { texto: 'Enviado', bg: '#e6f4ea', color: '#137333' },
  recibido: { texto: 'Recibido', bg: '#e8f0fe', color: '#1967d2' },
  rebote: { texto: 'Rebote', bg: '#fce8e6', color: '#c5221f' },
  chat: { texto: 'Chat', bg: '#fef7e0', color: '#b06000' },
};

function escaparHtml(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatearFecha(fecha) {
  if (!(fecha instanceof Date) || isNaN(fecha)) {
    return 'Sin fecha';
  }

  return fecha.toLocaleString('es-CO', {
    timeZone: 'America/Bogota',
    dateStyle: 'full',
    timeStyle: 'short',
  });
}

function formatearTamano(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function metaAdjunto(adjunto) {
  const tipo = (adjunto.contentType || '').toLowerCase();
  if (tipo.includes('pdf')) return { ext: 'PDF', color: '#d93025' };
  if (tipo.startsWith('image/')) return { ext: 'IMG', color: '#1e8e3e' };
  if (tipo.includes('zip') || tipo.includes('rar')) return { ext: 'ZIP', color: '#f9ab00' };
  if (tipo.includes('word') || tipo.includes('document')) return { ext: 'DOC', color: '#1a73e8' };
  if (tipo.includes('sheet') || tipo.includes('excel')) return { ext: 'XLS', color: '#188038' };
  if (tipo.includes('presentation')) return { ext: 'PPT', color: '#e37400' };
  return { ext: 'FILE', color: '#5f6368' };
}

function listaDirecciones(campo) {
  const grupos = Array.isArray(campo) ? campo : campo ? [campo] : [];
  return grupos.flatMap((g) => g.value || []);
}

function textoDirecciones(campo) {
  return listaDirecciones(campo)
    .map((d) =>
      d.name
        ? `<strong>${escaparHtml(d.name)}</strong> &lt;${escaparHtml(d.address)}&gt;`
        : escaparHtml(d.address)
    )
    .join(', ');
}

function incrustarImagenes(html, adjuntos) {
  const porCid = new Map();

  for (const a of adjuntos) {
    if (a.cid && a.content) {
      const cidLimpio = a.cid.replace(/^<|>$/g, '');
      porCid.set(cidLimpio, `data:${a.contentType};base64,${a.content.toString('base64')}`);
    }
  }

  return html.replace(/cid:([^"'\s>)]+)/g, (completo, cid) => porCid.get(cid) || completo);
}

function cuerpoHtml(mail) {
  if (mail.html) {
    return incrustarImagenes(mail.html, mail.attachments || []);
  }

  return `<div class="texto-plano">${escaparHtml(mail.text || '(sin contenido)')}</div>`;
}

function generarHtml(mail, tipo, opciones = {}) {
  const adjuntos = (mail.attachments || []).filter(esAdjuntoReal);
  const remitente = listaDirecciones(mail.from)[0];
  const nombreRemitente = remitente?.name || remitente?.address || 'Desconocido';
  const inicial = escaparHtml(nombreRemitente.trim().charAt(0).toUpperCase() || '?');
  const badge = ETIQUETAS[tipo] || { texto: tipo, bg: '#e8eaed', color: '#3c4043' };

  const destinatarios =
    listaDirecciones(mail.to).length +
    listaDirecciones(mail.cc).length +
    listaDirecciones(mail.bcc).length;

  const resumenDestino =
    tipo === 'enviado'
      ? `Enviado a ${destinatarios} destinatario${destinatarios === 1 ? '' : 's'}`
      : 'Para mí';

  const filaCc = listaDirecciones(mail.cc).length
    ? `<tr><th>CC:</th><td>${textoDirecciones(mail.cc)}</td></tr>`
    : '';

  const notaCarpeta = opciones.carpetaAdjuntosNombre
    ? `<p class="ruta-adjuntos">Guardados en la carpeta: <code>${escaparHtml(opciones.carpetaAdjuntosNombre)}/</code></p>`
    : '';

  const bloqueAdjuntos = adjuntos.length
    ? `<section class="adjuntos">
        <h2>Archivos adjuntos (${adjuntos.length})</h2>
        ${notaCarpeta}
        <div class="lista-adjuntos">${adjuntos
          .map((a) => {
            const meta = metaAdjunto(a);
            return `
            <div class="adjunto">
              <span class="icono-adj" style="background:${meta.color}">${meta.ext}</span>
              <div class="info-adjunto">
                <div class="nombre-adjunto">${escaparHtml(a.filename)}</div>
                <div class="tamano-adjunto">${formatearTamano(a.size || 0)}</div>
              </div>
            </div>`;
          })
          .join('')}
        </div>
      </section>`
    : '';

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:">
  <title>${escaparHtml(mail.subject || '(sin asunto)')}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Roboto, Arial, sans-serif;
      color: #202124;
      background: #f8f9fa;
      margin: 0;
      padding: 24px;
      font-size: 14px;
      line-height: 1.5;
    }
    .contenedor {
      max-width: 820px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #dadce0;
      border-radius: 10px;
      padding: 28px 32px;
    }
    .cabecera-asunto {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      border-bottom: 1px solid #eceff1;
      padding-bottom: 16px;
      margin-bottom: 18px;
    }
    h1 {
      font-size: 20px;
      font-weight: 600;
      margin: 0;
      color: #1f1f1f;
      line-height: 1.3;
    }
    .etiqueta {
      font-size: 12px;
      font-weight: 600;
      border-radius: 12px;
      padding: 4px 12px;
      white-space: nowrap;
      background: ${badge.bg};
      color: ${badge.color};
    }
    .remitente-box {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 14px;
    }
    .avatar {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      background: #1a73e8;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      font-weight: 600;
      flex-shrink: 0;
    }
    .remitente-info { flex: 1; min-width: 0; }
    .remitente-nombre { font-weight: 600; font-size: 14px; color: #202124; }
    .remitente-email { color: #5f6368; font-size: 12px; font-weight: 400; }
    .sub { color: #5f6368; font-size: 12px; }
    .fecha {
      color: #5f6368;
      font-size: 12px;
      text-align: right;
      white-space: nowrap;
    }
    .meta-tabla {
      width: 100%;
      background: #f8f9fa;
      border-radius: 6px;
      padding: 10px 14px;
      margin-bottom: 20px;
      font-size: 12px;
      color: #3c4043;
    }
    .meta-tabla table { width: 100%; border-collapse: collapse; }
    .meta-tabla th {
      text-align: left;
      width: 55px;
      color: #5f6368;
      font-weight: 600;
      padding: 2px 8px 2px 0;
      vertical-align: top;
    }
    .meta-tabla td { padding: 2px 0; word-break: break-word; }
    .cuerpo {
      overflow-wrap: anywhere;
      word-break: break-word;
      color: #202124;
    }
    .cuerpo img { max-width: 100% !important; height: auto !important; }
    .cuerpo table { max-width: 100% !important; }
    .texto-plano {
      white-space: pre-wrap;
      font-family: inherit;
      background: #fafafa;
      padding: 14px;
      border-radius: 6px;
      border: 1px solid #f1f3f4;
    }
    .adjuntos {
      margin-top: 24px;
      border-top: 1px solid #dadce0;
      padding-top: 16px;
    }
    .adjuntos h2 {
      font-size: 13px;
      font-weight: 600;
      color: #3c4043;
      margin: 0 0 6px;
    }
    .ruta-adjuntos {
      margin: 0 0 12px;
      font-size: 12px;
      color: #5f6368;
    }
    .ruta-adjuntos code {
      background: #f1f3f4;
      padding: 2px 6px;
      border-radius: 4px;
      color: #202124;
    }
    .lista-adjuntos {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    .adjunto {
      display: flex;
      align-items: center;
      gap: 10px;
      border: 1px solid #dadce0;
      border-radius: 8px;
      padding: 8px 12px;
      background: #f8f9fa;
      max-width: 260px;
    }
    .icono-adj {
      color: #fff;
      font-size: 10px;
      font-weight: 700;
      padding: 6px 8px;
      border-radius: 6px;
      letter-spacing: 0.5px;
      flex-shrink: 0;
    }
    .info-adjunto { min-width: 0; }
    .nombre-adjunto {
      font-size: 12px;
      font-weight: 600;
      color: #202124;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .tamano-adjunto { font-size: 11px; color: #5f6368; }
    @media print {
      body { background: #fff; padding: 0; }
      .contenedor { border: none; padding: 0; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="contenedor">
    <div class="cabecera-asunto">
      <h1>${escaparHtml(mail.subject || '(sin asunto)')}</h1>
      <span class="etiqueta">${badge.texto}</span>
    </div>

    <div class="remitente-box">
      <div class="avatar">${inicial}</div>
      <div class="remitente-info">
        <div class="remitente-nombre">
          ${escaparHtml(nombreRemitente)}
          <span class="remitente-email">&lt;${escaparHtml(remitente?.address || '')}&gt;</span>
        </div>
        <div class="sub">${resumenDestino}</div>
      </div>
      <div class="fecha">${escaparHtml(formatearFecha(mail.date))}</div>
    </div>

    <div class="meta-tabla">
      <table>
        <tr><th>De:</th><td>${textoDirecciones(mail.from)}</td></tr>
        <tr><th>Para:</th><td>${textoDirecciones(mail.to)}</td></tr>
        ${filaCc}
      </table>
    </div>

    <div class="cuerpo">${cuerpoHtml(mail)}</div>
    ${bloqueAdjuntos}
  </div>
</body>
</html>`;
}

module.exports = { generarHtml, escaparHtml };