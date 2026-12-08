export const ROOM_IDS = [
  "second-brain",
  "ba",
  "techlead",
  "backend",
  "frontend",
  "auditor",
  "qa-tester",
  "research",
] as const;

export type RoomId = (typeof ROOM_IDS)[number];

export const AGENT_STATUSES = ["idle", "working", "waiting", "error"] as const;
export type AgentStatus = (typeof AGENT_STATUSES)[number];

export const HOOK_EVENT_NAMES = [
  "SessionStart",
  "PreToolUse",
  "PostToolUse",
  "PreInvocation",
  "PostInvocation",
  "Stop",
] as const;

export type HookEventName = (typeof HOOK_EVENT_NAMES)[number];

export type OfficeMode = "live" | "demo";

export type EventSource = "hook" | "demo";

export type LinkKind = "delegation" | "tool" | "report" | "error";

export type DemoScenarioId =
  | "feature-pipeline"
  | "bugfix-hotfix"
  | "security-audit"
  | "error-recovery";

export interface RoomDefinition {
  id: RoomId;
  name: string;
  shortLabel: string;
  role: string;
  description: string;
  accentColor: string;
  /** World coordinates [x, y, z] in the 3D scene */
  position: [number, number, number];
  /** Floor footprint [width, depth] in world units */
  size: [number, number];
  isHub?: boolean;
}

export const ROOM_DEFINITIONS: Record<RoomId, RoomDefinition> = {
  "second-brain": {
    id: "second-brain",
    name: "Phòng Điều Phối (PO)",
    shortLabel: "PO HUB",
    role: "Product Owner / Orchestrator",
    description:
      "Trung tâm điều phối tổng thể, nhận yêu cầu, giao việc tới các phòng chuyên môn và tổng hợp kết quả.",
    accentColor: "#38bdf8",
    position: [0, 0, 0],
    size: [5.6, 5.6],
    isHub: true,
  },
  ba: {
    id: "ba",
    name: "Phòng Nghiệp Vụ (BA)",
    shortLabel: "BA",
    role: "Business Analyst",
    description:
      "Làm rõ yêu cầu, xác định tiêu chí chấp nhận và phân tích dữ liệu nghiệp vụ.",
    accentColor: "#a855f7",
    position: [-9.2, 0, -7.2],
    size: [4.6, 4.2],
  },
  techlead: {
    id: "techlead",
    name: "Phòng Kiến Trúc (Techlead)",
    shortLabel: "TECHLEAD",
    role: "Technical Lead",
    description:
      "Thiết kế kiến trúc, review code, tối ưu hiệu năng, quản lý Git và cổng chất lượng cuối.",
    accentColor: "#f59e0b",
    position: [0, 0, -9.8],
    size: [4.8, 4.2],
  },
  research: {
    id: "research",
    name: "Phòng Nghiên Cứu (Research)",
    shortLabel: "RESEARCH",
    role: "Docs & Web Intelligence",
    description:
      "Tìm kiếm tài liệu, tra cứu web, đánh giá thư viện và thử nghiệm kỹ thuật mới.",
    accentColor: "#06b6d4",
    position: [9.2, 0, -7.2],
    size: [4.6, 4.2],
  },
  backend: {
    id: "backend",
    name: "Phòng Backend & API",
    shortLabel: "BACKEND",
    role: "Backend Engineer",
    description:
      "Phát triển REST API, WebSocket hub, logic máy chủ, xử lý trạng thái và hook bridge.",
    accentColor: "#10b981",
    position: [-10.4, 0, 1.6],
    size: [4.8, 4.4],
  },
  frontend: {
    id: "frontend",
    name: "Phòng Frontend & UI",
    shortLabel: "FRONTEND",
    role: "Frontend Engineer",
    description:
      "Xây dựng giao diện 3D Three.js, bảng điều khiển HUD và trải nghiệm tương tác người dùng.",
    accentColor: "#ec4899",
    position: [10.4, 0, 1.6],
    size: [4.8, 4.4],
  },
  auditor: {
    id: "auditor",
    name: "Phòng Bảo Mật (Auditor)",
    shortLabel: "AUDITOR",
    role: "Security Auditor",
    description:
      "Kiểm tra bảo mật (chỉ đọc), rà soát phân quyền, IDOR và xác thực dữ liệu đầu vào.",
    accentColor: "#ef4444",
    position: [-6.8, 0, 9.2],
    size: [4.6, 4.2],
  },
  "qa-tester": {
    id: "qa-tester",
    name: "Phòng Kiểm Thử (QA)",
    shortLabel: "QA",
    role: "QA Tester",
    description:
      "Lập kế hoạch kiểm thử, chạy test tự động, kiểm thử hồi quy và tái hiện lỗi.",
    accentColor: "#84cc16",
    position: [6.8, 0, 9.2],
    size: [4.6, 4.2],
  },
};

export const ROOM_LIST: readonly RoomDefinition[] = ROOM_IDS.map(
  (id) => ROOM_DEFINITIONS[id],
);

export interface DemoScenarioInfo {
  id: DemoScenarioId;
  label: string;
  description: string;
}

export const DEMO_SCENARIOS: readonly DemoScenarioInfo[] = [
  {
    id: "feature-pipeline",
    label: "Feature Pipeline",
    description:
      "PO -> BA -> Techlead -> Backend + Frontend -> Auditor -> QA -> Quality Gate",
  },
  {
    id: "bugfix-hotfix",
    label: "Bugfix Flow",
    description:
      "QA repro -> Backend/Frontend fix -> QA verification -> Techlead sign-off",
  },
  {
    id: "security-audit",
    label: "Security Audit",
    description:
      "PO -> Research & Auditor scan -> Backend hardening -> QA check",
  },
  {
    id: "error-recovery",
    label: "Error & Recovery",
    description:
      "Simulates a tool failure alert and recovery back to working/idle",
  },
];

export interface RawHookToolCall {
  id?: string;
  name?: string;
  args?: Record<string, unknown>;
}

export interface HookErrorPayload {
  message?: string;
  code?: string;
}

export interface RawHookPayload {
  hookEventName: HookEventName;
  conversationId?: string;
  parentConversationId?: string;
  workspacePaths?: string[];
  modelName?: string;
  cwd?: string;
  timestamp?: string;
  toolCall?: RawHookToolCall;
  toolResponse?: unknown;
  error?: string | HookErrorPayload | null;
  terminationReason?: string;
  agentName?: string;
  /** Optional metadata used by demo simulator or test harness */
  source?: EventSource;
  roomHint?: RoomId;
  fromRoomHint?: RoomId;
  detail?: string;
}

export interface NormalizedOfficeEvent {
  id: string;
  timestamp: string;
  source: EventSource;
  hookEventName: HookEventName;
  roomId: RoomId;
  fromRoomId?: RoomId;
  status: AgentStatus;
  conversationId: string;
  toolName?: string;
  summary: string;
  modelName?: string;
  durationMs?: number;
  isError: boolean;
}

export interface RoomState {
  id: RoomId;
  status: AgentStatus;
  activeTask: string | null;
  lastTool: string | null;
  lastModel: string | null;
  activeConversationId: string | null;
  toolCallCount: number;
  errorCount: number;
  lastUpdatedAt: string;
}

export interface ActiveLink {
  id: string;
  fromRoomId: RoomId;
  toRoomId: RoomId;
  label: string;
  startedAt: string;
  expiresAt: string;
  kind: LinkKind;
}

export interface OfficeKpiSnapshot {
  totalEvents: number;
  totalToolCalls: number;
  activeRoomsCount: number;
  errorCount: number;
  uptimeSec: number;
  eventsPerMinute: number;
  lastEventAt: string | null;
}

export interface DemoState {
  running: boolean;
  scenarioId: DemoScenarioId | null;
  stepIndex: number;
  totalSteps: number;
}

export interface OfficeStateSnapshot {
  mode: OfficeMode;
  connectedClients: number;
  rooms: Record<RoomId, RoomState>;
  activeLinks: ActiveLink[];
  kpis: OfficeKpiSnapshot;
  recentEvents: NormalizedOfficeEvent[];
  demo: DemoState;
  serverTime: string;
}

export type WsServerMessage =
  | {
      type: "snapshot";
      payload: OfficeStateSnapshot;
    }
  | {
      type: "event";
      payload: {
        event: NormalizedOfficeEvent;
        state: OfficeStateSnapshot;
      };
    }
  | {
      type: "pong";
      payload: {
        serverTime: string;
      };
    };

export type WsClientMessage = { type: "ping" } | { type: "request_snapshot" };

export interface ApiHealthResponse {
  ok: true;
  service: string;
  version: string;
  uptimeSec: number;
  wsClients: number;
}

export interface ApiHooksResponse {
  ok: true;
  event: NormalizedOfficeEvent;
}

export interface ApiStateResponse {
  ok: true;
  state: OfficeStateSnapshot;
}

export interface ApiStepResponse {
  ok: true;
  event: NormalizedOfficeEvent;
  state: OfficeStateSnapshot;
}

export interface ApiErrorResponse {
  ok: false;
  error: string;
}

export function isRoomId(value: unknown): value is RoomId {
  return (
    typeof value === "string" && (ROOM_IDS as readonly string[]).includes(value)
  );
}

export function isHookEventName(value: unknown): value is HookEventName {
  return (
    typeof value === "string" &&
    (HOOK_EVENT_NAMES as readonly string[]).includes(value)
  );
}

export function isDemoScenarioId(value: unknown): value is DemoScenarioId {
  return (
    typeof value === "string" &&
    DEMO_SCENARIOS.some((scenario) => scenario.id === value)
  );
}

export function createInitialRooms(
  nowIso: string = new Date().toISOString(),
): Record<RoomId, RoomState> {
  return {
    "second-brain": createIdleRoom("second-brain", nowIso),
    ba: createIdleRoom("ba", nowIso),
    techlead: createIdleRoom("techlead", nowIso),
    backend: createIdleRoom("backend", nowIso),
    frontend: createIdleRoom("frontend", nowIso),
    auditor: createIdleRoom("auditor", nowIso),
    "qa-tester": createIdleRoom("qa-tester", nowIso),
    research: createIdleRoom("research", nowIso),
  };
}

function createIdleRoom(id: RoomId, nowIso: string): RoomState {
  return {
    id,
    status: "idle",
    activeTask: null,
    lastTool: null,
    lastModel: null,
    activeConversationId: null,
    toolCallCount: 0,
    errorCount: 0,
    lastUpdatedAt: nowIso,
  };
}

export function createInitialSnapshot(
  nowIso: string = new Date().toISOString(),
): OfficeStateSnapshot {
  return {
    mode: "live",
    connectedClients: 0,
    rooms: createInitialRooms(nowIso),
    activeLinks: [],
    kpis: {
      totalEvents: 0,
      totalToolCalls: 0,
      activeRoomsCount: 0,
      errorCount: 0,
      uptimeSec: 0,
      eventsPerMinute: 0,
      lastEventAt: null,
    },
    recentEvents: [],
    demo: {
      running: false,
      scenarioId: null,
      stepIndex: 0,
      totalSteps: 0,
    },
    serverTime: nowIso,
  };
}
