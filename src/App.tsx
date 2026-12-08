import { useState } from 'react';
import { TopBar } from './components/TopBar';
import { EventFeed } from './components/EventFeed';
import { DemoControls } from './components/DemoControls';
import { RoomSidebar } from './components/RoomSidebar';
import { useOfficeSocket } from './hooks/useOfficeSocket';
import { OfficeCanvas } from './scene/OfficeCanvas';

export default function App() {
  const {
    snapshot,
    connectionStatus,
    selectedRoomId,
    feedFilterRoomId,
    lastErrorMessage,
    selectRoom,
    setFeedFilter,
    startDemo,
    stopDemo,
    stepDemo,
    triggerErrorTest,
    resetState,
    reconnectNow,
  } = useOfficeSocket();

  const [resetCameraSignal, setResetCameraSignal] = useState(0);

  const selectedRoomState = selectedRoomId
    ? snapshot.rooms[selectedRoomId]
    : null;

  const handleResetCamera = () => {
    selectRoom(null);
    setResetCameraSignal((prev) => prev + 1);
  };

  return (
    <div className="bg-tech-grid flex h-dvh w-screen flex-col overflow-hidden text-slate-900">
      {/* Top KPI Bar — pinned, never clipped */}
      <div className="shrink-0">
        <TopBar
          snapshot={snapshot}
          connectionStatus={connectionStatus}
          onReconnect={reconnectNow}
        />
      </div>

      {/* 3D Viewport + Floating Tactical HUD */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        <OfficeCanvas
          snapshot={snapshot}
          selectedRoomId={selectedRoomId}
          resetCameraSignal={resetCameraSignal}
          onSelectRoom={selectRoom}
        />

        {/* Floating HUD Layer — strictly bounded inside main */}
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between gap-2 p-2.5 sm:p-3.5">
          {/* Top-right Room Inspector + Status Toast */}
          <div className="flex min-h-0 items-start justify-between gap-3">
            <div>
              {connectionStatus === 'disconnected' && lastErrorMessage && (
                <div className="pointer-events-auto rounded-lg border border-amber-300 bg-amber-50/95 px-3 py-1.5 text-xs font-medium text-amber-900 shadow-sm backdrop-blur-md">
                  {lastErrorMessage}
                </div>
              )}
            </div>

            <RoomSidebar
              roomId={selectedRoomId}
              roomState={selectedRoomState}
              onClose={() => selectRoom(null)}
              onFilterFeed={(roomId) => setFeedFilter(roomId)}
              onTriggerRoomError={(roomId) => {
                void triggerErrorTest(roomId);
              }}
            />
          </div>

          {/* Bottom Row: Live Activity Feed (Left) + Demo Controls (Right) */}
          <div className="flex flex-col-reverse items-start justify-between gap-2.5 lg:flex-row lg:items-end">
            <EventFeed
              events={snapshot.recentEvents}
              filterRoomId={feedFilterRoomId}
              onFilterChange={setFeedFilter}
              onSelectRoom={(roomId) => selectRoom(roomId)}
            />

            <DemoControls
              demo={snapshot.demo}
              onStartDemo={(scenarioId) => {
                void startDemo(scenarioId);
              }}
              onStopDemo={() => {
                void stopDemo();
              }}
              onStepDemo={(scenarioId) => {
                void stepDemo(scenarioId);
              }}
              onTriggerError={() => {
                void triggerErrorTest();
              }}
              onResetState={() => {
                void resetState();
              }}
              onResetCamera={handleResetCamera}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
