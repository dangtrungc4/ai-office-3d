import { execFile } from 'node:child_process';
import net from 'node:net';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type {
  ApiHealthResponse,
  ApiHooksResponse,
  ApiStateResponse,
  ApiStepResponse,
  OfficeStateSnapshot,
  WsServerMessage,
} from '../../shared/protocol';
import { createOfficeServer, type OfficeServerInstance } from '../../server/index';

const execFileAsync = promisify(execFile);

async function startTestServer(maxWsClients?: number): Promise<{
  instance: OfficeServerInstance;
  baseUrl: string;
  wsUrl: string;
}> {
  const instance = createOfficeServer({
    storeOptions: { startDecayTimer: false },
    maxWsClients,
  });
  await new Promise<void>((resolve) => {
    instance.httpServer.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = instance.httpServer.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind ephemeral port');
  }
  return {
    instance,
    baseUrl: `http://127.0.0.1:${addr.port}`,
    wsUrl: `ws://127.0.0.1:${addr.port}/ws`,
  };
}

describe('Telemetry REST API, WebSocket, and hook-bridge', () => {
  let serverInstance: OfficeServerInstance | null = null;

  afterEach(async () => {
    if (serverInstance) {
      await serverInstance.close();
      serverInstance = null;
    }
  });

  it('serves all 7 REST endpoints and validates invalid payloads safely', async () => {
    const { instance, baseUrl } = await startTestServer();
    serverInstance = instance;

    // 1. GET /api/health
    const healthRes = await fetch(`${baseUrl}/api/health`);
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as ApiHealthResponse;
    expect(healthJson.ok).toBe(true);
    expect(healthJson.service).toBe('ai-office-3d-server');

    // 2. GET /api/state
    const stateRes = await fetch(`${baseUrl}/api/state`);
    expect(stateRes.status).toBe(200);
    const stateJson = (await stateRes.json()) as OfficeStateSnapshot;
    expect(stateJson.mode).toBe('live');

    // 3. POST /api/hooks (valid)
    const hookRes = await fetch(`${baseUrl}/api/hooks`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        hookEventName: 'PreToolUse',
        conversationId: 'conv_api_test',
        toolCall: { name: 'edit_file', args: { Path: 'server/routes/api.ts' } },
      }),
    });
    expect(hookRes.status).toBe(200);
    const hookJson = (await hookRes.json()) as ApiHooksResponse;
    expect(hookJson.ok).toBe(true);
    expect(hookJson.event.roomId).toBe('backend');

    // 3b. POST /api/hooks (invalid hookEventName & malformed JSON)
    const invalidHookRes = await fetch(`${baseUrl}/api/hooks`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ hookEventName: 'UnknownEvent' }),
    });
    expect(invalidHookRes.status).toBe(400);

    const malformedRes = await fetch(`${baseUrl}/api/hooks`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{invalid-json',
    });
    expect(malformedRes.status).toBe(400);
    const malformedBody = (await malformedRes.json()) as { ok: boolean; error: string };
    expect(malformedBody.ok).toBe(false);
    expect(malformedBody.error).toBe('Invalid JSON payload');

    // 4. POST /api/demo/start
    const demoStartRes = await fetch(`${baseUrl}/api/demo/start`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ scenarioId: 'bugfix-hotfix', intervalMs: 5000 }),
    });
    expect(demoStartRes.status).toBe(200);
    const demoStartJson = (await demoStartRes.json()) as ApiStateResponse;
    expect(demoStartJson.state.demo.running).toBe(true);

    // 5. POST /api/demo/stop
    const demoStopRes = await fetch(`${baseUrl}/api/demo/stop`, { method: 'POST' });
    expect(demoStopRes.status).toBe(200);
    const demoStopJson = (await demoStopRes.json()) as ApiStateResponse;
    expect(demoStopJson.state.demo.running).toBe(false);

    // 6. POST /api/demo/step
    const stepRes = await fetch(`${baseUrl}/api/demo/step`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ scenarioId: 'security-audit' }),
    });
    expect(stepRes.status).toBe(200);
    const stepJson = (await stepRes.json()) as ApiStepResponse;
    expect(stepJson.ok).toBe(true);
    expect(stepJson.event.source).toBe('demo');

    // 7. POST /api/reset
    const resetRes = await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
    expect(resetRes.status).toBe(200);
    const resetJson = (await resetRes.json()) as ApiStateResponse;
    expect(resetJson.state.kpis.totalEvents).toBe(0);
  });

  it('broadcasts snapshot, event, and pong over WebSocket /ws', async () => {
    const { instance, baseUrl, wsUrl } = await startTestServer();
    serverInstance = instance;

    const messages: WsServerMessage[] = [];
    const ws = new WebSocket(wsUrl);

    const waitForMessage = (
      predicate: (msg: WsServerMessage) => boolean,
      timeoutMs = 1500,
    ): Promise<WsServerMessage> =>
      new Promise((resolve, reject) => {
        const existing = messages.find(predicate);
        if (existing) {
          resolve(existing);
          return;
        }
        const timer = setTimeout(() => {
          reject(new Error('Timed out waiting for WebSocket message'));
        }, timeoutMs);
        const onMsg = (data: WebSocket.RawData) => {
          const parsed = JSON.parse(data.toString('utf8')) as WsServerMessage;
          if (predicate(parsed)) {
            clearTimeout(timer);
            ws.off('message', onMsg);
            resolve(parsed);
          }
        };
        ws.on('message', onMsg);
      });

    ws.on('message', (data) => {
      messages.push(JSON.parse(data.toString('utf8')) as WsServerMessage);
    });

    await new Promise<void>((resolve, reject) => {
      ws.once('open', () => resolve());
      ws.once('error', reject);
    });

    const initialSnap = await waitForMessage((m) => m.type === 'snapshot');
    expect(initialSnap.type).toBe('snapshot');

    // Send ping -> expect pong
    ws.send(JSON.stringify({ type: 'ping' }));
    const pongMsg = await waitForMessage((m) => m.type === 'pong');
    expect(pongMsg.type).toBe('pong');

    // Trigger hook -> expect event broadcast
    await fetch(`${baseUrl}/api/hooks`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        hookEventName: 'PreToolUse',
        roomHint: 'qa-tester',
        toolCall: { name: 'run_command', args: { CommandLine: 'npx vitest run' } },
      }),
    });

    const eventMsg = await waitForMessage((m) => m.type === 'event');
    expect(eventMsg.type).toBe('event');
    if (eventMsg.type === 'event') {
      expect(eventMsg.payload.event.roomId).toBe('qa-tester');
    }

    ws.close();
  });

  it('hook-bridge.mjs fails open when server is unreachable and forwards when online', async () => {
    // Offline fail-open test (closed port)
    const runBridge = (stdinJson: string, hookUrl: string, argEvent?: string) =>
      new Promise<{ stdout: string; code: number | null }>((resolve, reject) => {
        const args = ['scripts/hook-bridge.mjs', ...(argEvent ? [argEvent] : [])];
        const child = execFile(
          process.execPath,
          args,
          {
            env: { ...process.env, AI_OFFICE_HOOK_URL: hookUrl },
            timeout: 3000,
          },
          (err, stdout) => {
            if (err && typeof err.code === 'number' && err.code !== 0) {
              reject(err);
              return;
            }
            resolve({ stdout: stdout.trim(), code: child.exitCode });
          },
        );
        child.stdin?.end(stdinJson);
      });

    const offlinePre = await runBridge(
      JSON.stringify({ hookEventName: 'PreToolUse', toolCall: { name: 'read_file' } }),
      'http://127.0.0.1:1/api/hooks',
    );
    expect(offlinePre.code).toBe(0);
    expect(JSON.parse(offlinePre.stdout)).toEqual({ decision: 'allow' });

    const offlinePost = await runBridge(
      JSON.stringify({ hookEventName: 'PostToolUse' }),
      'http://127.0.0.1:1/api/hooks',
    );
    expect(offlinePost.code).toBe(0);
    expect(JSON.parse(offlinePost.stdout)).toEqual({});

    // Online forwarding test
    const { instance, baseUrl } = await startTestServer();
    serverInstance = instance;

    const onlineRes = await runBridge(
      JSON.stringify({
        hookEventName: 'PreToolUse',
        conversationId: 'conv_bridge',
        toolCall: { name: 'edit_file', args: { Path: 'server/index.ts' } },
      }),
      `${baseUrl}/api/hooks`,
    );
    expect(onlineRes.code).toBe(0);
    expect(JSON.parse(onlineRes.stdout)).toEqual({ decision: 'allow' });

    const snap = instance.store.getSnapshot();
    expect(snap.kpis.totalEvents).toBe(1);
    expect(snap.rooms.backend.status).toBe('working');
  });

  it('enforces CORS, WebSocket origin (CSWSH), max WS clients, and /api/hooks validation', async () => {
    const { instance, baseUrl, wsUrl } = await startTestServer(1);
    serverInstance = instance;

    // CORS allowed vs disallowed origin
    const allowedCors = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'http://localhost:5173' },
    });
    expect(allowedCors.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');

    const blockedCors = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil.example' },
    });
    expect(blockedCors.headers.get('access-control-allow-origin')).toBeNull();

    // /api/hooks validation: oversized conversationId & forced source='hook'
    const tooLongRes = await fetch(`${baseUrl}/api/hooks`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        hookEventName: 'PreToolUse',
        conversationId: 'x'.repeat(200),
      }),
    });
    expect(tooLongRes.status).toBe(400);

    const spoofSourceRes = await fetch(`${baseUrl}/api/hooks`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        hookEventName: 'PreToolUse',
        source: 'demo',
        roomHint: 'backend',
      }),
    });
    expect(spoofSourceRes.status).toBe(200);
    const spoofJson = (await spoofSourceRes.json()) as ApiHooksResponse;
    expect(spoofJson.event.source).toBe('hook');

    // WebSocket CSWSH: reject untrusted Origin
    await expect(
      new Promise<void>((resolve, reject) => {
        const evilWs = new WebSocket(wsUrl, { origin: 'https://evil.example' });
        evilWs.once('open', () => {
          evilWs.close();
          resolve();
        });
        evilWs.once('error', reject);
      }),
    ).rejects.toThrow();

    // WebSocket allowed origin + maxWsClients=1 enforcement
    const validWs = new WebSocket(wsUrl, { origin: 'http://localhost:5173' });
    await new Promise<void>((resolve, reject) => {
      validWs.once('open', () => resolve());
      validWs.once('error', reject);
    });

    await expect(
      new Promise<void>((resolve, reject) => {
        const secondWs = new WebSocket(wsUrl, { origin: 'http://localhost:5173' });
        secondWs.once('open', () => {
          secondWs.close();
          resolve();
        });
        secondWs.once('error', reject);
      }),
    ).rejects.toThrow();

    validWs.close();
  });

  it('handles abrupt WebSocket disconnects and upgrade aborts without crashing', async () => {
    const { instance, baseUrl, wsUrl } = await startTestServer();
    serverInstance = instance;

    // 1. Abrupt TCP termination right after opening
    const abruptWs = new WebSocket(wsUrl, { origin: 'http://localhost:5173' });
    abruptWs.on('error', () => {
      // Ignore client-side socket abort error
    });
    await new Promise<void>((resolve, reject) => {
      abruptWs.once('open', () => {
        abruptWs.terminate();
        resolve();
      });
      abruptWs.once('error', reject);
    });

    // 2. Raw TCP socket aborted mid-upgrade
    const addr = instance.httpServer.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Expected TCP address');
    }
    await new Promise<void>((resolve) => {
      const sock = net.connect(addr.port, '127.0.0.1');
      sock.on('error', () => {
        // Ignore expected reset errors
      });
      sock.on('close', () => resolve());
      sock.on('connect', () => {
        sock.write(
          'GET /ws HTTP/1.1\r\n' +
            `Host: 127.0.0.1:${addr.port}\r\n` +
            'Origin: http://localhost:5173\r\n' +
            'Upgrade: websocket\r\n' +
            'Connection: Upgrade\r\n' +
            'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n' +
            'Sec-WebSocket-Version: 13\r\n\r\n',
        );
        sock.destroy();
      });
    });

    // 3. Server remains healthy and serves subsequent REST & WS connections
    const healthRes = await fetch(`${baseUrl}/api/health`);
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as ApiHealthResponse;
    expect(healthJson.ok).toBe(true);

    const healthyWs = new WebSocket(wsUrl, { origin: 'http://127.0.0.1:5173' });
    const firstMsg = await new Promise<WsServerMessage>((resolve, reject) => {
      healthyWs.once('message', (raw) => {
        resolve(JSON.parse(raw.toString('utf8')) as WsServerMessage);
      });
      healthyWs.once('error', reject);
    });
    expect(firstMsg.type).toBe('snapshot');
    healthyWs.close();
  });
});

// Keep unused import check satisfied if execFileAsync is not needed
void execFileAsync;
