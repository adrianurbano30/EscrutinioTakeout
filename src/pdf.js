const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

let browserPromise = null;

function detectarNavegadorLocal() {
  const rutas = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  return rutas.find((r) => fs.existsSync(r));
}

async function obtenerBrowser() {
  if (!browserPromise) {
    const executablePath = detectarNavegadorLocal();
    browserPromise = puppeteer.launch({
      headless: true,
      ...(executablePath ? { executablePath } : {}),
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
      ],
    });
  }
  return browserPromise;
}

async function htmlAPdf(htmlPath, pdfPath) {
  const browser = await obtenerBrowser();
  const page = await browser.newPage();

  try {
    const abs = path.resolve(htmlPath);
    const fileUrl = 'file:///' + abs.replace(/\\/g, '/');
    await page.goto(fileUrl, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });

    await page.pdf({
      path: pdfPath,
      format: 'A4',
      printBackground: true,
      margin: {
        top: '12mm',
        right: '12mm',
        bottom: '12mm',
        left: '12mm',
      },
      preferCSSPageSize: true,
    });
  } finally {
    await page.close();
  }
}

async function cerrarBrowser() {
  if (browserPromise) {
    const browser = await browserPromise;
    await browser.close();
    browserPromise = null;
  }
}

module.exports = { htmlAPdf, cerrarBrowser };