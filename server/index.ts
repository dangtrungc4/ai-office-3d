import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import {
  createInitialSnapshot,
  type ApiHealthResponse,
  type WsServerMessage,
} from '../shared/protocol';

const PORT = Number(process.env.PORT ?? 3001);
const startedAt = Date.now();

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

app.get('/api/health', (_req, res) => {
  const payload: ApiHealthResponse = {
    ok: true,
    service: 'ai-office-3d-server',
    version: '0.1.0',
    uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
    wsClients: wss.clients.size,
  };
  res.json(payload);
});

app.get('/api/state', (_req, res) => {
  res.json(createInitialSnapshot());
});

wss.on('connection', (socket) => {
  const message: WsServerMessage = {
    type: 'snapshot',
    payload: {
      ...createInitialSnapshot(),
      connectedClients: wss.clients.size,
    },
  };
  socket.send(JSON.stringify(message));
});

server.listen(PORT, () => {
  console.log(`[ai-office-3d] Server scaffold listening on http://localhost:${PORT}`);
});
