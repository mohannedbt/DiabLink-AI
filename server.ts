import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import {createServer as createViteServer} from 'vite';
import {createApiApp} from './server/app.ts';
import {ensureAdmin} from './server/bootstrap.ts';
import {flushSync} from './server/db.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

async function start() {
  ensureAdmin();
  const app = createApiApp();

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({server: {middlewareMode: true}, appType: 'spa'});
    app.use(vite.middlewares);
  } else {
    const dist = path.join(__dirname, 'dist');
    app.use(express.static(dist));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.listen(PORT, '0.0.0.0', () => console.log(`DiabLink AI → http://localhost:${PORT}`));
  for (const sig of ['SIGINT', 'SIGTERM'] as const)
    process.on(sig, () => {
      flushSync();
      process.exit(0);
    });
}

start().catch((e) => {
  console.error('Failed to start:', e);
  process.exit(1);
});
