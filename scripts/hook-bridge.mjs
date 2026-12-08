// Pure Node ESM hook bridge for Antigravity hooks (.agents/hooks.json).
// Forwards whitelisted stdin hook fields to http://127.0.0.1:3001/api/hooks with 1000ms timeout.
// ALWAYS fail-open: exit 0 and write valid JSON to stdout even if server is offline or stdin hangs.

const HOOK_ENDPOINT = process.env.AI_OFFICE_HOOK_URL ?? 'http://127.0.0.1:3001/api/hooks';
const TIMEOUT_MS = 1000;
const SAFETY_EXIT_MS = 1400;
const MAX_STDIN_BYTES = 256 * 1024;

const STRIPPED_ARG_KEYS = new Set([
  'CodeContent',
  'ReplacementContent',
  'Content',
  'Replacement',
  'Target',
  'body',
  'env',
]);

function writeDecisionAndExit(hookEventName) {
  if (hookEventName === 'PreToolUse') {
    process.stdout.write('{"decision":"allow"}\n');
  } else {
    process.stdout.write('{}\n');
  }
  process.exit(0);
}

function sanitizeToolCall(rawToolCall) {
  if (!rawToolCall || typeof rawToolCall !== 'object' || Array.isArray(rawToolCall)) {
    return undefined;
  }

  const sanitized = {};
  if (typeof rawToolCall.id === 'string') sanitized.id = rawToolCall.id;
  if (typeof rawToolCall.name === 'string') sanitized.name = rawToolCall.name;

  if (rawToolCall.args && typeof rawToolCall.args === 'object' && !Array.isArray(rawToolCall.args)) {
    const cleanArgs = {};
    for (const [k, v] of Object.entries(rawToolCall.args)) {
      if (!STRIPPED_ARG_KEYS.has(k)) {
        cleanArgs[k] = v;
      }
    }
    sanitized.args = cleanArgs;
  }

  return sanitized;
}

function buildWhitelistedPayload(parsed, hookEventName) {
  const payload = { hookEventName };
  const stringFields = [
    'conversationId',
    'parentConversationId',
    'modelName',
    'cwd',
    'timestamp',
    'agentName',
    'terminationReason',
  ];

  for (const field of stringFields) {
    if (typeof parsed[field] === 'string') {
      payload[field] = parsed[field];
    }
  }

  if (Array.isArray(parsed.workspacePaths)) {
    payload.workspacePaths = parsed.workspacePaths.filter((p) => typeof p === 'string').slice(0, 10);
  }

  if (parsed.error !== undefined && parsed.error !== null) {
    payload.error = parsed.error;
  }

  const toolCall = sanitizeToolCall(parsed.toolCall);
  if (toolCall) {
    payload.toolCall = toolCall;
  }

  return payload;
}

const argvEvent = (process.argv[2] ?? '').trim();
let finished = false;

const safetyTimer = setTimeout(() => {
  if (!finished) {
    finished = true;
    writeDecisionAndExit(argvEvent);
  }
}, SAFETY_EXIT_MS);
safetyTimer.unref();

async function main() {
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of process.stdin) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes <= MAX_STDIN_BYTES) {
      chunks.push(buf);
    } else {
      break;
    }
  }

  const rawInput = Buffer.concat(chunks).toString('utf8').trim();
  let parsed = {};
  try {
    const maybeObj = rawInput ? JSON.parse(rawInput) : {};
    if (maybeObj && typeof maybeObj === 'object' && !Array.isArray(maybeObj)) {
      parsed = maybeObj;
    }
  } catch {
    parsed = {};
  }

  const hookEventName =
    typeof parsed.hookEventName === 'string' && parsed.hookEventName.trim()
      ? parsed.hookEventName.trim()
      : argvEvent;

  if (hookEventName) {
    const whitelisted = buildWhitelistedPayload(parsed, hookEventName);
    try {
      await fetch(HOOK_ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(whitelisted),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      // Fail-open: ignore network errors or timeouts
    }
  }

  if (!finished) {
    finished = true;
    clearTimeout(safetyTimer);
    writeDecisionAndExit(hookEventName);
  }
}

try {
  await main();
} catch {
  if (!finished) {
    finished = true;
    clearTimeout(safetyTimer);
    writeDecisionAndExit(argvEvent);
  }
}
