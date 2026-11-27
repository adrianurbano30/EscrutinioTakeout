const { simpleParser } = require('mailparser');
const { leerCorreos } = require('./src/mbox');
const { clasificar } = require('./src/clasificador');
const { esAdjuntoReal, nombreCarpetaCorreo, guardarAdjuntos } = require('./src/adjuntos');
const { htmlAPdf, cerrarBrowser } = require('./src/pdf');
const { generarHtml } = require('./src/plantilla');
const { construirFilaCorreo, generarReporteExcel } = require('./src/excel');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');

const SALIDA_POR_DEFECTO = 'D:\\Datos\\Salida\\prueba';

const CARPETAS = {
  enviado: 'Enviados',
  recibido: 'Recibidos',
  rebote: 'Rebotes',
};

function dormir(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function eliminarArchivoSeguro(rutaArchivo) {
  if (!rutaArchivo) return;
  try {
    await fs.promises.unlink(rutaArchivo);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.warn(`Aviso: no se pudo eliminar temporal ${rutaArchivo}: ${err.message}`);
    }
  }
}

function crearEstimadorTiempo(totalBytes, inicioMs, getMsPausados) {
  let etaSuavizado = null;

  return function calcular(bytesProcesados) {
    const porcentaje =
      totalBytes > 0
        ? Math.min(99, Math.max(0, Math.round((bytesProcesados / totalBytes) * 100)))
        : 0;

    const tiempoEfectivoMs = Math.max(1, Date.now() - inicioMs - getMsPausados());
    const transcurridoSeg = tiempoEfectivoMs / 1000;

    if (transcurridoSeg < 0.8 || bytesProcesados <= 0 || totalBytes <= bytesProcesados) {
      return { porcentaje, etaSegundos: null };
    }

    const velocidad = bytesProcesados / transcurridoSeg;
    if (velocidad <= 0) {
      return { porcentaje, etaSegundos: etaSuavizado };
    }

    const etaCrudo = Math.max(0, Math.round((totalBytes - bytesProcesados) / velocidad));

    etaSuavizado =
      etaSuavizado === null ? etaCrudo : Math.round(etaSuavizado * 0.7 + etaCrudo * 0.3);

    return { porcentaje, etaSegundos: etaSuavizado };
  };
}

async function ejecutarEscrutinio({
  rutaMbox,
  rutaSalida = SALIDA_POR_DEFECTO,
  limite = null,
  control = null,
  onProgreso = null,
}) {
  if (!rutaMbox) {
    throw new Error('No se proporcionó la ruta del archivo .mbox.');
  }
  if (!rutaSalida) {
    throw new Error('No se proporcionó la carpeta de salida.');
  }

  const getMsPausados =
    typeof control?.getMsPausados === 'function' ? control.getMsPausados : () => 0;
  const esPausado = typeof control?.esPausado === 'function' ? control.esPausado : () => false;
  const esDetenido =
    typeof control?.esDetenido === 'function' ? control.esDetenido : () => false;

  const stats = await fs.promises.stat(rutaMbox);
  const totalBytes = stats.size || 0;
  const inicioMs = Date.now();
  const estimar = crearEstimadorTiempo(totalBytes, inicioMs, getMsPausados);

  let numero = 0;
  let generados = 0;
  let chatsOmitidos = 0;
  let conAdjuntos = 0;
  let totalAdjuntos = 0;
  let errores = 0;
  let bytesProcesados = 0;
  let detenidoPorUsuario = false;
  const registrosExcel = [];

  const notificar = (payload) => {
    if (typeof onProgreso === 'function') {
      onProgreso(payload);
    }
  };

  notificar({
    porcentaje: 0,
    etapa: 'Preparando lectura del archivo .mbox...',
    leidos: 0,
    generados: 0,
    chatsOmitidos: 0,
    errores: 0,
    etaSegundos: null,
  });

  try {
    for await (const texto of leerCorreos(rutaMbox)) {
      if (esDetenido()) {
        detenidoPorUsuario = true;
        break;
      }

      if (esPausado()) {
        const { porcentaje, etaSegundos } = estimar(bytesProcesados);
        notificar({
          porcentaje,
          etapa: `Pausado en correo #${numero}.`,
          leidos: numero,
          generados,
          chatsOmitidos,
          errores,
          etaSegundos,
          pausado: true,
        });

        while (esPausado() && !esDetenido()) {
          await dormir(200);
        }

        if (esDetenido()) {
          detenidoPorUsuario = true;
          break;
        }
      }

      if (limite !== null && generados >= limite) {
        break;
      }

      numero++;
      bytesProcesados += Buffer.byteLength(texto, 'utf8');

      try {
        const mail = await simpleParser(texto);
        const tipo = clasificar(mail);

        if (tipo === 'chat') {
          chatsOmitidos++;
          const { porcentaje, etaSegundos } = estimar(bytesProcesados);
          notificar({
            porcentaje,
            etapa: `Omitiendo chat (correo #${numero})...`,
            leidos: numero,
            generados,
            chatsOmitidos,
            errores,
            etaSegundos,
          });
          continue;
        }

        const carpetaTipo = path.join(rutaSalida, CARPETAS[tipo]);
        await fs.promises.mkdir(carpetaTipo, { recursive: true });

        const nombreBase = nombreCarpetaCorreo(numero, mail);
        const adjuntosReales = (mail.attachments || []).filter(esAdjuntoReal);
        const carpetaAdjuntosNombre = `${nombreBase}_adjuntos`;
        const carpetaAdjuntos = path.join(carpetaTipo, carpetaAdjuntosNombre);

        const html = generarHtml(mail, tipo, {
          nombreBase,
          carpetaAdjuntosNombre: adjuntosReales.length > 0 ? carpetaAdjuntosNombre : null,
        });

        const archivoHtmlTemp = path.join(
          os.tmpdir(),
          `mbox_${process.pid}_${numero}_${crypto.randomUUID()}.html`
        );

        await fs.promises.writeFile(archivoHtmlTemp, html, 'utf8');

        try {
          const archivoPdf = path.join(carpetaTipo, `${nombreBase}.pdf`);
          await htmlAPdf(archivoHtmlTemp, archivoPdf);
        } finally {
          await eliminarArchivoSeguro(archivoHtmlTemp);
        }

        const guardados = await guardarAdjuntos(mail, carpetaAdjuntos);

        if (guardados > 0) {
          conAdjuntos++;
          totalAdjuntos += guardados;
        }

        registrosExcel.push(
          construirFilaCorreo({ numero, mail, tipo, adjuntosReales })
        );

        generados++;

        const { porcentaje, etaSegundos } = estimar(bytesProcesados);

        notificar({
          porcentaje,
          etapa: `Generando PDF correo #${numero} (${CARPETAS[tipo]})`,
          leidos: numero,
          generados,
          chatsOmitidos,
          errores,
          etaSegundos,
        });
      } catch (error) {
        errores++;
        const { porcentaje, etaSegundos } = estimar(bytesProcesados);
        notificar({
          porcentaje,
          etapa: `Error en correo #${numero}: ${error.message}`,
          leidos: numero,
          generados,
          chatsOmitidos,
          errores,
          etaSegundos,
        });
      }
    }
  } finally {
    notificar({
      porcentaje: detenidoPorUsuario ? estimar(bytesProcesados).porcentaje : 99,
      etapa: detenidoPorUsuario
        ? 'Deteniendo proceso y guardando informe parcial en Excel...'
        : 'Cerrando navegador y generando informe Excel...',
      leidos: numero,
      generados,
      chatsOmitidos,
      errores,
      etaSegundos: 0,
    });
    await cerrarBrowser();
  }

  let rutaExcel = null;
  if (registrosExcel.length > 0) {
    rutaExcel = await generarReporteExcel(registrosExcel, rutaSalida);
  }

  const resumen = {
    detenido: detenidoPorUsuario,
    leidos: numero,
    generados,
    chatsOmitidos,
    conAdjuntos,
    totalAdjuntos,
    errores,
    rutaSalida,
    rutaExcel,
  };

  notificar({
    porcentaje: detenidoPorUsuario ? estimar(bytesProcesados).porcentaje : 100,
    etapa: detenidoPorUsuario
      ? 'Proceso detenido por el usuario.'
      : 'Escrutinio completado.',
    leidos: numero,
    generados,
    chatsOmitidos,
    errores,
    etaSegundos: 0,
    detenido: detenidoPorUsuario,
  });

  return resumen;
}

if (require.main === module) {
  const ruta = process.argv[2];
  if (!ruta) {
    console.error('error -> no se proporcionó la ruta del archivo .mbox');
    console.error('Uso: node index.js "ruta/al/takeout.mbox"');
    process.exit(1);
  }

  ejecutarEscrutinio({
    rutaMbox: ruta,
    rutaSalida: SALIDA_POR_DEFECTO,
    limite: null,
    onProgreso: (info) => {
      if (typeof info === 'string') {
        console.log(info);
      } else {
        console.log(`[${info.porcentaje}%] ${info.etapa} (ETA: ${info.etaSegundos ?? '?'}s)`);
      }
    },
  }).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { ejecutarEscrutinio };