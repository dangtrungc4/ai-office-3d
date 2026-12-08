import {
  isRoomId,
  type AgentStatus,
  type LinkKind,
  type RawHookPayload,
  type RoomId,
} from "../../shared/protocol";

export interface HookMapResult {
  roomId: RoomId;
  fromRoomId?: RoomId;
  targetRoomId?: RoomId;
  linkKind?: LinkKind;
  linkLabel?: string;
  status: AgentStatus;
  isError: boolean;
  summary: string;
  shouldUpdateCache: boolean;
}

const RESEARCH_TOOL_PREFIXES = ["browser_", "fetch_"];
const RESEARCH_TOOL_EXACT = new Set([
  "search_web",
  "read_url_content",
  "web_search",
]);

const DELEGATION_TOOLS = new Set(["invoke_subagent", "send_message"]);

const SENSITIVE_KEY_VALUE_RE =
  /\b([A-Za-z0-9_.-]*(?:token|secret|password|passwd|pwd|api[_-]?key|apikey|credential|private[_-]?key|auth(?:orization)?))\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi;
const AUTH_HEADER_RE =
  /\bAuthorization\s*:\s*(?:Bearer|Basic|Token|ApiKey)\s+\S+/gi;
const BEARER_OR_BASIC_RE = /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/-]+=*/gi;
const CLI_SECRET_FLAG_RE =
  /(--(?:token|password|passwd|secret|api[-_]?key|apikey|auth))\s+(?:"[^"]*"|'[^']*'|[^\s]+)/gi;
const URL_CREDENTIALS_RE =
  /([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^/\s:@]+):([^/\s@]+)@/g;
const KNOWN_TOKEN_RE =
  /\b(?:AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9_]+|github_pat_[A-Za-z0-9_]+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|(?:sk|glpat|xoxb|AIza)[A-Za-z0-9_-]{12,})\b/g;

export function sanitizeText(raw: string, maxLength = 100): string {
  const cleaned = raw
    .replace(AUTH_HEADER_RE, "Authorization: [REDACTED]")
    .replace(BEARER_OR_BASIC_RE, "[REDACTED]")
    .replace(URL_CREDENTIALS_RE, "$1[REDACTED]@")
    .replace(CLI_SECRET_FLAG_RE, "$1 [REDACTED]")
    .replace(SENSITIVE_KEY_VALUE_RE, "$1=[REDACTED]")
    .replace(KNOWN_TOKEN_RE, "[REDACTED]")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length <= maxLength) {
    return cleaned;
  }
  return `${cleaned.slice(0, Math.max(0, maxLength - 3))}...`;
}

const SENSITIVE_PATH_RE =
  /(?:^|\/)(?:\.ssh\/|\.aws\/|\.env(?:\.[^/]+)?$|id_rsa[^/]*$|id_ed25519[^/]*$|[^/]+\.(?:pem|key)$)/i;

export function shortenPath(rawPath: string): string {
  const normalized = rawPath.replace(/\\/g, "/").trim();

  if (SENSITIVE_PATH_RE.test(normalized)) {
    return "[REDACTED_PATH]";
  }

  const knownMarkers = [
    "server/",
    "scripts/",
    "src/",
    "tests/",
    "shared/",
    "docs/",
    ".agents/",
    "PROJECT_CONTEXT.md",
    "index.html",
    "package.json",
  ];

  for (const marker of knownMarkers) {
    const idx = normalized.indexOf(marker);
    if (idx !== -1) {
      return normalized.slice(idx);
    }
  }

  const anonymized = normalized
    .replace(/^[A-Za-z]:\/Users\/[^/]+\//i, "~/")
    .replace(/^\/(?:Users|home)\/[^/]+\//, "~/");

  const parts = anonymized.split("/").filter(Boolean);
  if (parts.length <= 3) {
    return anonymized;
  }
  return parts.slice(-3).join("/");
}

function mapTextToRoom(text: string): RoomId | undefined {
  const lower = text.toLowerCase();

  if (
    lower.includes("auditor") ||
    lower.includes("security") ||
    lower.includes("idor") ||
    lower.includes("npm audit") ||
    lower.includes("bandit")
  ) {
    return "auditor";
  }

  if (
    lower.includes("qa-tester") ||
    /\bqa\b/.test(lower) ||
    lower.includes("tests/") ||
    lower.includes("vitest") ||
    lower.includes("playwright") ||
    lower.includes("npm test") ||
    lower.includes("pytest")
  ) {
    return "qa-tester";
  }

  if (
    lower.includes("techlead") ||
    lower.includes("tech-lead") ||
    lower.includes("architecture") ||
    lower.includes("eslint") ||
    /\btsc\b/.test(lower) ||
    lower.includes("vite build") ||
    /\bgit\s+/.test(lower)
  ) {
    return "techlead";
  }

  if (
    lower.includes("frontend") ||
    lower.includes("src/") ||
    lower.includes("index.html") ||
    lower.includes("components") ||
    lower.includes("scene")
  ) {
    return "frontend";
  }

  if (
    lower.includes("backend") ||
    lower.includes("server/") ||
    lower.includes("scripts/") ||
    lower.includes(".agents/hooks.json") ||
    lower.includes("tsx") ||
    lower.includes("node scripts/") ||
    /curl\s+.*\/api/.test(lower) ||
    /\bapi\b/.test(lower)
  ) {
    return "backend";
  }

  if (lower.includes("research") || lower.includes("browser")) {
    return "research";
  }

  if (
    /\bba\b/.test(lower) ||
    lower.includes("business analyst") ||
    lower.includes("docs/") ||
    lower.includes("project_context.md") ||
    lower.includes("specs")
  ) {
    return "ba";
  }

  if (
    /\bpo\b/.test(lower) ||
    lower.includes("second-brain") ||
    lower.includes("second_brain") ||
    lower.includes("product owner")
  ) {
    return "second-brain";
  }

  return undefined;
}

function collectArgPaths(args?: Record<string, unknown>): string[] {
  if (!args) return [];
  const candidateKeys = [
    "Path",
    "path",
    "TargetFile",
    "targetFile",
    "DirectoryPath",
    "directoryPath",
    "PathsToSearch",
    "pathsToSearch",
    "file",
    "files",
  ];

  const results: string[] = [];
  for (const key of candidateKeys) {
    const val = args[key];
    if (typeof val === "string" && val.trim()) {
      results.push(val);
    } else if (Array.isArray(val)) {
      for (const item of val) {
        if (typeof item === "string" && item.trim()) {
          results.push(item);
        }
      }
    }
  }
  return results;
}

function extractCommandLine(
  args?: Record<string, unknown>,
): string | undefined {
  if (!args) return undefined;
  const val = args.CommandLine ?? args.commandLine ?? args.command ?? args.cmd;
  return typeof val === "string" && val.trim() ? val : undefined;
}

function detectRoomFromArgsAndAgent(
  payload: RawHookPayload,
): RoomId | undefined {
  if (payload.agentName) {
    const fromAgent = mapTextToRoom(payload.agentName);
    if (fromAgent) return fromAgent;
  }

  const args = payload.toolCall?.args;
  const command = extractCommandLine(args);
  if (command) {
    const fromCmd = mapTextToRoom(command);
    if (fromCmd) return fromCmd;
  }

  const paths = collectArgPaths(args);
  for (const p of paths) {
    const fromPath = mapTextToRoom(p);
    if (fromPath) return fromPath;
  }

  return undefined;
}

function isResearchTool(toolName?: string): boolean {
  if (!toolName) return false;
  if (RESEARCH_TOOL_EXACT.has(toolName)) return true;
  return RESEARCH_TOOL_PREFIXES.some((prefix) => toolName.startsWith(prefix));
}

function extractDelegationTarget(
  args?: Record<string, unknown>,
): RoomId | undefined {
  if (!args) return undefined;
  const candidateFields = [
    args.Recipient,
    args.recipient,
    args.agent,
    args.subagent,
    args.role,
    args.target,
    args.Message,
    args.message,
  ];

  for (const value of candidateFields) {
    if (typeof value === "string" && value.trim()) {
      const trimmed = value.trim();
      if (isRoomId(trimmed)) {
        return trimmed;
      }
      const mapped = mapTextToRoom(trimmed);
      if (mapped) return mapped;
    }
  }

  return undefined;
}

function resolveStatus(payload: RawHookPayload): {
  status: AgentStatus;
  isError: boolean;
} {
  const hasError =
    Boolean(payload.error) || payload.terminationReason === "error";
  if (hasError) {
    return { status: "error", isError: true };
  }

  switch (payload.hookEventName) {
    case "SessionStart":
    case "PreToolUse":
    case "PreInvocation":
      return { status: "working", isError: false };
    case "PostToolUse":
    case "PostInvocation":
      return { status: "waiting", isError: false };
    case "Stop":
      return { status: "idle", isError: false };
  }
}

function buildSummary(payload: RawHookPayload, targetRoomId?: RoomId): string {
  if (payload.error) {
    const errMsg =
      typeof payload.error === "string"
        ? payload.error
        : (payload.error.message ??
          payload.error.code ??
          "Tool execution failed");
    const prefix = payload.toolCall?.name
      ? `${payload.toolCall.name} error: `
      : "Error: ";
    return sanitizeText(`${prefix}${errMsg}`, 110);
  }

  if (payload.detail && payload.detail.trim()) {
    return sanitizeText(payload.detail, 110);
  }

  const toolName = payload.toolCall?.name;
  const args = payload.toolCall?.args;

  if (toolName) {
    if (DELEGATION_TOOLS.has(toolName) && targetRoomId) {
      return sanitizeText(`${toolName} -> ${targetRoomId}`, 100);
    }

    const command = extractCommandLine(args);
    if (command) {
      return sanitizeText(`${toolName}: ${command}`, 100);
    }

    const paths = collectArgPaths(args);
    if (paths.length > 0) {
      return sanitizeText(`${toolName} -> ${shortenPath(paths[0])}`, 100);
    }

    const queryOrUrl = args?.Query ?? args?.query ?? args?.Url ?? args?.url;
    if (typeof queryOrUrl === "string" && queryOrUrl.trim()) {
      return sanitizeText(`${toolName}: ${queryOrUrl}`, 100);
    }

    return sanitizeText(toolName, 80);
  }

  if (payload.terminationReason) {
    return sanitizeText(
      `${payload.hookEventName} (${payload.terminationReason})`,
      90,
    );
  }

  return payload.hookEventName;
}

export function mapHookToOffice(
  payload: RawHookPayload,
  conversationCache: ReadonlyMap<string, RoomId>,
): HookMapResult {
  const { status, isError } = resolveStatus(payload);
  const cachedRoom = payload.conversationId
    ? conversationCache.get(payload.conversationId)
    : undefined;
  const explicitFrom = isRoomId(payload.fromRoomHint)
    ? payload.fromRoomHint
    : undefined;
  const toolName = payload.toolCall?.name;

  // 1. Explicit override
  if (isRoomId(payload.roomHint)) {
    const roomId = payload.roomHint;
    const fromRoomId =
      explicitFrom ??
      (cachedRoom && cachedRoom !== roomId ? cachedRoom : undefined);
    const linkKind: LinkKind | undefined = isError
      ? "error"
      : fromRoomId
        ? "delegation"
        : undefined;

    return {
      roomId,
      fromRoomId,
      linkKind,
      linkLabel: fromRoomId
        ? sanitizeText(toolName ?? payload.hookEventName, 40)
        : undefined,
      status,
      isError,
      summary: buildSummary(payload),
      shouldUpdateCache: true,
    };
  }

  // 2. Browser / Research tools
  if (isResearchTool(toolName)) {
    const fromRoomId =
      explicitFrom ??
      (cachedRoom && cachedRoom !== "research" ? cachedRoom : undefined);
    return {
      roomId: "research",
      fromRoomId,
      linkKind: isError ? "error" : fromRoomId ? "tool" : undefined,
      linkLabel: fromRoomId
        ? sanitizeText(toolName ?? "research", 40)
        : undefined,
      status,
      isError,
      summary: buildSummary(payload),
      shouldUpdateCache: !cachedRoom || cachedRoom === "second-brain",
    };
  }

  // 3. Subagent / Message delegation
  if (toolName && DELEGATION_TOOLS.has(toolName)) {
    const originRoom: RoomId =
      cachedRoom ?? detectRoomFromArgsAndAgent(payload) ?? "second-brain";
    const targetRoomId = extractDelegationTarget(payload.toolCall?.args);

    return {
      roomId: originRoom,
      fromRoomId: explicitFrom,
      targetRoomId:
        targetRoomId && targetRoomId !== originRoom ? targetRoomId : undefined,
      linkKind: isError
        ? "error"
        : targetRoomId === "second-brain"
          ? "report"
          : "delegation",
      linkLabel: sanitizeText(toolName, 40),
      status: isError ? "error" : "waiting",
      isError,
      summary: buildSummary(payload, targetRoomId),
      shouldUpdateCache: !cachedRoom,
    };
  }

  // 4 & 5. Path, Command, AgentName heuristics + Conversation cache
  const detectedRoom = detectRoomFromArgsAndAgent(payload);
  if (detectedRoom) {
    const fromRoomId =
      explicitFrom ??
      (cachedRoom && cachedRoom !== detectedRoom ? cachedRoom : undefined);
    const shouldUpdateCache = !cachedRoom || cachedRoom === "second-brain";

    return {
      roomId: detectedRoom,
      fromRoomId,
      linkKind: isError ? "error" : fromRoomId ? "tool" : undefined,
      linkLabel: fromRoomId
        ? sanitizeText(toolName ?? payload.hookEventName, 40)
        : undefined,
      status,
      isError,
      summary: buildSummary(payload),
      shouldUpdateCache,
    };
  }

  // 6. Conversation cache or fallback to second-brain
  const fallbackRoom: RoomId = cachedRoom ?? "second-brain";
  return {
    roomId: fallbackRoom,
    fromRoomId: explicitFrom,
    linkKind: isError && explicitFrom ? "error" : undefined,
    status,
    isError,
    summary: buildSummary(payload),
    shouldUpdateCache: !cachedRoom,
  };
}
