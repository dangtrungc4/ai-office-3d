import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  type ApiStateResponse,
  type ApiStepResponse,
  type DemoScenarioId,
  type OfficeStateSnapshot,
  type RoomId,
  type WsServerMessage,
  createInitialSnapshot,
} from '../../shared/protocol';
import {
  applyOfflineEventToSnapshot,
  createInitialUiState,
  createOfflineStepEvent,
  officeReducer,
  sanitizeEvent,
  sanitizeSnapshot,
} from '../utils/officeState';

const INITIAL_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 15000;
const OFFLINE_DEMO_INTERVAL_MS = 1600;

function getWsUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

export function closeWebSocketSafely(ws: WebSocket): void {
  ws.onopen = null;
  ws.onmessage = null;
  ws.onerror = null;
  ws.onclose = null;

  if (ws.readyState === WebSocket.CONNECTING) {
    // Defer closing until the handshake completes so the browser does not abort
    // the in-flight TCP upgrade socket (avoids Vite ws proxy ECONNABORTED).
    ws.onopen = () => {
      try {
        ws.close(1000, 'Closed before ready');
      } catch {
        // ignore close error
      }
    };
    return;
  }

  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.close(1000, 'Closed cleanly');
    } catch {
      // ignore close error
    }
  }
}

export interface UseOfficeSocketResult {
  snapshot: OfficeStateSnapshot;
  connectionStatus: ReturnType<typeof createInitialUiState>['connectionStatus'];
  selectedRoomId: RoomId | null;
  feedFilterRoomId: RoomId | 'all';
  lastErrorMessage: string | null;
  offlineDemoActive: boolean;
  selectRoom: (roomId: RoomId | null) => void;
  setFeedFilter: (roomId: RoomId | 'all') => void;
  startDemo: (scenarioId: DemoScenarioId) => Promise<void>;
  stopDemo: () => Promise<void>;
  stepDemo: (scenarioId: DemoScenarioId) => Promise<void>;
  triggerErrorTest: (roomId?: RoomId) => Promise<void>;
  resetState: () => Promise<void>;
  reconnectNow: () => void;
}

export function useOfficeSocket(): UseOfficeSocketResult {
  const [state, dispatch] = useReducer(officeReducer, undefined, createInitialUiState);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const offlineTimerRef = useRef<number | null>(null);
  const backoffRef = useRef<number>(INITIAL_BACKOFF_MS);
  const unmountedRef = useRef<boolean>(false);
  const stateRef = useRef(state);
  const connectWsRef = useRef<() => void>(() => {});

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const stopOfflineTimer = useCallback(() => {
    if (offlineTimerRef.current !== null) {
      window.clearInterval(offlineTimerRef.current);
      offlineTimerRef.current = null;
    }
  }, []);

  const clearWsTimers = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (pingTimerRef.current !== null) {
      window.clearInterval(pingTimerRef.current);
      pingTimerRef.current = null;
    }
  }, []);

  const runOfflineStep = useCallback(
    (
      scenarioId: DemoScenarioId,
      override?: { roomId?: RoomId; isError?: boolean; summary?: string },
    ) => {
      const currentSnap = stateRef.current.snapshot;
      const stepIdx = currentSnap.demo.stepIndex;
      const { event, linkKind, nextStepIndex, totalSteps } = createOfflineStepEvent(
        scenarioId,
        stepIdx,
        override,
      );
      const nextSnap = applyOfflineEventToSnapshot(currentSnap, event, {
        linkKind,
        scenarioId,
        stepIndex: nextStepIndex,
        totalSteps,
        running: offlineTimerRef.current !== null,
      });
      dispatch({ type: 'SET_OFFLINE_SNAPSHOT', snapshot: nextSnap });
    },
    [],
  );

  const connectWs = useCallback(() => {
    if (unmountedRef.current) return;

    clearWsTimers();
    if (wsRef.current) {
      closeWebSocketSafely(wsRef.current);
      wsRef.current = null;
    }

    if (!stateRef.current.offlineDemoActive) {
      dispatch({ type: 'SET_CONNECTION_STATUS', status: 'connecting' });
    }

    let ws: WebSocket;
    try {
      ws = new WebSocket(getWsUrl());
    } catch {
      dispatch({ type: 'ENABLE_OFFLINE_DEMO' });
      return;
    }

    wsRef.current = ws;

    ws.onopen = () => {
      if (unmountedRef.current || wsRef.current !== ws) return;
      backoffRef.current = INITIAL_BACKOFF_MS;
      stopOfflineTimer();
      dispatch({ type: 'SET_CONNECTION_STATUS', status: 'connected', error: null });

      // Request fresh snapshot & keep alive with ping
      try {
        ws.send(JSON.stringify({ type: 'request_snapshot' }));
      } catch {
        // ignore
      }
      pingTimerRef.current = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN && wsRef.current === ws) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 25000);
    };

    ws.onmessage = (msgEvent) => {
      if (unmountedRef.current || wsRef.current !== ws) return;
      try {
        const parsed = JSON.parse(String(msgEvent.data)) as WsServerMessage;
        if (parsed.type === 'snapshot') {
          const safeSnap = sanitizeSnapshot(parsed.payload);
          if (safeSnap) {
            dispatch({ type: 'SET_SNAPSHOT', snapshot: safeSnap });
          }
        } else if (parsed.type === 'event') {
          const safeEvent = sanitizeEvent(parsed.payload?.event);
          const safeSnap = sanitizeSnapshot(parsed.payload?.state);
          if (safeEvent && safeSnap) {
            dispatch({
              type: 'APPLY_EVENT',
              event: safeEvent,
              snapshot: safeSnap,
            });
          }
        }
      } catch {
        // Ignore malformed messages safely
      }
    };

    ws.onerror = () => {
      // Handled in onclose
    };

    ws.onclose = () => {
      if (unmountedRef.current || wsRef.current !== ws) return;
      clearWsTimers();
      wsRef.current = null;

      if (stateRef.current.offlineDemoActive) {
        dispatch({ type: 'SET_CONNECTION_STATUS', status: 'offline-demo' });
      } else {
        dispatch({
          type: 'SET_CONNECTION_STATUS',
          status: 'disconnected',
          error: 'Mất kết nối WebSocket — đang thử kết nối lại...',
        });
      }

      const delay = backoffRef.current;
      backoffRef.current = Math.min(MAX_BACKOFF_MS, Math.round(delay * 1.5));
      reconnectTimerRef.current = window.setTimeout(() => {
        connectWsRef.current();
      }, delay);
    };
  }, [clearWsTimers, stopOfflineTimer]);

  useEffect(() => {
    connectWsRef.current = connectWs;
  }, [connectWs]);

  // Initial state fetch + WS connect
  useEffect(() => {
    let effectDisposed = false;
    unmountedRef.current = false;
    const abortController = new AbortController();

    const loadInitialState = async () => {
      try {
        const res = await fetch('/api/state', {
          headers: { Accept: 'application/json' },
          signal: abortController.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: unknown = await res.json();
        const safeSnap = sanitizeSnapshot(data);
        if (!safeSnap) throw new Error('Invalid state snapshot');
        if (!effectDisposed && !unmountedRef.current) {
          dispatch({ type: 'SET_SNAPSHOT', snapshot: safeSnap });
        }
      } catch (err) {
        if (
          effectDisposed ||
          unmountedRef.current ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return;
        }
        // Backend unreachable -> activate Client Offline Demo Fallback seamlessly
        dispatch({ type: 'ENABLE_OFFLINE_DEMO' });
      }
    };

    void loadInitialState();

    // Defer WebSocket creation past React StrictMode's synchronous mount/unmount cycle
    // so dev mode does not open and immediately abort a CONNECTING handshake.
    reconnectTimerRef.current = window.setTimeout(() => {
      reconnectTimerRef.current = null;
      if (!effectDisposed && !unmountedRef.current) {
        connectWs();
      }
    }, 0);

    return () => {
      effectDisposed = true;
      unmountedRef.current = true;
      abortController.abort();
      clearWsTimers();
      stopOfflineTimer();
      if (wsRef.current) {
        closeWebSocketSafely(wsRef.current);
        wsRef.current = null;
      }
    };
  }, [clearWsTimers, connectWs, stopOfflineTimer]);

  const selectRoom = useCallback((roomId: RoomId | null) => {
    dispatch({ type: 'SELECT_ROOM', roomId });
  }, []);

  const setFeedFilter = useCallback((roomId: RoomId | 'all') => {
    dispatch({ type: 'SET_FEED_FILTER', roomId });
  }, []);

  const startDemo = useCallback(
    async (scenarioId: DemoScenarioId) => {
      if (!stateRef.current.offlineDemoActive && stateRef.current.connectionStatus === 'connected') {
        try {
          const res = await fetch('/api/demo/start', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scenarioId, intervalMs: OFFLINE_DEMO_INTERVAL_MS }),
          });
          if (res.ok) {
            const data = (await res.json()) as ApiStateResponse;
            const safeSnap = data.ok ? sanitizeSnapshot(data.state) : null;
            if (safeSnap) {
              dispatch({ type: 'SET_SNAPSHOT', snapshot: safeSnap });
              return;
            }
          }
        } catch {
          // Fall through to offline demo fallback
        }
      }

      // Offline demo fallback
      stopOfflineTimer();
      dispatch({ type: 'ENABLE_OFFLINE_DEMO' });
      runOfflineStep(scenarioId);
      offlineTimerRef.current = window.setInterval(() => {
        runOfflineStep(scenarioId);
      }, OFFLINE_DEMO_INTERVAL_MS);
    },
    [runOfflineStep, stopOfflineTimer],
  );

  const stopDemo = useCallback(async () => {
    stopOfflineTimer();
    if (!stateRef.current.offlineDemoActive && stateRef.current.connectionStatus === 'connected') {
      try {
        const res = await fetch('/api/demo/stop', { method: 'POST' });
        if (res.ok) {
          const data = (await res.json()) as ApiStateResponse;
          if (data.ok) {
            dispatch({ type: 'SET_SNAPSHOT', snapshot: data.state });
            return;
          }
        }
      } catch {
        // Fallback below
      }
    }

    const snap = stateRef.current.snapshot;
    dispatch({
      type: 'SET_OFFLINE_SNAPSHOT',
      snapshot: {
        ...snap,
        demo: { ...snap.demo, running: false },
      },
    });
  }, [stopOfflineTimer]);

  const stepDemo = useCallback(
    async (scenarioId: DemoScenarioId) => {
      if (!stateRef.current.offlineDemoActive && stateRef.current.connectionStatus === 'connected') {
        try {
          const res = await fetch('/api/demo/step', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scenarioId }),
          });
          if (res.ok) {
            const data = (await res.json()) as ApiStepResponse;
            const safeEvent = data.ok ? sanitizeEvent(data.event) : null;
            const safeSnap = data.ok ? sanitizeSnapshot(data.state) : null;
            if (safeEvent && safeSnap) {
              dispatch({
                type: 'APPLY_EVENT',
                event: safeEvent,
                snapshot: safeSnap,
              });
              return;
            }
          }
        } catch {
          // Fallback to offline
        }
      }

      dispatch({ type: 'ENABLE_OFFLINE_DEMO' });
      runOfflineStep(scenarioId);
    },
    [runOfflineStep],
  );

  const triggerErrorTest = useCallback(
    async (roomId?: RoomId) => {
      const targetRoom: RoomId = roomId ?? stateRef.current.selectedRoomId ?? 'backend';
      if (!stateRef.current.offlineDemoActive && stateRef.current.connectionStatus === 'connected') {
        try {
          const res = await fetch('/api/demo/step', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              scenarioId: 'error-recovery',
              roomId: targetRoom,
              hookEventName: 'PostToolUse',
              toolName: 'run_command',
              isError: true,
            }),
          });
          if (res.ok) {
            const data = (await res.json()) as ApiStepResponse;
            const safeEvent = data.ok ? sanitizeEvent(data.event) : null;
            const safeSnap = data.ok ? sanitizeSnapshot(data.state) : null;
            if (safeEvent && safeSnap) {
              dispatch({
                type: 'APPLY_EVENT',
                event: safeEvent,
                snapshot: safeSnap,
              });
              return;
            }
          }
        } catch {
          // Fallback to offline
        }
      }

      dispatch({ type: 'ENABLE_OFFLINE_DEMO' });
      runOfflineStep('error-recovery', {
        roomId: targetRoom,
        isError: true,
        summary: `Cảnh báo lỗi kiểm thử tại ${targetRoom.toUpperCase()}`,
      });
    },
    [runOfflineStep],
  );

  const resetState = useCallback(async () => {
    stopOfflineTimer();
    if (!stateRef.current.offlineDemoActive && stateRef.current.connectionStatus === 'connected') {
      try {
        const res = await fetch('/api/reset', { method: 'POST' });
        if (res.ok) {
          const data = (await res.json()) as ApiStateResponse;
          if (data.ok) {
            dispatch({ type: 'SET_SNAPSHOT', snapshot: data.state });
            return;
          }
        }
      } catch {
        // Fallback below
      }
    }

    const fresh = createInitialSnapshot();
    dispatch({
      type: 'SET_OFFLINE_SNAPSHOT',
      snapshot: {
        ...fresh,
        mode: stateRef.current.offlineDemoActive ? 'demo' : 'live',
      },
    });
  }, [stopOfflineTimer]);

  const reconnectNow = useCallback(() => {
    backoffRef.current = INITIAL_BACKOFF_MS;
    connectWs();
  }, [connectWs]);

  return {
    snapshot: state.snapshot,
    connectionStatus: state.connectionStatus,
    selectedRoomId: state.selectedRoomId,
    feedFilterRoomId: state.feedFilterRoomId,
    lastErrorMessage: state.lastErrorMessage,
    offlineDemoActive: state.offlineDemoActive,
    selectRoom,
    setFeedFilter,
    startDemo,
    stopDemo,
    stepDemo,
    triggerErrorTest,
    resetState,
    reconnectNow,
  };
}
