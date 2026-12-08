import type {
  DemoScenarioId,
  HookEventName,
  NormalizedOfficeEvent,
  OfficeStateSnapshot,
  RawHookPayload,
  RoomId,
} from '../../shared/protocol';
import { OfficeStore } from '../state/officeStore';

export interface DemoStepOptions {
  scenarioId?: DemoScenarioId;
  roomId?: RoomId;
  hookEventName?: HookEventName;
  toolName?: string;
  isError?: boolean;
}

const SCENARIO_STEPS: Record<DemoScenarioId, readonly RawHookPayload[]> = {
  'feature-pipeline': [
    {
      hookEventName: 'SessionStart',
      conversationId: 'demo_feature_po',
      roomHint: 'second-brain',
      source: 'demo',
      modelName: 'gemini-2.5-pro',
      detail: 'PO initiates feature pipeline & dispatches BA',
    },
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_feature_po',
      roomHint: 'second-brain',
      source: 'demo',
      toolCall: { name: 'invoke_subagent', args: { Recipient: 'ba', Message: 'Clarify requirements' } },
    },
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_feature_ba',
      roomHint: 'ba',
      fromRoomHint: 'second-brain',
      source: 'demo',
      toolCall: { name: 'read_file', args: { Path: 'docs/architecture.md' } },
      detail: 'BA reviews architecture & acceptance criteria',
    },
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_feature_techlead',
      roomHint: 'techlead',
      fromRoomHint: 'ba',
      source: 'demo',
      toolCall: { name: 'write_file', args: { Path: 'docs/architecture.md' } },
      detail: 'Techlead designs API & WebSocket contract',
    },
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_feature_backend',
      roomHint: 'backend',
      fromRoomHint: 'techlead',
      source: 'demo',
      toolCall: { name: 'edit_file', args: { Path: 'server/routes/api.ts' } },
      detail: 'Backend implements telemetry API & store',
    },
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_feature_frontend',
      roomHint: 'frontend',
      fromRoomHint: 'techlead',
      source: 'demo',
      toolCall: { name: 'edit_file', args: { Path: 'src/scene/OfficeCanvas.tsx' } },
      detail: 'Frontend builds 3D scene & HUD',
    },
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_feature_auditor',
      roomHint: 'auditor',
      fromRoomHint: 'backend',
      source: 'demo',
      toolCall: { name: 'run_command', args: { CommandLine: 'npm audit --omit=dev' } },
      detail: 'Auditor verifies input validation & secrets masking',
    },
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_feature_qa',
      roomHint: 'qa-tester',
      fromRoomHint: 'auditor',
      source: 'demo',
      toolCall: { name: 'run_command', args: { CommandLine: 'npx vitest run' } },
      detail: 'QA runs automated test suite',
    },
    {
      hookEventName: 'PostToolUse',
      conversationId: 'demo_feature_techlead',
      roomHint: 'techlead',
      fromRoomHint: 'qa-tester',
      source: 'demo',
      toolCall: { name: 'run_command', args: { CommandLine: 'npm run typecheck' } },
      detail: 'Techlead final quality gate passed',
    },
    {
      hookEventName: 'Stop',
      conversationId: 'demo_feature_po',
      roomHint: 'second-brain',
      fromRoomHint: 'techlead',
      source: 'demo',
      terminationReason: 'completed',
      detail: 'PO delivers completed feature to user',
    },
  ],
  'bugfix-hotfix': [
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_bugfix_qa',
      roomHint: 'qa-tester',
      fromRoomHint: 'second-brain',
      source: 'demo',
      toolCall: { name: 'run_command', args: { CommandLine: 'npx vitest run tests/server/api.test.ts' } },
      detail: 'QA reproduces WebSocket reconnect issue',
    },
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_bugfix_backend',
      roomHint: 'backend',
      fromRoomHint: 'qa-tester',
      source: 'demo',
      toolCall: { name: 'edit_file', args: { Path: 'server/state/officeStore.ts' } },
      detail: 'Backend fixes TTL decay edge case',
    },
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_bugfix_frontend',
      roomHint: 'frontend',
      fromRoomHint: 'backend',
      source: 'demo',
      toolCall: { name: 'edit_file', args: { Path: 'src/hooks/useOfficeSocket.ts' } },
      detail: 'Frontend updates reconnect backoff',
    },
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_bugfix_qa',
      roomHint: 'qa-tester',
      fromRoomHint: 'frontend',
      source: 'demo',
      toolCall: { name: 'run_command', args: { CommandLine: 'npx vitest run' } },
      detail: 'QA verifies regression suite green',
    },
    {
      hookEventName: 'Stop',
      conversationId: 'demo_bugfix_techlead',
      roomHint: 'techlead',
      fromRoomHint: 'qa-tester',
      source: 'demo',
      terminationReason: 'completed',
      detail: 'Techlead signs off hotfix',
    },
  ],
  'security-audit': [
    {
      hookEventName: 'SessionStart',
      conversationId: 'demo_sec_po',
      roomHint: 'second-brain',
      source: 'demo',
      detail: 'PO triggers security audit workflow',
    },
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_sec_research',
      roomHint: 'research',
      fromRoomHint: 'second-brain',
      source: 'demo',
      toolCall: { name: 'search_web', args: { Query: 'Express 5 JSON body limit best practices' } },
      detail: 'Research checks Express 5 security advisories',
    },
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_sec_auditor',
      roomHint: 'auditor',
      fromRoomHint: 'research',
      source: 'demo',
      toolCall: { name: 'run_command', args: { CommandLine: 'npm audit' } },
      detail: 'Auditor scans dependencies & hook sanitization',
    },
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_sec_backend',
      roomHint: 'backend',
      fromRoomHint: 'auditor',
      source: 'demo',
      toolCall: { name: 'edit_file', args: { Path: 'server/services/hookMapper.ts' } },
      detail: 'Backend hardens secret redaction',
    },
    {
      hookEventName: 'PostToolUse',
      conversationId: 'demo_sec_qa',
      roomHint: 'qa-tester',
      fromRoomHint: 'backend',
      source: 'demo',
      toolCall: { name: 'run_command', args: { CommandLine: 'npx vitest run tests/server/hookMapper.test.ts' } },
      detail: 'QA confirms redaction & validation tests pass',
    },
  ],
  'error-recovery': [
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_err_backend',
      roomHint: 'backend',
      fromRoomHint: 'second-brain',
      source: 'demo',
      toolCall: { name: 'run_command', args: { CommandLine: 'npx tsx server/index.ts' } },
      detail: 'Backend starts telemetry server',
    },
    {
      hookEventName: 'PostToolUse',
      conversationId: 'demo_err_backend',
      roomHint: 'backend',
      source: 'demo',
      toolCall: { name: 'run_command', args: { CommandLine: 'npx tsx server/index.ts' } },
      error: { code: 'EADDRINUSE', message: 'Port 3001 already in use' },
    },
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_err_techlead',
      roomHint: 'techlead',
      fromRoomHint: 'backend',
      source: 'demo',
      toolCall: { name: 'read_file', args: { Path: 'server/index.ts' } },
      detail: 'Techlead diagnoses port conflict & recovery',
    },
    {
      hookEventName: 'PreToolUse',
      conversationId: 'demo_err_backend',
      roomHint: 'backend',
      fromRoomHint: 'techlead',
      source: 'demo',
      toolCall: { name: 'edit_file', args: { Path: 'server/index.ts' } },
      detail: 'Backend applies graceful error handling',
    },
    {
      hookEventName: 'Stop',
      conversationId: 'demo_err_backend',
      roomHint: 'backend',
      source: 'demo',
      terminationReason: 'completed',
      detail: 'Service recovered and ready',
    },
  ],
};

const DEFAULT_SCENARIO: DemoScenarioId = 'feature-pipeline';
const DEFAULT_INTERVAL_MS = 1400;

export class DemoSimulator {
  private readonly store: OfficeStore;
  private timer: NodeJS.Timeout | null = null;
  private activeScenarioId: DemoScenarioId = DEFAULT_SCENARIO;
  private stepIndex = 0;

  constructor(store: OfficeStore) {
    this.store = store;
  }

  start(
    scenarioId: DemoScenarioId = DEFAULT_SCENARIO,
    intervalMs: number = DEFAULT_INTERVAL_MS,
  ): OfficeStateSnapshot {
    this.stopTimerOnly();

    const safeInterval = Math.min(10_000, Math.max(250, Math.floor(intervalMs)));
    this.activeScenarioId = scenarioId;
    this.stepIndex = 0;
    const totalSteps = SCENARIO_STEPS[scenarioId].length;

    this.store.setDemoState(
      {
        running: true,
        scenarioId,
        stepIndex: 0,
        totalSteps,
      },
      'demo',
    );

    // Emit first step immediately so UI responds right away
    this.runNextScenarioStep();

    this.timer = setInterval(() => {
      this.runNextScenarioStep();
    }, safeInterval);
    this.timer.unref();

    return this.store.getSnapshot();
  }

  stop(): OfficeStateSnapshot {
    this.stopTimerOnly();
    return this.store.setDemoState(
      {
        running: false,
      },
      'live',
    );
  }

  step(options: DemoStepOptions = {}): {
    event: NormalizedOfficeEvent;
    state: OfficeStateSnapshot;
  } {
    if (options.roomId || options.hookEventName || options.toolName || options.isError !== undefined) {
      const payload: RawHookPayload = {
        hookEventName: options.hookEventName ?? 'PreToolUse',
        roomHint: options.roomId,
        conversationId: `demo_manual_${options.roomId ?? 'second-brain'}`,
        source: 'demo',
        toolCall: options.toolName ? { name: options.toolName } : undefined,
        error: options.isError ? { message: 'Simulated error event' } : undefined,
        detail: options.isError
          ? `Simulated error in ${options.roomId ?? 'office'}`
          : undefined,
      };
      return this.store.ingestHook(payload);
    }

    if (options.scenarioId && options.scenarioId !== this.activeScenarioId) {
      this.activeScenarioId = options.scenarioId;
      this.stepIndex = 0;
    }

    return this.runNextScenarioStep();
  }

  destroy(): void {
    this.stopTimerOnly();
  }

  private runNextScenarioStep(): {
    event: NormalizedOfficeEvent;
    state: OfficeStateSnapshot;
  } {
    const steps = SCENARIO_STEPS[this.activeScenarioId];
    const currentIdx = this.stepIndex % steps.length;
    const payload = steps[currentIdx];

    this.stepIndex = (currentIdx + 1) % steps.length;
    this.store.setDemoState(
      {
        scenarioId: this.activeScenarioId,
        stepIndex: currentIdx,
        totalSteps: steps.length,
      },
      'demo',
    );

    return this.store.ingestHook({
      ...payload,
      source: 'demo',
    });
  }

  private stopTimerOnly(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
