import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { generateAndroidApkZipBytes } from './src/utils/androidProjectGenerator.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = 3000;

  app.get('/api/apk-zip', async (req, res) => {
    try {
      const appName =
        typeof req.query.appName === 'string' && req.query.appName.trim()
          ? req.query.appName.trim().slice(0, 80)
          : 'Control de Combustible';
      const packageId =
        typeof req.query.packageId === 'string' && req.query.packageId.trim()
          ? req.query.packageId.trim().slice(0, 100)
          : 'com.empresa.combustible';
      const webAppUrl =
        typeof req.query.webAppUrl === 'string' && req.query.webAppUrl.trim().startsWith('https://')
          ? req.query.webAppUrl.trim().slice(0, 500)
          : 'https://script.google.com/macros/s/AKfycbxDwXlZkoWLXNFqHqRzz2XdxN_7449lq0E4To3NlSKO3bRH62U2Thn5cvoaWBwElngueQ/exec';
      const primaryColor =
        typeof req.query.primaryColor === 'string' ? req.query.primaryColor : '#164e55';
      const accentColor =
        typeof req.query.accentColor === 'string' ? req.query.accentColor : '#f57c00';

      const bytes = await generateAndroidApkZipBytes({
        appName,
        packageId,
        webAppUrl,
        primaryColor,
        accentColor,
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="control-combustible-apk.zip"'
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(Buffer.from(bytes));
    } catch {
      res.status(500).json({ error: 'No se pudo generar el paquete ZIP.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
