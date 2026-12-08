import {
  Activity,
  AlertTriangle,
  Bot,
  Clock,
  Cpu,
  Radio,
  RefreshCw,
  Wrench,
} from 'lucide-react';
import {
  DEMO_SCENARIOS,
  type OfficeStateSnapshot,
  ROOM_IDS,
} from '../../shared/protocol';
import { type ConnectionStatus, formatUptime } from '../utils/officeState';

interface TopBarProps {
  snapshot: OfficeStateSnapshot;
  connectionStatus: ConnectionStatus;
  onReconnect: () => void;
}

export function TopBar({
  snapshot,
  connectionStatus,
  onReconnect,
}: TopBarProps) {
  const waitingCount = ROOM_IDS.reduce((acc, id) => {
    return snapshot.rooms?.[id]?.status === 'waiting' ? acc + 1 : acc;
  }, 0);

  const activeScenario = DEMO_SCENARIOS.find(
    (s) => s.id === snapshot.demo.scenarioId,
  );

  const isLive = connectionStatus === 'connected';
  const isOfflineDemo = connectionStatus === 'offline-demo';

  const statusBadge = isLive
    ? {
        label: 'LIVE',
        classes: 'border-emerald-300 bg-emerald-50 text-emerald-700',
        dot: 'bg-emerald-500 animate-pulse',
      }
    : isOfflineDemo
      ? {
          label: 'OFFLINE DEMO',
          classes: 'border-amber-300 bg-amber-50 text-amber-800',
          dot: 'bg-amber-500',
        }
      : {
          label: connectionStatus === 'connecting' ? 'CONNECTING' : 'RECONNECTING',
          classes: 'border-sky-300 bg-sky-50 text-sky-700',
          dot: 'bg-sky-500 animate-ping',
        };

  return (
    <header className="pointer-events-none relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-slate-300/80 bg-white/92 px-3.5 py-2 shadow-sm backdrop-blur-md">
      {/* Brand */}
      <div className="pointer-events-auto flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-300 bg-sky-50 shadow-sm">
          <Cpu className="h-5 w-5 text-sky-600" />
        </div>
        <div>
          <h1 className="text-xs font-bold tracking-[0.16em] text-slate-900 uppercase">
            AI Office 3D
          </h1>
          <p className="text-[11px] text-slate-500">
            Second Brain Command Center
          </p>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="pointer-events-auto grid flex-1 grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {/* 1. Active Agents */}
        <KpiCard
          icon={<Bot className="h-4 w-4 text-sky-600" />}
          label="Nhân sự AI"
          value={`${snapshot.kpis.activeRoomsCount} / ${ROOM_IDS.length}`}
          sub="Phòng đang hoạt động"
        />

        {/* 2. Autopilot / Demo */}
        <KpiCard
          icon={<Activity className="h-4 w-4 text-purple-600" />}
          label="Autopilot"
          value={snapshot.demo.running ? 'RUNNING' : 'STANDBY'}
          sub={activeScenario ? activeScenario.label : 'Chế độ thủ công'}
          valueClass={snapshot.demo.running ? 'text-purple-700' : 'text-slate-900'}
        />

        {/* 3. Tool Calls */}
        <KpiCard
          icon={<Wrench className="h-4 w-4 text-emerald-600" />}
          label="Tool Calls"
          value={String(snapshot.kpis.totalToolCalls)}
          sub={`${snapshot.kpis.eventsPerMinute} sự kiện/phút`}
        />

        {/* 4. Waiting / Chờ duyệt */}
        <KpiCard
          icon={<Clock className="h-4 w-4 text-amber-600" />}
          label="Chờ duyệt"
          value={String(waitingCount)}
          sub="Phòng trạng thái waiting"
          valueClass={waitingCount > 0 ? 'text-amber-700' : 'text-slate-900'}
        />

        {/* 5. Errors */}
        <KpiCard
          icon={
            <AlertTriangle
              className={`h-4 w-4 ${
                snapshot.kpis.errorCount > 0 ? 'text-rose-600' : 'text-slate-400'
              }`}
            />
          }
          label="Lỗi hệ thống"
          value={String(snapshot.kpis.errorCount)}
          sub="Tổng cảnh báo lỗi"
          valueClass={
            snapshot.kpis.errorCount > 0 ? 'text-rose-600' : 'text-slate-900'
          }
        />

        {/* 6. Server / Connection Status */}
        <div className="flex flex-col justify-between rounded-lg border border-slate-200/90 bg-slate-50/90 px-3 py-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
              <Radio className="h-3.5 w-3.5 text-slate-400" />
              Máy chủ
            </span>
            {!isLive && (
              <button
                type="button"
                onClick={onReconnect}
                title="Thử kết nối lại WebSocket"
                className="rounded p-0.5 text-slate-500 transition-colors hover:bg-slate-200 hover:text-sky-700"
              >
                <RefreshCw className="h-3 w-3" />
              </button>
            )}
          </div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wider ${statusBadge.classes}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusBadge.dot}`} />
              {statusBadge.label}
            </span>
            <span className="font-mono text-[10px] text-slate-500">
              {formatUptime(snapshot.kpis.uptimeSec)}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

interface KpiCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  valueClass?: string;
}

function KpiCard({
  icon,
  label,
  value,
  sub,
  valueClass = 'text-slate-900',
}: KpiCardProps) {
  return (
    <div className="flex flex-col justify-between rounded-lg border border-slate-200/90 bg-slate-50/90 px-3 py-2">
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
          {label}
        </span>
        {icon}
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <span className={`font-mono text-sm font-bold ${valueClass}`}>
          {value}
        </span>
        <span className="truncate text-[10px] text-slate-500">{sub}</span>
      </div>
    </div>
  );
}
