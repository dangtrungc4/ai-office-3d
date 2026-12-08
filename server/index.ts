import http from 'node:http';
import { pathToFileURL } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  ApiErrorResponse,
  WsClientMessage,
  WsServerMessage,
} from '../shared/protocol';
import { createApiRouter } from './routes/api';
import { DemoSimulator } from './services/demoSimulator';
import { OfficeStore, type OfficeStoreOptions } from './state/officeStore';

export const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3001',
  'http://127.0.0.1:3001',
] as const;

export const DEFAULT_MAX_WS_CLIENTS = 50;

const IGNORABLE_SOCKET_ERROR_CODES = new Set([
  'ECONNRESET',
  'ECONNABORTED',
  'EPIPE',
  'ERR_STREAM_PREMATURE_CLOSE',
]);

function isIgnorableSocketError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null || !('code' in err)) {
    return false;
  }
  const code = (err as { code?: unknown }).code;
  return typeof code === 'string' && IGNORABLE_SOCKET_ERROR_CODES.has(code);
}

export interface OfficeServerOptions {
  storeOptions?: OfficeStoreOptions;
  allowedOrigins?: string[];
  maxWsClients?: number;
}

export interface OfficeServerInstance {
  app: express.Express;
  httpServer: http.Server;
  wss: WebSocketServer;
  store: OfficeStore;
  demoSimulator: DemoSimulator;
  close: () => Promise<void>;
}

function resolveAllowedOrigins(override?: string[]): Set<string> {
  if (override && override.length > 0) {
    return new Set(override);
  }
  const fromEnv = process.env.ALLOWED_ORIGINS?.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (fromEnv && fromEnv.length > 0) {
    return new Set(fromEnv);
  }
  return new Set(DEFAULT_ALLOWED_ORIGINS);
}

export function createOfficeServer(options: OfficeServerOptions = {}): OfficeServerInstance {
  const startedAt = Date.now();
  const store = new OfficeStore(options.storeOptions);
  const demoSimulator = new DemoSimulator(store);
  const allowedOrigins = resolveAllowedOrigins(options.allowedOrigins);
  const maxWsClients = options.maxWsClients ?? DEFAULT_MAX_WS_CLIENTS;

  const app = express();
  app.disable('x-powered-by');
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow non-browser / same-origin requests without Origin header
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
    }),
  );
  app.use(express.json({ limit: '256kb' }));

  const httpServer = http.createServer(app);
  httpServer.on('clientError', (err, socket) => {
    if (!isIgnorableSocketError(err) && socket.writable) {
      socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
      return;
    }
    if (!socket.destroyed) {
      socket.destroy();
    }
  });

  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: 16 * 1024,
    verifyClient: (info, done) => {
      if (wss.clients.size >= maxWsClients) {
        done(false, 503, 'Too many WebSocket connections');
        return;
      }
      if (info.origin && !allowedOrigins.has(info.origin)) {
        done(false, 403, 'Origin not allowed');
        return;
      }
      done(true);
    },
  });

  wss.on('error', (err) => {
    if (!isIgnorableSocketError(err)) {
      console.warn('[ai-office-3d] WebSocket server error:', err.message);
    }
  });

  wss.on('wsClientError', (err, socket) => {
    if (!isIgnorableSocketError(err)) {
      console.warn('[ai-office-3d] WebSocket upgrade error:', err.message);
    }
    if (!socket.destroyed) {
      socket.destroy();
    }
  });

  app.use(
    '/api',
    createApiRouter({
      store,
      demoSimulator,
      getWsClientsCount: () => wss.clients.size,
      getUptimeSec: () => Math.floor((Date.now() - startedAt) / 1000),
    }),
  );

  // Safe error handler: never leak stack traces
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    void _next;
    const isSyntaxError =
      err instanceof SyntaxError ||
      (typeof err === 'object' &&
        err !== null &&
        'type' in err &&
        (err as { type?: string }).type === 'entity.parse.failed');

    const status = isSyntaxError ? 400 : 500;
    const payload: ApiErrorResponse = {
      ok: false,
      error: isSyntaxError ? 'Invalid JSON payload' : 'Internal server error',
    };
    res.status(status).json(payload);
  });

  function sendWsMessage(socket: WebSocket, message: WsServerMessage): void {
    if (socket.readyState !== WebSocket.OPEN) {
      return;
    }
    try {
      socket.send(JSON.stringify(message));
    } catch {
      // Ignore write errors on closing sockets
    }
  }

  function broadcast(message: WsServerMessage): void {
    const serialized = JSON.stringify(message);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(serialized);
        } catch {
          // Ignore write errors on closing sockets
        }
      }
    }
  }

  const unsubscribe = store.subscribe((notification) => {
    if (notification.type === 'event') {
      broadcast({
        type: 'event',
        payload: {
          event: notification.event,
          state: notification.state,
        },
      });
    } else {
      broadcast({
        type: 'snapshot',
        payload: notification.state,
      });
    }
  });

  wss.on('connection', (socket) => {
    socket.on('error', (err) => {
      if (!isIgnorableSocketError(err)) {
        console.warn('[ai-office-3d] WebSocket client error:', err.message);
      }
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.terminate();
      }
      store.setConnectedClients(wss.clients.size);
    });

    store.setConnectedClients(wss.clients.size);
    sendWsMessage(socket, {
      type: 'snapshot',
      payload: store.getSnapshot(),
    });

    socket.on('message', (rawData) => {
      let parsed: WsClientMessage;
      try {
        const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
        parsed = JSON.parse(text) as WsClientMessage;
      } catch {
        return;
      }

      if (!parsed || typeof parsed !== 'object') return;

      if (parsed.type === 'ping') {
        sendWsMessage(socket, {
          type: 'pong',
          payload: { serverTime: new Date().toISOString() },
        });
      } else if (parsed.type === 'request_snapshot') {
        sendWsMessage(socket, {
          type: 'snapshot',
          payload: store.getSnapshot(),
        });
      }
    });

    socket.on('close', () => {
      store.setConnectedClients(wss.clients.size);
    });
  });

  async function close(): Promise<void> {
    unsubscribe();
    demoSimulator.destroy();
    store.destroy();

    for (const client of wss.clients) {
      client.terminate();
    }

    await new Promise<void>((resolve) => {
      wss.close(() => resolve());
    });

    if (httpServer.listening) {
      await new Promise<void>((resolve, reject) => {
        httpServer.close((err) => (err ? reject(err) : resolve()));
      });
    }
  }

  return { app, httpServer, wss, store, demoSimulator, close };
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  const PORT = Number(process.env.PORT ?? 3001);
  const HOST = process.env.HOST ?? '127.0.0.1';
  const instance = createOfficeServer();

  instance.httpServer.listen(PORT, HOST, () => {
    console.log(`[ai-office-3d] Telemetry server listening on http://${HOST}:${PORT}`);
  });
}
