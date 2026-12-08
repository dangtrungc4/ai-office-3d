import { describe, expect, it } from 'vitest';
import {
  ROOM_IDS,
  ROOM_LIST,
  createInitialSnapshot,
  isHookEventName,
  isRoomId,
} from '../shared/protocol';

describe('shared protocol contract', () => {
  it('defines 8 unique rooms centered around second-brain', () => {
    expect(ROOM_IDS).toHaveLength(8);
    expect(ROOM_LIST).toHaveLength(8);
    expect(ROOM_LIST[0].id).toBe('second-brain');
    expect(ROOM_LIST[0].position).toEqual([0, 0, 0]);
  });

  it('creates an idle initial snapshot for all rooms', () => {
    const snapshot = createInitialSnapshot('2026-12-08T00:00:00.000Z');
    expect(snapshot.mode).toBe('live');
    expect(snapshot.kpis.totalEvents).toBe(0);
    for (const roomId of ROOM_IDS) {
      expect(snapshot.rooms[roomId].status).toBe('idle');
    }
  });

  it('validates room IDs and hook event names', () => {
    expect(isRoomId('backend')).toBe(true);
    expect(isRoomId('unknown-room')).toBe(false);
    expect(isHookEventName('PreToolUse')).toBe(true);
    expect(isHookEventName('pre_tool_use')).toBe(false);
  });
});
