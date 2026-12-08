import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEMO_SCENARIOS } from '../../shared/protocol';
import { DemoSimulator } from '../../server/services/demoSimulator';
import { OfficeStore } from '../../server/state/officeStore';

describe('DemoSimulator', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts and advances through scenario steps automatically', () => {
    vi.useFakeTimers();
    const store = new OfficeStore({ startDecayTimer: false });
    const sim = new DemoSimulator(store);

    const startSnap = sim.start('feature-pipeline', 500);
    expect(startSnap.mode).toBe('demo');
    expect(startSnap.demo.running).toBe(true);
    expect(startSnap.demo.scenarioId).toBe('feature-pipeline');
    expect(startSnap.kpis.totalEvents).toBe(1);

    vi.advanceTimersByTime(1500);
    const laterSnap = store.getSnapshot();
    expect(laterSnap.kpis.totalEvents).toBeGreaterThanOrEqual(4);

    const stopSnap = sim.stop();
    expect(stopSnap.demo.running).toBe(false);
    expect(stopSnap.mode).toBe('live');

    sim.destroy();
    store.destroy();
  });

  it('supports stepping through all 4 registered DEMO_SCENARIOS', () => {
    const store = new OfficeStore({ startDecayTimer: false });
    const sim = new DemoSimulator(store);

    for (const scenario of DEMO_SCENARIOS) {
      const { event, state } = sim.step({ scenarioId: scenario.id });
      expect(event.source).toBe('demo');
      expect(state.demo.scenarioId).toBe(scenario.id);
    }

    const customErrorStep = sim.step({
      roomId: 'auditor',
      hookEventName: 'PostToolUse',
      toolName: 'npm_audit',
      isError: true,
    });
    expect(customErrorStep.event.roomId).toBe('auditor');
    expect(customErrorStep.event.isError).toBe(true);
    expect(customErrorStep.state.rooms.auditor.status).toBe('error');

    sim.destroy();
    store.destroy();
  });
});
