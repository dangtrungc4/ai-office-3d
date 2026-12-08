# AI Office 3D — Architecture & API/WebSocket Contract

> Tài liệu thiết kế kỹ thuật dùng chung cho `Backend` (`server/`, `scripts/`) và `Frontend` (`src/`).  
> Nguồn chân lý kiểu dữ liệu (Single Source of Truth): [`shared/protocol.ts`](../shared/protocol.ts).

---

## 1. Kiến trúc tổng thể

```text
Antigravity Agents (.agents/hooks.json)
   │  stdin JSON (6 events, fail-open <= 2s)
   ▼
scripts/hook-bridge.mjs (Pure Node.js ESM)
   │  POST http://127.0.0.1:3001/api/hooks
   │  stdout: {"decision":"allow"} (PreToolUse) | {} (others)
   ▼
server/ (Express 5 + ws on :3001)
   ├─ hookMapper.ts      (Heuristic mapping -> RoomId + AgentStatus)
   ├─ officeStore.ts     (In-memory state machine, KPIs, TTL decay, active links)
   ├─ demoSimulator.ts   (Simulate/Demo scenario runner)
   └─ WebSocket /ws      (Broadcast snapshot & normalized events)
   │
   ▼  Vite proxy (/api, /ws) in dev
src/ (React 19 + Three.js + Tailwind CSS v4 on :5173)
   ├─ useOfficeSocket.ts (WebSocket client + REST actions + reconnect)
   ├─ OfficeCanvas.tsx   (3D Command Center: 8 rooms, avatars, data beams, camera focus)
   └─ HUD Components     (TopBar KPIs, RoomSidebar, EventFeed, DemoControls)
```

---

## 2. Danh sách 8 khu vực (Room IDs & World Layout)

| `RoomId` | Tên hiển thị | Vai trò | Vị trí 3D `[x, y, z]` | Màu nhấn |
| :--- | :--- | :--- | :--- | :--- |
| `second-brain` | `SECOND BRAIN (PO)` | Hub trung tâm điều phối | `[0, 0, 0]` | `#38bdf8` |
| `ba` | `BA Studio` | Business Analyst | `[-9.2, 0, -7.2]` | `#a855f7` |
| `techlead` | `Techlead Lab` | Techlead / Quality Gate | `[0, 0, -9.8]` | `#f59e0b` |
| `research` | `Research / Browser` | Nghiên cứu & đọc docs/web | `[9.2, 0, -7.2]` | `#06b6d4` |
| `backend` | `Backend Engine` | API, WebSocket, Hook Bridge | `[-10.4, 0, 1.6]` | `#10b981` |
| `frontend` | `Frontend Studio` | 3D UI, Three.js, HUD | `[10.4, 0, 1.6]` | `#ec4899` |
| `auditor` | `Security Vault` | Auditor / Security Audit | `[-6.8, 0, 9.2]` | `#ef4444` |
| `qa-tester` | `QA Arena` | QA Tester / Regression | `[6.8, 0, 9.2]` | `#84cc16` |

---

## 3. State Machine & Trạng thái phòng (`AgentStatus`)

- `idle`: Không có tác vụ đang chạy (trạng thái mặc định, sau `Stop`, hoặc sau TTL hết hạn).
- `working`: Đang thực thi công cụ (`PreToolUse`) hoặc đang xử lý lượt (`PreInvocation`).
- `waiting`: Đã hoàn thành tool (`PostToolUse` khi không lỗi) hoặc `PostInvocation` chờ phản hồi tiếp / chờ subagent khi `send_message` / `invoke_subagent`.
- `error`: Khi `payload.error` có giá trị, `terminationReason === 'error'`, hoặc demo mô phỏng lỗi.

### Quy tắc TTL Decay (tránh kẹt trạng thái)
- Nếu một phòng ở trạng thái `working` hoặc `waiting` quá `25s` mà không nhận thêm event mới (ví dụ hook bị miss hoặc agent idle thầm lặng), `officeStore` tự động chuyển phòng đó về `idle` và broadcast snapshot cập nhật.
- `ActiveLink` (tia truyền dữ liệu giữa 2 phòng trong 3D) tự động hết hạn sau `3s–5s` (`expiresAt`).

---

## 4. Antigravity Hook Input & Mapping Heuristic

### 4.1. Input chuẩn từ `.agents/hooks.json`
6 events (PascalCase):
`SessionStart` | `PreToolUse` | `PostToolUse` | `PreInvocation` | `PostInvocation` | `Stop`

`scripts/hook-bridge.mjs` đọc JSON từ `stdin`, gắn `hookEventName` (hoặc lấy từ argv fallback nếu hook runner truyền tên event), POST tới `http://127.0.0.1:3001/api/hooks` với timeout `<= 1200ms`:
- Nếu `hookEventName === 'PreToolUse'` → luôn in `{"decision":"allow"}` ra `stdout` và exit `0` (kể cả khi server đang tắt — **fail-open**).
- Các event khác → luôn in `{}` ra `stdout` và exit `0`.

### 4.2. Heuristic map `RawHookPayload -> RoomId` (`server/services/hookMapper.ts`)
1. **Explicit override**: Nếu `payload.roomHint` là `RoomId` hợp lệ → dùng `payload.roomHint`.
2. **Browser / Research tools**: Nếu `toolCall.name` thuộc nhóm `browser_*`, `search_web`, `read_url_content`, `fetch_*` → map về `research` (kèm `fromRoomId` là phòng gắn với `conversationId` hiện tại nếu khác `research`).
3. **Subagent / Message delegation**: Nếu `toolCall.name` là `invoke_subagent` hoặc `send_message`, kiểm tra `toolCall.args` (`Recipient`, `agent`, `subagent`, `role`, `Message`) để xác định phòng đích `targetRoom` và tạo `ActiveLink` (`fromRoomId` -> `targetRoom`). Bản thân sự kiện giữ ở phòng điều phối (`second-brain` hoặc phòng hiện tại của `conversationId`), đồng thời có thể gợi ý pre-warm `targetRoom` sang `waiting`.
4. **Conversation cache**: Nếu `conversationId` đã từng được nhận diện trong session cache (`Map<string, RoomId>`), giữ nguyên phòng đó trừ khi bước 2/5 phát hiện dấu hiệu rõ ràng hơn (khi mới khởi tạo ở `second-brain` và sau đó thấy sửa file trong `server/` → cập nhật cache `conversationId -> backend`).
5. **Path & Command heuristics**:
   - File paths (`args.Path`, `args.path`, `args.TargetFile`, `args.DirectoryPath`, `args.PathsToSearch`) hoặc `agentName`:
     - `server/`, `scripts/`, `.agents/hooks.json`, `api` → `backend`
     - `src/`, `index.html`, `components`, `scene` → `frontend`
     - `tests/`, `vitest`, `playwright`, `qa` → `qa-tester`
     - `docs/`, `PROJECT_CONTEXT.md`, `specs` → `ba` hoặc `techlead` (nếu nhắc `architecture`, `eslint`, `tsc`, `git` → `techlead`)
     - `audit`, `security`, `idor`, `npm audit` → `auditor`
   - `run_command` (`args.CommandLine`):
     - `vitest`, `npm test`, `pytest` → `qa-tester`
     - `eslint`, `tsc`, `vite build`, `git ` → `techlead`
     - `npm audit`, `bandit` → `auditor`
     - `tsx`, `node scripts/`, `curl` tới `/api` → `backend`
6. **Fallback**: `second-brain`.

---

## 5. REST API Contract (Port `3001`)

| Method | Path | Request Body | Response (`200 OK`) | Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | - | `ApiHealthResponse` | Kiểm tra server sống & số WS clients |
| `GET` | `/api/state` | - | `OfficeStateSnapshot` | Trả snapshot đầy đủ hiện tại |
| `POST` | `/api/hooks` | `RawHookPayload` | `ApiHooksResponse` | Nhận event từ `hook-bridge.mjs` hoặc curl test (`400` nếu thiếu/sai `hookEventName`) |
| `POST` | `/api/demo/start` | `{ scenarioId?: DemoScenarioId, intervalMs?: number }` | `ApiStateResponse` | Bật chế độ Simulate/Demo tự động |
| `POST` | `/api/demo/stop` | - | `ApiStateResponse` | Dừng kịch bản Demo đang chạy |
| `POST` | `/api/demo/step` | `{ scenarioId?: DemoScenarioId, roomId?: RoomId, hookEventName?: HookEventName, toolName?: string, isError?: boolean }` | `ApiStepResponse` | Bắn 1 bước tiếp theo của demo hoặc inject 1 event tùy chọn |
| `POST` | `/api/reset` | - | `ApiStateResponse` | Dừng demo, đưa 8 phòng về `idle`, reset KPIs & log |

---

## 6. WebSocket Contract (`ws://localhost:3001/ws`)

### Server → Client
1. **`snapshot`** (gửi ngay khi client connect, sau reset, demo start/stop, hoặc TTL decay):
```json
{
  "type": "snapshot",
  "payload": {
    "mode": "live",
    "connectedClients": 1,
    "rooms": { "...": "..." },
    "activeLinks": [],
    "kpis": {
      "totalEvents": 12,
      "totalToolCalls": 7,
      "activeRoomsCount": 2,
      "errorCount": 0,
      "uptimeSec": 45,
      "eventsPerMinute": 12,
      "lastEventAt": "2026-12-08T08:40:00.000Z"
    },
    "recentEvents": [],
    "demo": { "running": false, "scenarioId": null, "stepIndex": 0, "totalSteps": 0 },
    "serverTime": "2026-12-08T08:40:00.000Z"
  }
}
```
2. **`event`** (gửi mỗi khi có hook thật hoặc demo step):
```json
{
  "type": "event",
  "payload": {
    "event": {
      "id": "evt_01",
      "timestamp": "2026-12-08T08:40:00.000Z",
      "source": "hook",
      "hookEventName": "PreToolUse",
      "roomId": "backend",
      "fromRoomId": "second-brain",
      "status": "working",
      "conversationId": "conv_abc",
      "toolName": "edit_file",
      "summary": "edit_file -> server/routes/api.ts",
      "modelName": "gemini-2.5-pro",
      "isError": false
    },
    "state": { "...": "OfficeStateSnapshot" }
  }
}
```
3. **`pong`**: `{ "type": "pong", "payload": { "serverTime": "..." } }`

### Client → Server
- `{ "type": "ping" }`
- `{ "type": "request_snapshot" }`

---

## 7. Quy ước phân vùng làm việc song song

- **Backend**: chỉ chỉnh sửa trong `server/`, `scripts/`, `.agents/hooks.json`, `tests/server/`.
- **Frontend**: chỉ chỉnh sửa trong `src/`, `index.html`, `tests/src/`.
- **Shared Contract (`shared/protocol.ts`)**: đã chốt; mọi thay đổi breaking phải thông qua Techlead.
