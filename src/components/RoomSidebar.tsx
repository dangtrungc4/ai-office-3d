import {
  AlertTriangle,
  Cpu,
  Filter,
  Layers,
  Terminal,
  Wrench,
  X,
} from 'lucide-react';
import {
  ROOM_DEFINITIONS,
  type RoomId,
  type RoomState,
} from '../../shared/protocol';
import {
  formatEventTime,
  getStatusColorHex,
  getStatusLabel,
} from '../utils/officeState';

interface RoomSidebarProps {
  roomId: RoomId | null;
  roomState: RoomState | null;
  onClose: () => void;
  onFilterFeed: (roomId: RoomId) => void;
  onTriggerRoomError: (roomId: RoomId) => void;
}

export function RoomSidebar({
  roomId,
  roomState,
  onClose,
  onFilterFeed,
  onTriggerRoomError,
}: RoomSidebarProps) {
  if (!roomId || !roomState) return null;

  const def = ROOM_DEFINITIONS[roomId];
  const statusHex = getStatusColorHex(roomState.status);

  return (
    <aside
      aria-label={`Chi tiết ${def.name}`}
      className="pointer-events-auto flex max-h-[44vh] w-full max-w-[320px] flex-col rounded-xl border border-slate-300/90 bg-white/94 shadow-xl shadow-slate-900/15 backdrop-blur-md"
    >
      {/* Accent bar */}
      <div
        className="h-1.5 w-full rounded-t-xl"
        style={{ backgroundColor: def.accentColor }}
      />

      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-200/80 px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase"
              style={{
                backgroundColor: `${def.accentColor}20`,
                color: def.accentColor,
              }}
            >
              {def.shortLabel}
            </span>
            <h2 className="text-sm font-bold text-slate-900">{def.name}</h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">{def.role}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng chi tiết phòng"
          className="rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="hud-scroll space-y-3 overflow-y-auto p-4 text-xs">
        <p className="leading-relaxed text-slate-600">{def.description}</p>

        {/* Status & Updated */}
        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <span className="font-medium text-slate-600">Trạng thái</span>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold"
            style={{
              backgroundColor: `${statusHex}20`,
              color: statusHex,
            }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: statusHex }}
            />
            {getStatusLabel(roomState.status)}
          </span>
        </div>

        {/* Active Task */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <Layers className="h-3.5 w-3.5 text-sky-600" />
            Tác vụ hiện tại
          </div>
          <p className="mt-1.5 leading-snug text-slate-800">
            {roomState.activeTask ?? 'Đang chờ điều phối từ Second Brain...'}
          </p>
        </div>

        {/* Telemetry Grid */}
        <div className="grid grid-cols-2 gap-2">
          <MetricBox
            icon={<Wrench className="h-3.5 w-3.5 text-emerald-600" />}
            label="Tool gần nhất"
            value={roomState.lastTool ?? '—'}
          />
          <MetricBox
            icon={<Cpu className="h-3.5 w-3.5 text-purple-600" />}
            label="Model"
            value={roomState.lastModel ?? '—'}
          />
          <MetricBox
            icon={<Terminal className="h-3.5 w-3.5 text-sky-600" />}
            label="Số Tool Calls"
            value={String(roomState.toolCallCount)}
          />
          <MetricBox
            icon={<AlertTriangle className="h-3.5 w-3.5 text-rose-600" />}
            label="Số lỗi"
            value={String(roomState.errorCount)}
          />
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span>Cập nhật lúc</span>
          <span className="font-mono">
            {formatEventTime(roomState.lastUpdatedAt)}
          </span>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onFilterFeed(roomId)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-1.5 text-[11px] font-semibold text-sky-800 transition-colors hover:bg-sky-100"
          >
            <Filter className="h-3.5 w-3.5" />
            Lọc Feed phòng này
          </button>
          <button
            type="button"
            onClick={() => onTriggerRoomError(roomId)}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-800 transition-colors hover:bg-rose-100"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Test Lỗi
          </button>
        </div>
      </div>
    </aside>
  );
}

function MetricBox({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
      <div className="flex items-center gap-1 text-[10px] font-medium text-slate-500">
        {icon}
        <span>{label}</span>
      </div>
      <div className="mt-1 truncate font-mono text-xs font-bold text-slate-900">
        {value}
      </div>
    </div>
  );
}
