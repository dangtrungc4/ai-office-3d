// Skeleton hook bridge for Antigravity hooks (.agents/hooks.json).
// Backend agent will complete POST forwarding to http://127.0.0.1:3001/api/hooks with <= 1200ms timeout.
// Must ALWAYS stay fail-open (exit 0) and print valid JSON to stdout.

const chunks = [];
for await (const chunk of process.stdin) {
  chunks.push(chunk);
}

const rawInput = Buffer.concat(chunks).toString('utf8').trim();
let parsed = {};
try {
  parsed = rawInput ? JSON.parse(rawInput) : {};
} catch {
  parsed = {};
}

const eventName = parsed.hookEventName ?? process.argv[2] ?? '';
if (eventName === 'PreToolUse') {
  process.stdout.write('{"decision":"allow"}\n');
} else {
  process.stdout.write('{}\n');
}
