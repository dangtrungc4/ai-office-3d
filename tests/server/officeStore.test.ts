import { afterEach, describe, expect, it, vi } from 'vitest';
import { ROOM_IDS } from '../../shared/protocol';
import { OfficeStore } from '../../server/state/officeStore';

describe('OfficeStore', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('initializes all 8 rooms in idle state', () => {
    const store = new OfficeStore({ startDecayTimer: false });
    const snap = store.getSnapshot();

    expect(Object.keys(snap.rooms)).toHaveLength(8);
    for (const roomId of ROOM_IDS) {
      expect(snap.rooms[roomId].status).toBe('idle');
    }
    expect(snap.kpis.totalEvents).toBe(0);
    store.destroy();
  });

  it('updates room state, KPIs, and caps recentEvents at 50', () => {
    const store = new OfficeStore({ startDecayTimer: false, maxRecentEvents: 50 });

    for (let i = 0; i < 60; i += 1) {
      store.ingestHook({
        hookEventName: 'PreToolUse',
        conversationId: 'conv_be',
        toolCall: { name: 'edit_file', args: { Path: 'server/index.ts' } },
      });
    }

    const snap = store.getSnapshot();
    expect(snap.kpis.totalEvents).toBe(60);
    expect(snap.kpis.totalToolCalls).toBe(60);
    expect(snap.rooms.backend.status).toBe('working');
    expect(snap.rooms.backend.toolCallCount).toBe(60);
    expect(snap.recentEvents).toHaveLength(50);
    expect(snap.recentEvents[0].id).toBe('evt_0060');
    store.destroy();
  });

  it('creates ActiveLink and pre-warms target room on delegation', () => {
    const store = new OfficeStore({ startDecayTimer: false, linkTtlMs: 4000 });
    const { state } = store.ingestHook({
      hookEventName: 'PreToolUse',
      conversationId: 'conv_po',
      toolCall: {
        name: 'invoke_subagent',
        args: { Recipient: 'auditor', Message: 'Run security audit' },
      },
    });

    expect(state.rooms['second-brain'].status).toBe('waiting');
    expect(state.rooms.auditor.status).toBe('waiting');
    expect(state.activeLinks).toHaveLength(1);
    expect(state.activeLinks[0].fromRoomId).toBe('second-brain');
    expect(state.activeLinks[0].toRoomId).toBe('auditor');
    store.destroy();
  });

  it('decays working/waiting rooms to idle after TTL and emits snapshot', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-08T10:00:00.000Z'));

    const store = new OfficeStore({
      ttlMs: 25_000,
      linkTtlMs: 4_000,
      startDecayTimer: true,
      decayCheckIntervalMs: 1_000,
    });

    const notifications: string[] = [];
    store.subscribe((n) => notifications.push(n.type));

    store.ingestHook({
      hookEventName: 'PreToolUse',
      conversationId: 'conv_fe',
      toolCall: { name: 'edit_file', args: { Path: 'src/App.tsx' } },
    });

    expect(store.getSnapshot().rooms.frontend.status).toBe('working');

    vi.advanceTimersByTime(25_000);

    const afterDecay = store.getSnapshot();
    expect(afterDecay.rooms.frontend.status).toBe('idle');
    expect(afterDecay.kpis.activeRoomsCount).toBe(0);
    expect(notifications).toContain('snapshot');
    store.destroy();
  });

  it('resets state back to initial idle snapshot', () => {
    const store = new OfficeStore({ startDecayTimer: false });
    store.ingestHook({
      hookEventName: 'PostToolUse',
      roomHint: 'backend',
      error: 'Boom',
    });

    const resetSnap = store.reset();
    expect(resetSnap.kpis.totalEvents).toBe(0);
    expect(resetSnap.kpis.errorCount).toBe(0);
    expect(resetSnap.recentEvents).toHaveLength(0);
    expect(resetSnap.rooms.backend.status).toBe('idle');
    store.destroy();
  });

  it('caps conversationCache at maxConversationCache by evicting oldest entries', () => {
    const store = new OfficeStore({ startDecayTimer: false, maxConversationCache: 2 });

    // conv_1 -> backend
    store.ingestHook({
      hookEventName: 'PreToolUse',
      conversationId: 'conv_1',
      toolCall: { name: 'edit_file', args: { Path: 'server/index.ts' } },
    });
    // conv_2 -> frontend
    store.ingestHook({
      hookEventName: 'PreToolUse',
      conversationId: 'conv_2',
      toolCall: { name: 'edit_file', args: { Path: 'src/App.tsx' } },
    });
    // conv_3 -> qa-tester (evicts conv_1)
    store.ingestHook({
      hookEventName: 'PreToolUse',
      conversationId: 'conv_3',
      toolCall: { name: 'run_command', args: { CommandLine: 'npx vitest run' } },
    });

    // Follow-up for conv_1 with no path hints should fallback to second-brain because it was evicted
    const res1 = store.ingestHook({
      hookEventName: 'PostToolUse',
      conversationId: 'conv_1',
    });
    expect(res1.event.roomId).toBe('second-brain');

    // conv_3 should still be cached at qa-tester
    const res3 = store.ingestHook({
      hookEventName: 'PostToolUse',
      conversationId: 'conv_3',
    });
    expect(res3.event.roomId).toBe('qa-tester');

    store.destroy();
  });
});
