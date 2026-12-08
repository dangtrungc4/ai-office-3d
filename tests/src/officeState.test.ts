import { describe, expect, it } from 'vitest';
import {
  DEMO_SCENARIOS,
  createInitialSnapshot,
} from '../../shared/protocol';
import {
  OFFLINE_SCENARIO_STEPS,
  applyOfflineEventToSnapshot,
  createInitialUiState,
  createOfflineStepEvent,
  formatUptime,
  getStatusColorHex,
  getStatusLabel,
  officeReducer,
  sanitizeEvent,
  sanitizeSnapshot,
} from '../../src/utils/officeState';

describe('officeReducer', () => {
  it('initializes in connecting state with idle rooms', () => {
    const state = createInitialUiState();
    expect(state.connectionStatus).toBe('connecting');
    expect(state.selectedRoomId).toBeNull();
    expect(state.feedFilterRoomId).toBe('all');
    expect(state.snapshot.rooms['second-brain'].status).toBe('idle');
  });

  it('transitions to connected and clears error on SET_SNAPSHOT', () => {
    const initial = officeReducer(createInitialUiState(), {
      type: 'SET_CONNECTION_STATUS',
      status: 'disconnected',
      error: 'Lost WS',
    });

    const snap = createInitialSnapshot('2026-12-08T10:00:00.000Z');
    snap.kpis.totalEvents = 5;

    const next = officeReducer(initial, {
      type: 'SET_SNAPSHOT',
      snapshot: snap,
    });

    expect(next.connectionStatus).toBe('connected');
    expect(next.lastErrorMessage).toBeNull();
    expect(next.offlineDemoActive).toBe(false);
    expect(next.snapshot.kpis.totalEvents).toBe(5);
  });

  it('prepends event on APPLY_EVENT if not already in recentEvents', () => {
    const initial = createInitialUiState();
    const snap = createInitialSnapshot('2026-12-08T10:00:00.000Z');
    const { event } = createOfflineStepEvent('feature-pipeline', 0);

    const next = officeReducer(initial, {
      type: 'APPLY_EVENT',
      event,
      snapshot: snap,
    });

    expect(next.snapshot.recentEvents).toHaveLength(1);
    expect(next.snapshot.recentEvents[0].id).toBe(event.id);
  });

  it('updates selectedRoomId and feedFilterRoomId', () => {
    let state = createInitialUiState();
    state = officeReducer(state, { type: 'SELECT_ROOM', roomId: 'backend' });
    state = officeReducer(state, { type: 'SET_FEED_FILTER', roomId: 'backend' });

    expect(state.selectedRoomId).toBe('backend');
    expect(state.feedFilterRoomId).toBe('backend');
  });

  it('activates offline demo mode on ENABLE_OFFLINE_DEMO', () => {
    const next = officeReducer(createInitialUiState(), {
      type: 'ENABLE_OFFLINE_DEMO',
    });

    expect(next.connectionStatus).toBe('offline-demo');
    expect(next.offlineDemoActive).toBe(true);
    expect(next.snapshot.mode).toBe('demo');
  });
});

describe('Offline Demo Fallback Simulator', () => {
  it('defines steps for every DEMO_SCENARIOS entry', () => {
    for (const scenario of DEMO_SCENARIOS) {
      expect(OFFLINE_SCENARIO_STEPS[scenario.id].length).toBeGreaterThan(0);
    }
  });

  it('advances room status, KPIs, and activeLinks on step', () => {
    const baseSnap = createInitialSnapshot('2026-12-08T10:00:00.000Z');
    const nowMs = Date.parse('2026-12-08T10:00:05.000Z');

    // Step 1 in feature-pipeline delegates from second-brain -> ba with PreToolUse
    const { event, linkKind, nextStepIndex, totalSteps } =
      createOfflineStepEvent('feature-pipeline', 1, undefined, new Date(nowMs).toISOString());

    const nextSnap = applyOfflineEventToSnapshot(baseSnap, event, {
      linkKind,
      scenarioId: 'feature-pipeline',
      stepIndex: nextStepIndex,
      totalSteps,
      running: true,
      nowMs,
    });

    expect(nextSnap.mode).toBe('demo');
    expect(nextSnap.rooms.ba.status).toBe('working');
    expect(nextSnap.rooms.ba.toolCallCount).toBe(1);
    expect(nextSnap.kpis.totalEvents).toBe(1);
    expect(nextSnap.kpis.totalToolCalls).toBe(1);
    expect(nextSnap.kpis.activeRoomsCount).toBe(1);
    expect(nextSnap.activeLinks).toHaveLength(1);
    expect(nextSnap.activeLinks[0].fromRoomId).toBe('second-brain');
    expect(nextSnap.activeLinks[0].toRoomId).toBe('ba');
    expect(nextSnap.demo.running).toBe(true);
    expect(nextSnap.demo.stepIndex).toBe(2);
  });

  it('prunes expired activeLinks and increments errorCount on error override', () => {
    const baseSnap = createInitialSnapshot('2026-12-08T10:00:00.000Z');
    baseSnap.activeLinks = [
      {
        id: 'expired_link',
        fromRoomId: 'second-brain',
        toRoomId: 'ba',
        label: 'old',
        startedAt: '2026-12-08T09:59:00.000Z',
        expiresAt: '2026-12-08T09:59:05.000Z',
        kind: 'delegation',
      },
    ];

    const nowMs = Date.parse('2026-12-08T10:00:10.000Z');
    const { event, linkKind } = createOfflineStepEvent(
      'error-recovery',
      0,
      { roomId: 'frontend', isError: true },
      new Date(nowMs).toISOString(),
    );

    const nextSnap = applyOfflineEventToSnapshot(baseSnap, event, {
      linkKind,
      nowMs,
    });

    expect(nextSnap.rooms.frontend.status).toBe('error');
    expect(nextSnap.rooms.frontend.errorCount).toBe(1);
    expect(nextSnap.kpis.errorCount).toBe(1);
    expect(nextSnap.activeLinks.some((l) => l.id === 'expired_link')).toBe(false);
  });
});

describe('Formatting & Status Helpers', () => {
  it('formats uptime cleanly', () => {
    expect(formatUptime(0)).toBe('00m 00s');
    expect(formatUptime(65)).toBe('01m 05s');
    expect(formatUptime(3665)).toBe('1h 01m');
  });

  it('returns Vietnamese status labels and hex colors', () => {
    expect(getStatusLabel('working')).toBe('Đang xử lý');
    expect(getStatusLabel('waiting')).toBe('Chờ phản hồi');
    expect(getStatusLabel('error')).toBe('Lỗi');
    expect(getStatusLabel('idle')).toBe('Sẵn sàng');

    expect(getStatusColorHex('error')).toBe('#ef4444');
    expect(getStatusColorHex('working')).toBe('#38bdf8');
  });
});

describe('Runtime Sanitization Guards', () => {
  it('rejects malformed events or unknown roomIds', () => {
    expect(sanitizeEvent(null)).toBeNull();
    expect(sanitizeEvent({ id: 'e1', roomId: 'hacked-room' })).toBeNull();

    const valid = sanitizeEvent({
      id: 'e2',
      roomId: 'backend',
      status: 'invalid-status',
      summary: 'Test event',
    });
    expect(valid).not.toBeNull();
    expect(valid?.roomId).toBe('backend');
    expect(valid?.status).toBe('idle');
  });

  it('sanitizes partial or malformed snapshots safely', () => {
    expect(sanitizeSnapshot(null)).toBeNull();
    expect(sanitizeSnapshot({ mode: 'live' })).toBeNull();

    const snap = sanitizeSnapshot({
      mode: 'live',
      rooms: {
        backend: { status: 'working', toolCallCount: 3 },
      },
      activeLinks: [
        { id: 'bad', fromRoomId: 'unknown', toRoomId: 'backend', expiresAt: '2026-12-08T10:00:00Z' },
        { id: 'good', fromRoomId: 'second-brain', toRoomId: 'backend', expiresAt: '2026-12-08T10:00:00Z' },
      ],
      recentEvents: [
        { id: 'bad_evt', roomId: 'nonexistent' },
        { id: 'good_evt', roomId: 'frontend', summary: 'OK' },
      ],
    });

    expect(snap).not.toBeNull();
    expect(snap?.rooms.backend.status).toBe('working');
    expect(snap?.rooms.frontend.status).toBe('idle');
    expect(snap?.activeLinks).toHaveLength(1);
    expect(snap?.activeLinks[0].id).toBe('good');
    expect(snap?.recentEvents).toHaveLength(1);
    expect(snap?.recentEvents[0].id).toBe('good_evt');
  });
});
