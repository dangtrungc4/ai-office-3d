import {
  ROOM_IDS,
  createInitialRooms,
  type ActiveLink,
  type DemoState,
  type LinkKind,
  type NormalizedOfficeEvent,
  type OfficeMode,
  type OfficeStateSnapshot,
  type RawHookPayload,
  type RoomId,
  type RoomState,
} from '../../shared/protocol';
import { mapHookToOffice, sanitizeText } from '../services/hookMapper';

export type StoreNotification =
  | {
      type: 'event';
      event: NormalizedOfficeEvent;
      state: OfficeStateSnapshot;
    }
  | {
      type: 'snapshot';
      state: OfficeStateSnapshot;
    };

export type StoreListener = (notification: StoreNotification) => void;

export interface OfficeStoreOptions {
  ttlMs?: number;
  linkTtlMs?: number;
  maxRecentEvents?: number;
  maxConversationCache?: number;
  startDecayTimer?: boolean;
  decayCheckIntervalMs?: number;
}

const DEFAULT_TTL_MS = 25_000;
const DEFAULT_LINK_TTL_MS = 4_000;
const DEFAULT_MAX_RECENT_EVENTS = 50;
const DEFAULT_MAX_CONVERSATION_CACHE = 500;
const DEFAULT_DECAY_INTERVAL_MS = 1_000;

export class OfficeStore {
  private readonly ttlMs: number;
  private readonly linkTtlMs: number;
  private readonly maxRecentEvents: number;
  private readonly maxConversationCache: number;
  private readonly startedAtMs: number;
  private readonly listeners = new Set<StoreListener>();
  private readonly conversationCache = new Map<string, RoomId>();
  private readonly eventTimestampsMs: number[] = [];

  private rooms: Record<RoomId, RoomState>;
  private activeLinks: ActiveLink[] = [];
  private recentEvents: NormalizedOfficeEvent[] = [];
  private mode: OfficeMode = 'live';
  private connectedClients = 0;
  private totalEvents = 0;
  private totalToolCalls = 0;
  private errorCount = 0;
  private lastEventAt: string | null = null;
  private eventSeq = 0;
  private linkSeq = 0;
  private demo: DemoState = {
    running: false,
    scenarioId: null,
    stepIndex: 0,
    totalSteps: 0,
  };
  private decayTimer: NodeJS.Timeout | null = null;

  constructor(options: OfficeStoreOptions = {}) {
    this.ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    this.linkTtlMs = options.linkTtlMs ?? DEFAULT_LINK_TTL_MS;
    this.maxRecentEvents = options.maxRecentEvents ?? DEFAULT_MAX_RECENT_EVENTS;
    this.maxConversationCache =
      options.maxConversationCache ?? DEFAULT_MAX_CONVERSATION_CACHE;
    this.startedAtMs = Date.now();
    this.rooms = createInitialRooms(new Date(this.startedAtMs).toISOString());

    if (options.startDecayTimer !== false) {
      const intervalMs = options.decayCheckIntervalMs ?? DEFAULT_DECAY_INTERVAL_MS;
      this.decayTimer = setInterval(() => {
        this.sweepExpired();
      }, intervalMs);
      this.decayTimer.unref();
    }
  }

  subscribe(listener: StoreListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setConnectedClients(count: number): void {
    this.connectedClients = Math.max(0, count);
  }

  setDemoState(partial: Partial<DemoState>, mode?: OfficeMode): OfficeStateSnapshot {
    this.demo = { ...this.demo, ...partial };
    if (mode) {
      this.mode = mode;
    }
    const state = this.getSnapshot();
    this.emit({ type: 'snapshot', state });
    return state;
  }

  ingestHook(payload: RawHookPayload): {
    event: NormalizedOfficeEvent;
    state: OfficeStateSnapshot;
  } {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const eventTimestamp = payload.timestamp ?? nowIso;

    this.pruneExpiredLinks(nowMs);

    const mapped = mapHookToOffice(payload, this.conversationCache);
    const rawConversationId = payload.conversationId?.trim() || 'conv_default';
    const conversationId = sanitizeText(rawConversationId, 128) || 'conv_default';
    const safeToolName = payload.toolCall?.name
      ? sanitizeText(payload.toolCall.name, 80)
      : undefined;
    const safeModelName = payload.modelName
      ? sanitizeText(payload.modelName, 80)
      : undefined;

    if (mapped.shouldUpdateCache && payload.conversationId) {
      this.setConversationCache(rawConversationId, mapped.roomId);
    }

    const isToolInvocation = payload.hookEventName === 'PreToolUse';

    this.eventSeq += 1;
    const normalizedEvent: NormalizedOfficeEvent = {
      id: `evt_${String(this.eventSeq).padStart(4, '0')}`,
      timestamp: eventTimestamp,
      source: payload.source ?? 'hook',
      hookEventName: payload.hookEventName,
      roomId: mapped.roomId,
      fromRoomId: mapped.fromRoomId,
      status: mapped.status,
      conversationId,
      toolName: safeToolName,
      summary: mapped.summary,
      modelName: safeModelName,
      isError: mapped.isError,
    };

    // Update target room state
    const room = this.rooms[mapped.roomId];
    room.status = mapped.status;
    room.activeTask = mapped.status === 'idle' ? null : mapped.summary;
    room.lastTool = safeToolName ?? room.lastTool;
    room.lastModel = safeModelName ?? room.lastModel;
    room.activeConversationId = mapped.status === 'idle' ? null : conversationId;
    if (isToolInvocation) {
      room.toolCallCount += 1;
    }
    if (mapped.isError) {
      room.errorCount += 1;
    }
    room.lastUpdatedAt = nowIso;

    // Pre-warm delegated room if applicable
    if (mapped.targetRoomId && mapped.targetRoomId !== mapped.roomId) {
      const targetRoom = this.rooms[mapped.targetRoomId];
      if (targetRoom.status === 'idle') {
        targetRoom.status = 'waiting';
        targetRoom.activeTask = mapped.summary;
        targetRoom.lastUpdatedAt = nowIso;
      }
      this.pushActiveLink(
        mapped.roomId,
        mapped.targetRoomId,
        mapped.linkLabel ?? 'delegate',
        mapped.linkKind ?? 'delegation',
        nowMs,
      );
    } else if (mapped.fromRoomId && mapped.fromRoomId !== mapped.roomId) {
      this.pushActiveLink(
        mapped.fromRoomId,
        mapped.roomId,
        mapped.linkLabel ?? normalizedEvent.toolName ?? payload.hookEventName,
        mapped.linkKind ?? 'tool',
        nowMs,
      );
    }

    // Update KPIs & recent events
    this.totalEvents += 1;
    if (isToolInvocation) {
      this.totalToolCalls += 1;
    }
    if (mapped.isError) {
      this.errorCount += 1;
    }
    this.lastEventAt = eventTimestamp;
    this.eventTimestampsMs.push(nowMs);
    this.pruneOldEventTimestamps(nowMs);

    this.recentEvents = [normalizedEvent, ...this.recentEvents].slice(
      0,
      this.maxRecentEvents,
    );

    const state = this.getSnapshot(nowMs);
    this.emit({ type: 'event', event: normalizedEvent, state });

    return { event: normalizedEvent, state };
  }

  sweepExpired(nowMs: number = Date.now()): boolean {
    let changed = false;
    const nowIso = new Date(nowMs).toISOString();

    const beforeLinks = this.activeLinks.length;
    this.pruneExpiredLinks(nowMs);
    if (this.activeLinks.length !== beforeLinks) {
      changed = true;
    }

    for (const roomId of ROOM_IDS) {
      const room = this.rooms[roomId];
      if (room.status === 'working' || room.status === 'waiting') {
        const updatedMs = Date.parse(room.lastUpdatedAt);
        if (!Number.isNaN(updatedMs) && nowMs - updatedMs >= this.ttlMs) {
          room.status = 'idle';
          room.activeTask = null;
          room.activeConversationId = null;
          room.lastUpdatedAt = nowIso;
          changed = true;
        }
      }
    }

    if (changed) {
      this.emit({ type: 'snapshot', state: this.getSnapshot(nowMs) });
    }

    return changed;
  }

  reset(): OfficeStateSnapshot {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    this.rooms = createInitialRooms(nowIso);
    this.activeLinks = [];
    this.recentEvents = [];
    this.conversationCache.clear();
    this.eventTimestampsMs.length = 0;
    this.mode = 'live';
    this.totalEvents = 0;
    this.totalToolCalls = 0;
    this.errorCount = 0;
    this.lastEventAt = null;
    this.demo = {
      running: false,
      scenarioId: null,
      stepIndex: 0,
      totalSteps: 0,
    };

    const state = this.getSnapshot(nowMs);
    this.emit({ type: 'snapshot', state });
    return state;
  }

  getSnapshot(nowMs: number = Date.now()): OfficeStateSnapshot {
    this.pruneExpiredLinks(nowMs);
    this.pruneOldEventTimestamps(nowMs);

    const roomsCopy = {} as Record<RoomId, RoomState>;
    let activeRoomsCount = 0;
    for (const roomId of ROOM_IDS) {
      const r = this.rooms[roomId];
      if (r.status !== 'idle') {
        activeRoomsCount += 1;
      }
      roomsCopy[roomId] = { ...r };
    }

    return {
      mode: this.mode,
      connectedClients: this.connectedClients,
      rooms: roomsCopy,
      activeLinks: this.activeLinks.map((link) => ({ ...link })),
      kpis: {
        totalEvents: this.totalEvents,
        totalToolCalls: this.totalToolCalls,
        activeRoomsCount,
        errorCount: this.errorCount,
        uptimeSec: Math.max(0, Math.floor((nowMs - this.startedAtMs) / 1000)),
        eventsPerMinute: this.eventTimestampsMs.length,
        lastEventAt: this.lastEventAt,
      },
      recentEvents: this.recentEvents.map((evt) => ({ ...evt })),
      demo: { ...this.demo },
      serverTime: new Date(nowMs).toISOString(),
    };
  }

  destroy(): void {
    if (this.decayTimer) {
      clearInterval(this.decayTimer);
      this.decayTimer = null;
    }
    this.listeners.clear();
  }

  private setConversationCache(conversationId: string, roomId: RoomId): void {
    if (this.conversationCache.has(conversationId)) {
      this.conversationCache.delete(conversationId);
    } else if (this.conversationCache.size >= this.maxConversationCache) {
      const oldestKey = this.conversationCache.keys().next().value;
      if (oldestKey !== undefined) {
        this.conversationCache.delete(oldestKey);
      }
    }
    this.conversationCache.set(conversationId, roomId);
  }

  private pushActiveLink(
    fromRoomId: RoomId,
    toRoomId: RoomId,
    label: string,
    kind: LinkKind,
    nowMs: number,
  ): void {
    this.linkSeq += 1;
    const link: ActiveLink = {
      id: `lnk_${String(this.linkSeq).padStart(4, '0')}`,
      fromRoomId,
      toRoomId,
      label,
      startedAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + this.linkTtlMs).toISOString(),
      kind,
    };

    // Replace existing link with same direction to avoid clutter
    this.activeLinks = [
      ...this.activeLinks.filter(
        (existing) =>
          !(existing.fromRoomId === fromRoomId && existing.toRoomId === toRoomId),
      ),
      link,
    ];
  }

  private pruneExpiredLinks(nowMs: number): void {
    this.activeLinks = this.activeLinks.filter((link) => {
      const expiresMs = Date.parse(link.expiresAt);
      return Number.isNaN(expiresMs) || expiresMs > nowMs;
    });
  }

  private pruneOldEventTimestamps(nowMs: number): void {
    const cutoff = nowMs - 60_000;
    while (this.eventTimestampsMs.length > 0 && this.eventTimestampsMs[0] < cutoff) {
      this.eventTimestampsMs.shift();
    }
  }

  private emit(notification: StoreNotification): void {
    for (const listener of this.listeners) {
      listener(notification);
    }
  }
}
