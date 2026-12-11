import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { SERVER_CONFIG } from './config.js';
import { GameServer } from './GameServer.js';
import { ContentRegistry } from './public/data/registry.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = __dirname;

function getLanUrls(port) {
  const nets = os.networkInterfaces();
  const urls = [];
  for (const entries of Object.values(nets)) {
    for (const net of entries || []) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${port}`);
      }
    }
  }
  return urls;
}

export function createAppServer({ registry = new ContentRegistry() } = {}) {
  const app = express();
  const httpServer = http.createServer(app);

  // Localmente serve public/; na Vercel os arquivos de public/ são servidos direto pela CDN
  app.use(express.static(path.join(ROOT_DIR, 'public')));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', uptime: process.uptime() });
  });

  app.use((err, _req, res, _next) => {
    console.error('[HTTP Error]', err);
    res.status(500).json({ error: 'Erro interno do servidor.' });
  });

  const io = new SocketIOServer(httpServer, {
    cors: { origin: '*' },
    transports: ['websocket', 'polling'],
    pingInterval: 10000,
    pingTimeout: 8000
  });

  io.engine.on('connection_error', (err) => {
    console.warn('[Engine.IO Connection Error]', err.code, err.message);
  });

  const gameServer = new GameServer(io, { registry });
  gameServer.start();

  return { app, httpServer, io, gameServer };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === __filename;
const isTestRun =
  process.env.NODE_ENV === 'test' || process.execArgv.includes('--test');

let exportedServer = null;

if (!isTestRun) {
  const { httpServer, gameServer, io } = createAppServer();
  exportedServer = httpServer;

  if (isDirectRun && !process.env.VERCEL) {
    httpServer.listen(SERVER_CONFIG.port, '0.0.0.0', () => {
      console.log('\n=== Micro-Jardim 3D iniciado ===');
      console.log(`Local (seu PC): http://localhost:${SERVER_CONFIG.port}`);
      const lanUrls = getLanUrls(SERVER_CONFIG.port);
      if (lanUrls.length > 0) {
        console.log('Rede local (LAN / Wi-Fi):');
        for (const url of lanUrls) {
          console.log(`  - ${url}`);
        }
      }
      console.log('================================\n');
    });

    const shutdown = () => {
      gameServer.stop();
      io.close();
      httpServer.close(() => process.exit(0));
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  }
}

export default exportedServer;
