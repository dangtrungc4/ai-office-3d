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
    <div className="bg-tech-grid flex h-screen w-screen flex-col overflow-hidden text-slate-100">
      {/* Top KPI Bar */}
      <TopBar
        snapshot={snapshot}
        connectionStatus={connectionStatus}
        onReconnect={reconnectNow}
      />

      {/* 3D Viewport + Floating Tactical HUD */}
      <main className="relative flex-1 overflow-hidden">
        <OfficeCanvas
          snapshot={snapshot}
          selectedRoomId={selectedRoomId}
          resetCameraSignal={resetCameraSignal}
          onSelectRoom={selectRoom}
        />

        {/* Floating HUD Layer */}
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
          {/* Top-right Room Inspector + Status Toast */}
          <div className="flex items-start justify-between gap-3">
            <div>
              {connectionStatus === 'disconnected' && lastErrorMessage && (
                <div className="pointer-events-auto rounded-lg border border-amber-500/40 bg-amber-950/75 px-3 py-1.5 text-xs text-amber-200 backdrop-blur-md">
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
          <div className="flex flex-col-reverse items-start justify-between gap-3 lg:flex-row lg:items-end">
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
