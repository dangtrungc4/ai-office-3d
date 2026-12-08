import { ROOM_LIST, createInitialSnapshot } from '../shared/protocol';
import { Cpu } from 'lucide-react';

export default function App() {
  const snapshot = createInitialSnapshot();

  return (
    <div className="flex h-screen w-screen flex-col bg-slate-950 text-slate-100">
      <header className="flex items-center justify-between border-b border-slate-800 px-6 py-3">
        <div className="flex items-center gap-3">
          <Cpu className="h-5 w-5 text-sky-400" />
          <h1 className="text-sm font-semibold tracking-wider uppercase">
            AI Office 3D — Scaffold Ready
          </h1>
        </div>
        <span className="rounded bg-slate-800 px-2.5 py-1 text-xs text-slate-300">
          Mode: {snapshot.mode.toUpperCase()}
        </span>
      </header>
      <main className="grid flex-1 grid-cols-2 gap-4 p-6 md:grid-cols-4">
        {ROOM_LIST.map((room) => (
          <div
            key={room.id}
            className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-4"
          >
            <div>
              <div
                className="mb-2 h-1.5 w-10 rounded-full"
                style={{ backgroundColor: room.accentColor }}
              />
              <h2 className="text-sm font-semibold text-slate-100">{room.name}</h2>
              <p className="mt-1 text-xs text-slate-400">{room.role}</p>
            </div>
            <div className="mt-4 text-xs text-slate-500">
              Status: {snapshot.rooms[room.id].status}
            </div>
          </div>
        ))}
      </main>
    </div>
  );
}
