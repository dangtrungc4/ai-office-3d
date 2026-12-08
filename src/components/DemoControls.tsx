import { useState } from 'react';
import {
  AlertOctagon,
  Camera,
  ChevronDown,
  ChevronUp,
  Play,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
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
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedScenario, setSelectedScenario] = useState<DemoScenarioId>(
    demo.scenarioId ?? DEMO_SCENARIOS[0].id,
  );

  const activeScenarioId =
    demo.running && demo.scenarioId ? demo.scenarioId : selectedScenario;

  if (!isExpanded) {
    return (
      <section aria-label="Điều khiển mô phỏng (thu gọn)">
        <button
          type="button"
          onClick={() => setIsExpanded(true)}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-xl border border-slate-300/90 bg-white/92 px-3.5 py-2 text-xs font-bold tracking-wider text-slate-900 uppercase shadow-lg shadow-slate-900/10 backdrop-blur-md transition-colors hover:bg-white"
        >
          <SlidersHorizontal className="h-4 w-4 text-sky-600" />
          <span>Điều khiển</span>
          {demo.running && (
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          )}
          <ChevronUp className="h-3.5 w-3.5 text-slate-500" />
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label="Điều khiển mô phỏng và camera"
      className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-300/90 bg-white/92 p-2 shadow-lg shadow-slate-900/10 backdrop-blur-md"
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
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-sky-500 disabled:opacity-60"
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
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-200"
        >
          <Square className="h-3.5 w-3.5 fill-current" />
          Stop Demo
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onStartDemo(selectedScenario)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-100 px-3 py-1.5 text-xs font-semibold text-sky-900 transition-colors hover:bg-sky-200"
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
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-200"
      >
        <SkipForward className="h-3.5 w-3.5 text-emerald-600" />
        Step
      </button>

      {/* Trigger Error Test */}
      <button
        type="button"
        onClick={onTriggerError}
        title="Mô phỏng cảnh báo lỗi"
        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100"
      >
        <AlertOctagon className="h-3.5 w-3.5 text-rose-600" />
        Error Test
      </button>

      <div className="mx-0.5 h-5 w-px bg-slate-200" />

      {/* Reset State */}
      <button
        type="button"
        onClick={onResetState}
        title="Đưa toàn bộ phòng về trạng thái sẵn sàng"
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Reset
      </button>

      {/* Reset Camera */}
      <button
        type="button"
        onClick={onResetCamera}
        title="Đặt lại góc nhìn Camera Isometric"
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-sky-400 hover:bg-sky-50 hover:text-sky-800"
      >
        <Camera className="h-3.5 w-3.5 text-sky-600" />
        Camera
      </button>

      {/* Collapse Button */}
      <button
        type="button"
        onClick={() => setIsExpanded(false)}
        aria-label="Thu gọn thanh điều khiển"
        title="Thu gọn"
        className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
      >
        <ChevronDown className="h-4 w-4" />
      </button>
    </section>
  );
}
