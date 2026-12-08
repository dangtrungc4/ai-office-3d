import { useState } from 'react';
import {
  AlertOctagon,
  Camera,
  Play,
  RotateCcw,
  SkipForward,
  Square,
} from 'lucide-react';
import {
  DEMO_SCENARIOS,
  type DemoScenarioId,
  type DemoState,
} from '../../shared/protocol';

interface DemoControlsProps {
  demo: DemoState;
  onStartDemo: (scenarioId: DemoScenarioId) => void;
  onStopDemo: () => void;
  onStepDemo: (scenarioId: DemoScenarioId) => void;
  onTriggerError: () => void;
  onResetState: () => void;
  onResetCamera: () => void;
}

export function DemoControls({
  demo,
  onStartDemo,
  onStopDemo,
  onStepDemo,
  onTriggerError,
  onResetState,
  onResetCamera,
}: DemoControlsProps) {
  const [selectedScenario, setSelectedScenario] = useState<DemoScenarioId>(
    demo.scenarioId ?? DEMO_SCENARIOS[0].id,
  );

  const activeScenarioId = demo.running && demo.scenarioId
    ? demo.scenarioId
    : selectedScenario;

  return (
    <section
      aria-label="Điều khiển mô phỏng và camera"
      className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-slate-800/90 bg-[#080d1a]/88 p-2.5 shadow-2xl shadow-black/60 backdrop-blur-md"
    >
      {/* Scenario Selector */}
      <div className="flex items-center gap-2">
        <label htmlFor="demo-scenario-select" className="sr-only">
          Chọn kịch bản mô phỏng
        </label>
        <select
          id="demo-scenario-select"
          value={activeScenarioId}
          onChange={(e) => setSelectedScenario(e.target.value as DemoScenarioId)}
          disabled={demo.running}
          className="rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 outline-none focus:border-sky-500 disabled:opacity-60"
        >
          {DEMO_SCENARIOS.map((sc) => (
            <option key={sc.id} value={sc.id}>
              {sc.label}
            </option>
          ))}
        </select>
      </div>

      {/* Play / Stop Auto Demo */}
      {demo.running ? (
        <button
          type="button"
          onClick={onStopDemo}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/30"
        >
          <Square className="h-3.5 w-3.5 fill-current" />
          Stop Demo
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onStartDemo(selectedScenario)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/20 px-3 py-1.5 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/30"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          Auto Demo
        </button>
      )}

      {/* Step Next Event */}
      <button
        type="button"
        onClick={() => onStepDemo(activeScenarioId)}
        title="Chạy 1 bước tiếp theo"
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-700"
      >
        <SkipForward className="h-3.5 w-3.5 text-emerald-400" />
        Step
      </button>

      {/* Trigger Error Test */}
      <button
        type="button"
        onClick={onTriggerError}
        title="Mô phỏng cảnh báo lỗi"
        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 py-1.5 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/25"
      >
        <AlertOctagon className="h-3.5 w-3.5 text-rose-400" />
        Error Test
      </button>

      <div className="mx-0.5 h-5 w-px bg-slate-800" />

      {/* Reset State */}
      <button
        type="button"
        onClick={onResetState}
        title="Đưa toàn bộ phòng về trạng thái sẵn sàng"
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-white"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Reset
      </button>

      {/* Reset Camera */}
      <button
        type="button"
        onClick={onResetCamera}
        title="Đặt lại góc nhìn Camera Isometric"
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-sky-500/50 hover:text-sky-300"
      >
        <Camera className="h-3.5 w-3.5 text-sky-400" />
        Camera
      </button>
    </section>
  );
}
