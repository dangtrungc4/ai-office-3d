import { useState } from 'react';
import { ChevronDown, ChevronUp, Filter, Terminal } from 'lucide-react';
import {
  type NormalizedOfficeEvent,
  ROOM_DEFINITIONS,
  ROOM_LIST,
  type RoomId,
  isRoomId,
} from '../../shared/protocol';
import { formatEventTime } from '../utils/officeState';

interface EventFeedProps {
  events: NormalizedOfficeEvent[];
  filterRoomId: RoomId | 'all';
  onFilterChange: (roomId: RoomId | 'all') => void;
  onSelectRoom: (roomId: RoomId) => void;
}

export function EventFeed({
  events,
  filterRoomId,
  onFilterChange,
  onSelectRoom,
}: EventFeedProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const filteredEvents =
    filterRoomId === 'all'
      ? events
      : events.filter((evt) => evt.roomId === filterRoomId);

  const hasError = filteredEvents.some((evt) => evt.isError);

  if (!isExpanded) {
    return (
      <section aria-label="Luồng hoạt động trực tiếp (thu gọn)">
        <button
          type="button"
          onClick={() => setIsExpanded(true)}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-xl border border-slate-300/90 bg-white/92 px-3.5 py-2 text-xs font-bold tracking-wider text-slate-900 uppercase shadow-lg shadow-slate-900/10 backdrop-blur-md transition-colors hover:bg-white"
        >
          <Terminal className="h-4 w-4 text-sky-600" />
          <span>Live Activity Feed</span>
          <span
            className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
              hasError
                ? 'bg-rose-100 text-rose-700'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {filteredEvents.length}
          </span>
          <ChevronUp className="h-3.5 w-3.5 text-slate-500" />
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label="Luồng hoạt động trực tiếp"
      className="pointer-events-auto flex max-h-[32vh] min-h-[150px] w-full flex-col rounded-xl border border-slate-300/90 bg-white/92 shadow-lg shadow-slate-900/10 backdrop-blur-md sm:w-[370px]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-sky-600" />
          <h2 className="text-xs font-bold tracking-wider text-slate-900 uppercase">
            Live Activity Feed
          </h2>
          <span className="rounded-full bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
            {filteredEvents.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Filter className="h-3.5 w-3.5 text-slate-500" />
          <label htmlFor="feed-room-filter" className="sr-only">
            Lọc theo phòng
          </label>
          <select
            id="feed-room-filter"
            value={filterRoomId}
            onChange={(e) =>
              onFilterChange(e.target.value as RoomId | 'all')
            }
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-800 outline-none focus:border-sky-500"
          >
            <option value="all">Tất cả phòng</option>
            {ROOM_LIST.map((room) => (
              <option key={room.id} value={room.id}>
                {room.shortLabel}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setIsExpanded(false)}
            aria-label="Thu gọn Live Activity Feed"
            title="Thu gọn"
            className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Stream list */}
      <div className="hud-scroll flex-1 space-y-1.5 overflow-y-auto p-2.5">
        {filteredEvents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <p className="text-xs font-medium text-slate-600">
              Chưa có sự kiện nào được ghi nhận.
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Bật Auto Demo hoặc chạy agent hook để xem luồng dữ liệu.
            </p>
          </div>
        ) : (
          filteredEvents.map((evt) => {
            const roomDef = isRoomId(evt.roomId)
              ? ROOM_DEFINITIONS[evt.roomId]
              : ROOM_DEFINITIONS['second-brain'];
            const isHook = evt.source === 'hook';

            return (
              <button
                key={evt.id}
                type="button"
                onClick={() => onSelectRoom(evt.roomId)}
                className={`group flex w-full items-start gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                  evt.isError
                    ? 'border-rose-300 bg-rose-50/90 hover:bg-rose-100/80'
                    : 'border-slate-200/80 bg-slate-50/90 hover:border-slate-300 hover:bg-slate-100/90'
                }`}
              >
                {/* Room avatar dot */}
                <div
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[10px] font-bold"
                  style={{
                    borderColor: `${roomDef.accentColor}66`,
                    backgroundColor: `${roomDef.accentColor}1a`,
                    color: roomDef.accentColor,
                  }}
                >
                  {roomDef.shortLabel.slice(0, 2)}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 truncate">
                      <span
                        className="text-[11px] font-bold"
                        style={{ color: roomDef.accentColor }}
                      >
                        {roomDef.shortLabel}
                      </span>
                      <span
                        className={`rounded px-1 py-0.2 font-mono text-[9px] font-semibold uppercase ${
                          isHook
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-purple-100 text-purple-800'
                        }`}
                      >
                        {isHook ? 'HOOK' : 'DEMO'}
                      </span>
                      {evt.toolName && (
                        <span className="truncate rounded bg-slate-200/80 px-1 font-mono text-[9px] text-slate-700">
                          {evt.toolName}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-slate-500">
                      {formatEventTime(evt.timestamp)}
                    </span>
                  </div>

                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-700">
                    {evt.summary}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
