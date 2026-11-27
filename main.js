const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const { ejecutarEscrutinio } = require('./index');

let controlActivo = null;

function crearVentana() {
  const win = new BrowserWindow({
    width: 780,
    height: 540,
    minWidth: 780,
    minHeight: 540,
    resizable: false,
    maximizable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadFile(path.join(__dirname, 'src', 'ui', 'index.html'));
}

ipcMain.handle('dialogo:seleccionar-mbox', async () => {
  const resultado = await dialog.showOpenDialog({
    title: 'Seleccionar archivo .mbox',
    properties: ['openFile'],
    filters: [
      { name: 'Archivos MBOX', extensions: ['mbox'] },
      { name: 'Todos los archivos', extensions: ['*'] },
    ],
  });

  if (resultado.canceled || resultado.filePaths.length === 0) {
    return null;
  }
  return resultado.filePaths[0];
});

ipcMain.handle('dialogo:seleccionar-carpeta', async () => {
  const resultado = await dialog.showOpenDialog({
    title: 'Seleccionar carpeta de salida',
    properties: ['openDirectory', 'createDirectory'],
  });

  if (resultado.canceled || resultado.filePaths.length === 0) {
    return null;
  }
  return resultado.filePaths[0];
});

ipcMain.handle('escrutinio:iniciar', async (event, { rutaMbox, rutaSalida }) => {
  let pausado = false;
  let detenido = false;
  let msPausadosAcumulados = 0;
  let inicioPausaMs = null;

  controlActivo = {
    pausar: () => {
      if (!pausado && !detenido) {
        pausado = true;
        inicioPausaMs = Date.now();
      }
    },
    reanudar: () => {
      if (pausado && !detenido) {
        pausado = false;
        if (inicioPausaMs !== null) {
          msPausadosAcumulados += Date.now() - inicioPausaMs;
          inicioPausaMs = null;
        }
      }
    },
    detener: () => {
      detenido = true;
      pausado = false;
    },
    esPausado: () => pausado,
    esDetenido: () => detenido,
    getMsPausados: () => {
      const enCurso = pausado && inicioPausaMs !== null ? Date.now() - inicioPausaMs : 0;
      return msPausadosAcumulados + enCurso;
    },
  };

  try {
    const resumen = await ejecutarEscrutinio({
      rutaMbox,
      rutaSalida,
      control: controlActivo,
      onProgreso: (datos) => {
        if (!event.sender.isDestroyed()) {
          event.sender.send('escrutinio:progreso', datos);
        }
      },
    });
    return resumen;
  } finally {
    controlActivo = null;
  }
});

ipcMain.handle('escrutinio:pausar', () => {
  controlActivo?.pausar();
  return true;
});

ipcMain.handle('escrutinio:reanudar', () => {
  controlActivo?.reanudar();
  return true;
});

ipcMain.handle('escrutinio:detener', () => {
  controlActivo?.detener();
  return true;
});

app.whenReady().then(() => {
  crearVentana();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      crearVentana();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});