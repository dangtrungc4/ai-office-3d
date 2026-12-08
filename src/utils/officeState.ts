import {
  AGENT_STATUSES,
  type ActiveLink,
  type AgentStatus,
  type DemoScenarioId,
  type HookEventName,
  type LinkKind,
  type NormalizedOfficeEvent,
  type OfficeStateSnapshot,
  ROOM_IDS,
  type RoomId,
  createInitialSnapshot,
  isDemoScenarioId,
  isHookEventName,
  isRoomId,
} from '../../shared/protocol';

export type ConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'offline-demo';

export interface OfficeUiState {
  snapshot: OfficeStateSnapshot;
  connectionStatus: ConnectionStatus;
  selectedRoomId: RoomId | null;
  feedFilterRoomId: RoomId | 'all';
  lastErrorMessage: string | null;
  offlineDemoActive: boolean;
}

export type OfficeAction =
  | { type: 'SET_SNAPSHOT'; snapshot: OfficeStateSnapshot }
  | { type: 'APPLY_EVENT'; event: NormalizedOfficeEvent; snapshot: OfficeStateSnapshot }
  | { type: 'SET_CONNECTION_STATUS'; status: ConnectionStatus; error?: string | null }
  | { type: 'SELECT_ROOM'; roomId: RoomId | null }
  | { type: 'SET_FEED_FILTER'; roomId: RoomId | 'all' }
  | { type: 'ENABLE_OFFLINE_DEMO' }
  | { type: 'SET_OFFLINE_SNAPSHOT'; snapshot: OfficeStateSnapshot };

export function createInitialUiState(): OfficeUiState {
  return {
    snapshot: createInitialSnapshot(),
    connectionStatus: 'connecting',
    selectedRoomId: null,
    feedFilterRoomId: 'all',
    lastErrorMessage: null,
    offlineDemoActive: false,
  };
}

export function officeReducer(
  state: OfficeUiState,
  action: OfficeAction,
): OfficeUiState {
  switch (action.type) {
    case 'SET_SNAPSHOT':
      return {
        ...state,
        snapshot: action.snapshot,
        connectionStatus: 'connected',
        offlineDemoActive: false,
        lastErrorMessage: null,
      };
    case 'APPLY_EVENT': {
      // Keep the latest state from server and ensure event is at the top if not already included
      const exists = action.snapshot.recentEvents.some(
        (e) => e.id === action.event.id,
      );
      const recentEvents = exists
        ? action.snapshot.recentEvents
        : [action.event, ...action.snapshot.recentEvents].slice(0, 60);

      return {
        ...state,
        snapshot: {
          ...action.snapshot,
          recentEvents,
        },
        connectionStatus: 'connected',
        offlineDemoActive: false,
        lastErrorMessage: null,
      };
    }
    case 'SET_CONNECTION_STATUS':
      return {
        ...state,
        connectionStatus: action.status,
        lastErrorMessage:
          action.error !== undefined ? action.error : state.lastErrorMessage,
      };
    case 'SELECT_ROOM':
      return {
        ...state,
        selectedRoomId: action.roomId,
      };
    case 'SET_FEED_FILTER':
      return {
        ...state,
        feedFilterRoomId: action.roomId,
      };
    case 'ENABLE_OFFLINE_DEMO':
      return {
        ...state,
        connectionStatus: 'offline-demo',
        offlineDemoActive: true,
        snapshot: {
          ...state.snapshot,
          mode: 'demo',
        },
      };
    case 'SET_OFFLINE_SNAPSHOT':
      return {
        ...state,
        connectionStatus: 'offline-demo',
        offlineDemoActive: true,
        snapshot: action.snapshot,
      };
    default:
      return state;
  }
}

export interface OfflineDemoStepSpec {
  roomId: RoomId;
  fromRoomId?: RoomId;
  hookEventName: HookEventName;
  status: AgentStatus;
  toolName?: string;
  summary: string;
  linkKind?: LinkKind;
  isError?: boolean;
  modelName?: string;
}

export const OFFLINE_SCENARIO_STEPS: Record<
  DemoScenarioId,
  readonly OfflineDemoStepSpec[]
> = {
  'feature-pipeline': [
    {
      roomId: 'second-brain',
      hookEventName: 'SessionStart',
      status: 'working',
      summary: 'PO tiếp nhận yêu cầu & khởi tạo pipeline tính năng mới',
      modelName: 'gemini-2.5-pro',
    },
    {
      roomId: 'ba',
      fromRoomId: 'second-brain',
      hookEventName: 'PreToolUse',
      status: 'working',
      toolName: 'read_file',
      summary: 'BA phân tích tiêu chí chấp nhận & đọc PROJECT_CONTEXT.md',
      linkKind: 'delegation',
      modelName: 'gemini-2.5-pro',
    },
    {
      roomId: 'techlead',
      fromRoomId: 'ba',
      hookEventName: 'PreToolUse',
      status: 'working',
      toolName: 'write_file',
      summary: 'Techlead chốt thiết kế kỹ thuật & API/WS contract',
      linkKind: 'delegation',
      modelName: 'gemini-2.5-pro',
    },
    {
      roomId: 'backend',
      fromRoomId: 'techlead',
      hookEventName: 'PreToolUse',
      status: 'working',
      toolName: 'edit_file',
      summary: 'Backend triển khai REST endpoint & WebSocket broadcast',
      linkKind: 'delegation',
      modelName: 'claude-3.7-sonnet',
    },
    {
      roomId: 'frontend',
      fromRoomId: 'techlead',
      hookEventName: 'PreToolUse',
      status: 'working',
      toolName: 'edit_file',
      summary: 'Frontend dựng cảnh 3D Three.js & HUD telemetry',
      linkKind: 'delegation',
      modelName: 'claude-3.7-sonnet',
    },
    {
      roomId: 'auditor',
      fromRoomId: 'backend',
      hookEventName: 'PreToolUse',
      status: 'waiting',
      toolName: 'security_audit',
      summary: 'Auditor rà soát phân quyền, XSS & payload validation',
      linkKind: 'report',
      modelName: 'gemini-2.5-pro',
    },
    {
      roomId: 'qa-tester',
      fromRoomId: 'frontend',
      hookEventName: 'PreToolUse',
      status: 'working',
      toolName: 'run_command',
      summary: 'QA Tester chạy Vitest regression suite & kiểm thử tích hợp',
      linkKind: 'tool',
      modelName: 'gemini-2.5-flash',
    },
    {
      roomId: 'second-brain',
      fromRoomId: 'techlead',
      hookEventName: 'PostInvocation',
      status: 'idle',
      summary: 'Techlead hoàn tất cổng chất lượng cuối, bàn giao cho PO',
      linkKind: 'report',
      modelName: 'gemini-2.5-pro',
    },
  ],
  'bugfix-hotfix': [
    {
      roomId: 'qa-tester',
      fromRoomId: 'second-brain',
      hookEventName: 'PreToolUse',
      status: 'working',
      toolName: 'run_command',
      summary: 'QA tái hiện lỗi WebSocket reconnect trên môi trường dev',
      linkKind: 'delegation',
    },
    {
      roomId: 'backend',
      fromRoomId: 'qa-tester',
      hookEventName: 'PreToolUse',
      status: 'working',
      toolName: 'edit_file',
      summary: 'Backend vá lỗi race condition trong officeStore.ts',
      linkKind: 'report',
    },
    {
      roomId: 'frontend',
      fromRoomId: 'qa-tester',
      hookEventName: 'PreToolUse',
      status: 'working',
      toolName: 'edit_file',
      summary: 'Frontend bổ sung exponential backoff trong useOfficeSocket.ts',
      linkKind: 'report',
    },
    {
      roomId: 'qa-tester',
      fromRoomId: 'backend',
      hookEventName: 'PostToolUse',
      status: 'waiting',
      toolName: 'vitest',
      summary: 'QA xác nhận toàn bộ test pass sau hotfix',
      linkKind: 'report',
    },
    {
      roomId: 'techlead',
      fromRoomId: 'qa-tester',
      hookEventName: 'Stop',
      status: 'idle',
      summary: 'Techlead duyệt hotfix & đóng ticket',
      linkKind: 'report',
    },
  ],
  'security-audit': [
    {
      roomId: 'research',
      fromRoomId: 'second-brain',
      hookEventName: 'PreToolUse',
      status: 'working',
      toolName: 'search_web',
      summary: 'Research tra cứu CVE & khuyến nghị bảo mật Three.js/Express',
      linkKind: 'delegation',
    },
    {
      roomId: 'auditor',
      fromRoomId: 'research',
      hookEventName: 'PreToolUse',
      status: 'working',
      toolName: 'run_command',
      summary: 'Auditor kiểm tra IDOR, CORS, XSS & fail-open hook bridge',
      linkKind: 'report',
    },
    {
      roomId: 'backend',
      fromRoomId: 'auditor',
      hookEventName: 'PreToolUse',
      status: 'working',
      toolName: 'edit_file',
      summary: 'Backend bổ sung sanitize payload & giới hạn kích thước body',
      linkKind: 'delegation',
    },
    {
      roomId: 'qa-tester',
      fromRoomId: 'backend',
      hookEventName: 'PostToolUse',
      status: 'idle',
      toolName: 'vitest',
      summary: 'QA chạy kiểm thử bảo mật xác nhận không còn lỗ hổng',
      linkKind: 'report',
    },
  ],
  'error-recovery': [
    {
      roomId: 'backend',
      fromRoomId: 'second-brain',
      hookEventName: 'PreToolUse',
      status: 'working',
      toolName: 'run_command',
      summary: 'Backend chạy kiểm tra build server TypeScript',
      linkKind: 'delegation',
    },
    {
      roomId: 'backend',
      fromRoomId: 'second-brain',
      hookEventName: 'PostToolUse',
      status: 'error',
      toolName: 'run_command',
      summary: 'Lỗi: Typecheck phát hiện thiếu trường trong API response',
      linkKind: 'error',
      isError: true,
    },
    {
      roomId: 'techlead',
      fromRoomId: 'backend',
      hookEventName: 'PreToolUse',
      status: 'waiting',
      toolName: 'read_file',
      summary: 'Techlead kiểm tra diff và hướng dẫn sửa contract',
      linkKind: 'error',
    },
    {
      roomId: 'backend',
      fromRoomId: 'techlead',
      hookEventName: 'PostToolUse',
      status: 'working',
      toolName: 'edit_file',
      summary: 'Backend sửa kiểu dữ liệu khớp shared/protocol.ts',
      linkKind: 'delegation',
    },
    {
      roomId: 'qa-tester',
      fromRoomId: 'backend',
      hookEventName: 'Stop',
      status: 'idle',
      toolName: 'vitest',
      summary: 'Hệ thống phục hồi hoàn toàn — mọi kiểm thử đạt',
      linkKind: 'report',
    },
  ],
};

let offlineEventSeq = 1;

export interface OfflineStepOverride {
  roomId?: RoomId;
  hookEventName?: HookEventName;
  toolName?: string;
  isError?: boolean;
  summary?: string;
}

export function createOfflineStepEvent(
  scenarioId: DemoScenarioId,
  stepIndex: number,
  override?: OfflineStepOverride,
  nowIso: string = new Date().toISOString(),
): { event: NormalizedOfficeEvent; linkKind: LinkKind; nextStepIndex: number; totalSteps: number } {
  const steps = OFFLINE_SCENARIO_STEPS[scenarioId];
  const safeIndex = steps.length > 0 ? stepIndex % steps.length : 0;
  const spec = steps[safeIndex];

  const isError = override?.isError ?? spec.isError ?? false;
  const roomId = override?.roomId ?? spec.roomId;
  const hookEventName = override?.hookEventName ?? spec.hookEventName;
  const toolName = override?.toolName ?? spec.toolName;
  const status: AgentStatus = isError ? 'error' : spec.status;
  const linkKind: LinkKind = isError ? 'error' : (spec.linkKind ?? 'tool');

  const event: NormalizedOfficeEvent = {
    id: `offline_${Date.now()}_${offlineEventSeq++}`,
    timestamp: nowIso,
    source: 'demo',
    hookEventName,
    roomId,
    fromRoomId: spec.fromRoomId,
    status,
    conversationId: `demo_${scenarioId}`,
    toolName,
    summary:
      override?.summary ??
      (isError && override?.roomId
        ? `Cảnh báo lỗi mô phỏng tại phòng ${roomId}`
        : spec.summary),
    modelName: spec.modelName ?? 'gemini-2.5-pro',
    isError,
  };

  return {
    event,
    linkKind,
    nextStepIndex: (safeIndex + 1) % steps.length,
    totalSteps: steps.length,
  };
}

export function applyOfflineEventToSnapshot(
  snapshot: OfficeStateSnapshot,
  event: NormalizedOfficeEvent,
  options: {
    linkKind?: LinkKind;
    scenarioId?: DemoScenarioId | null;
    stepIndex?: number;
    totalSteps?: number;
    running?: boolean;
    nowMs?: number;
  } = {},
): OfficeStateSnapshot {
  const nowMs = options.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const prevRoom = snapshot.rooms[event.roomId];
  const isToolCall =
    event.hookEventName === 'PreToolUse' || event.hookEventName === 'PostToolUse';

  const updatedRooms = {
    ...snapshot.rooms,
    [event.roomId]: {
      ...prevRoom,
      status: event.status,
      activeTask: event.status === 'idle' ? null : event.summary,
      lastTool: event.toolName ?? prevRoom.lastTool,
      lastModel: event.modelName ?? prevRoom.lastModel,
      activeConversationId: event.conversationId,
      toolCallCount: prevRoom.toolCallCount + (isToolCall ? 1 : 0),
      errorCount: prevRoom.errorCount + (event.isError ? 1 : 0),
      lastUpdatedAt: event.timestamp,
    },
  };

  // Prune expired active links and optionally add a new link
  const validLinks: ActiveLink[] = snapshot.activeLinks.filter(
    (link) => Date.parse(link.expiresAt) > nowMs,
  );

  if (event.fromRoomId && event.fromRoomId !== event.roomId) {
    validLinks.push({
      id: `link_${event.id}`,
      fromRoomId: event.fromRoomId,
      toRoomId: event.roomId,
      label: event.toolName ?? event.hookEventName,
      startedAt: nowIso,
      expiresAt: new Date(nowMs + 4200).toISOString(),
      kind: options.linkKind ?? (event.isError ? 'error' : 'delegation'),
    });
  }

  const activeRoomsCount = ROOM_IDS.reduce((count, id) => {
    return updatedRooms[id].status !== 'idle' ? count + 1 : count;
  }, 0);

  const recentEvents = [event, ...snapshot.recentEvents].slice(0, 60);

  return {
    ...snapshot,
    mode: 'demo',
    rooms: updatedRooms,
    activeLinks: validLinks.slice(-12),
    kpis: {
      ...snapshot.kpis,
      totalEvents: snapshot.kpis.totalEvents + 1,
      totalToolCalls: snapshot.kpis.totalToolCalls + (isToolCall ? 1 : 0),
      activeRoomsCount,
      errorCount: snapshot.kpis.errorCount + (event.isError ? 1 : 0),
      eventsPerMinute: Math.min(99, recentEvents.length * 2),
      lastEventAt: event.timestamp,
    },
    recentEvents,
    demo: {
      running: options.running ?? snapshot.demo.running,
      scenarioId:
        options.scenarioId !== undefined
          ? options.scenarioId
          : snapshot.demo.scenarioId,
      stepIndex: options.stepIndex ?? snapshot.demo.stepIndex,
      totalSteps: options.totalSteps ?? snapshot.demo.totalSteps,
    },
    serverTime: nowIso,
  };
}

export function getStatusLabel(status: AgentStatus): string {
  switch (status) {
    case 'working':
      return 'Đang xử lý';
    case 'waiting':
      return 'Chờ phản hồi';
    case 'error':
      return 'Lỗi';
    case 'idle':
    default:
      return 'Sẵn sàng';
  }
}

export function getStatusColorHex(status: AgentStatus): string {
  switch (status) {
    case 'working':
      return '#38bdf8';
    case 'waiting':
      return '#f59e0b';
    case 'error':
      return '#ef4444';
    case 'idle':
    default:
      return '#64748b';
  }
}

export function formatEventTime(isoTimestamp: string): string {
  try {
    const date = new Date(isoTimestamp);
    if (Number.isNaN(date.getTime())) return '--:--:--';
    return date.toLocaleTimeString('vi-VN', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '--:--:--';
  }
}

export function formatUptime(uptimeSec: number): string {
  const safe = Math.max(0, Math.floor(uptimeSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isAgentStatus(value: unknown): value is AgentStatus {
  return (
    typeof value === 'string' &&
    (AGENT_STATUSES as readonly string[]).includes(value)
  );
}

export function sanitizeEvent(raw: unknown): NormalizedOfficeEvent | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !isRoomId(raw.roomId)) return null;

  return {
    id: raw.id,
    timestamp:
      typeof raw.timestamp === 'string'
        ? raw.timestamp
        : new Date().toISOString(),
    source: raw.source === 'hook' ? 'hook' : 'demo',
    hookEventName: isHookEventName(raw.hookEventName)
      ? raw.hookEventName
      : 'PostToolUse',
    roomId: raw.roomId,
    fromRoomId: isRoomId(raw.fromRoomId) ? raw.fromRoomId : undefined,
    status: isAgentStatus(raw.status) ? raw.status : 'idle',
    conversationId:
      typeof raw.conversationId === 'string' ? raw.conversationId : 'unknown',
    toolName: typeof raw.toolName === 'string' ? raw.toolName : undefined,
    summary: typeof raw.summary === 'string' ? raw.summary : '',
    modelName: typeof raw.modelName === 'string' ? raw.modelName : undefined,
    durationMs: typeof raw.durationMs === 'number' ? raw.durationMs : undefined,
    isError: Boolean(raw.isError),
  };
}

export function sanitizeSnapshot(raw: unknown): OfficeStateSnapshot | null {
  if (!isRecord(raw) || !isRecord(raw.rooms)) return null;

  const fallback = createInitialSnapshot();
  const safeRooms = { ...fallback.rooms };

  for (const id of ROOM_IDS) {
    const rawRoom = raw.rooms[id];
    if (isRecord(rawRoom)) {
      safeRooms[id] = {
        id,
        status: isAgentStatus(rawRoom.status) ? rawRoom.status : 'idle',
        activeTask:
          typeof rawRoom.activeTask === 'string' ? rawRoom.activeTask : null,
        lastTool: typeof rawRoom.lastTool === 'string' ? rawRoom.lastTool : null,
        lastModel:
          typeof rawRoom.lastModel === 'string' ? rawRoom.lastModel : null,
        activeConversationId:
          typeof rawRoom.activeConversationId === 'string'
            ? rawRoom.activeConversationId
            : null,
        toolCallCount:
          typeof rawRoom.toolCallCount === 'number' ? rawRoom.toolCallCount : 0,
        errorCount:
          typeof rawRoom.errorCount === 'number' ? rawRoom.errorCount : 0,
        lastUpdatedAt:
          typeof rawRoom.lastUpdatedAt === 'string'
            ? rawRoom.lastUpdatedAt
            : fallback.serverTime,
      };
    }
  }

  const rawLinks = Array.isArray(raw.activeLinks) ? raw.activeLinks : [];
  const safeLinks: ActiveLink[] = rawLinks.filter(
    (link): link is ActiveLink =>
      isRecord(link) &&
      typeof link.id === 'string' &&
      isRoomId(link.fromRoomId) &&
      isRoomId(link.toRoomId) &&
      typeof link.expiresAt === 'string',
  );

  const rawEvents = Array.isArray(raw.recentEvents) ? raw.recentEvents : [];
  const safeEvents = rawEvents
    .map((evt) => sanitizeEvent(evt))
    .filter((evt): evt is NormalizedOfficeEvent => evt !== null);

  const rawKpis = isRecord(raw.kpis) ? raw.kpis : {};
  const rawDemo = isRecord(raw.demo) ? raw.demo : {};

  return {
    mode: raw.mode === 'demo' ? 'demo' : 'live',
    connectedClients:
      typeof raw.connectedClients === 'number' ? raw.connectedClients : 0,
    rooms: safeRooms,
    activeLinks: safeLinks,
    kpis: {
      totalEvents:
        typeof rawKpis.totalEvents === 'number' ? rawKpis.totalEvents : 0,
      totalToolCalls:
        typeof rawKpis.totalToolCalls === 'number' ? rawKpis.totalToolCalls : 0,
      activeRoomsCount:
        typeof rawKpis.activeRoomsCount === 'number'
          ? rawKpis.activeRoomsCount
          : 0,
      errorCount:
        typeof rawKpis.errorCount === 'number' ? rawKpis.errorCount : 0,
      uptimeSec: typeof rawKpis.uptimeSec === 'number' ? rawKpis.uptimeSec : 0,
      eventsPerMinute:
        typeof rawKpis.eventsPerMinute === 'number'
          ? rawKpis.eventsPerMinute
          : 0,
      lastEventAt:
        typeof rawKpis.lastEventAt === 'string' ? rawKpis.lastEventAt : null,
    },
    recentEvents: safeEvents,
    demo: {
      running: Boolean(rawDemo.running),
      scenarioId: isDemoScenarioId(rawDemo.scenarioId)
        ? rawDemo.scenarioId
        : null,
      stepIndex: typeof rawDemo.stepIndex === 'number' ? rawDemo.stepIndex : 0,
      totalSteps:
        typeof rawDemo.totalSteps === 'number' ? rawDemo.totalSteps : 0,
    },
    serverTime:
      typeof raw.serverTime === 'string' ? raw.serverTime : fallback.serverTime,
  };
}
