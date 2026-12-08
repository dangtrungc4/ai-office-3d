<div align="center">

# AI Office 3D

**Real-Time 3D Isometric AI Agent Command Center for Antigravity Hooks**  
*Trung tâm điều khiển văn phòng AI 3D Isometric trực quan hóa đội ngũ Antigravity Agents & Subagents theo thời gian thực*

[![Three.js](https://img.shields.io/badge/Three.js-0.187-black?logo=threedotjs&logoColor=white)](https://threejs.org/)
[![React 19](https://img.shields.io/badge/React-19.3-149eca?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Express 5](https://img.shields.io/badge/Express-5.3-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![WebSocket](https://img.shields.io/badge/WebSocket-ws%208.23-0284c7)](https://github.com/websockets/ws)
[![Vitest](https://img.shields.io/badge/Vitest-5.1-6e9f18?logo=vitest&logoColor=white)](https://vitest.dev/)
[![Antigravity Hooks](https://img.shields.io/badge/Antigravity%20Hooks-Fail--Open-10b981)](#connecting-another-project)

[English](#english) • [Tiếng Việt](#vietnamese) • [Architecture](#architecture) • [Connect Other Projects](#connecting-another-project) • [Environment Variables](#environment-variables)

</div>

---

## Architecture

```mermaid
flowchart LR
    Hooks["Antigravity Hooks (.agents/hooks.json)"] -->|"stdin JSON (6 events)"| Bridge["scripts/hook-bridge.mjs (Node ESM, <=1s timeout, exit 0)"]
    Bridge -->|"POST /api/hooks"| Server["Express 5 + ws Server (127.0.0.1:3001)"]
    Server --> Mapper["hookMapper.ts (Room & Status Heuristic)"]
    Mapper --> Store["officeStore.ts (In-Memory State + 25s TTL)"]
    Store -->|"WebSocket /ws"| Client["Three.js + React 19 3D Office (:5173)"]
    Demo["Demo Simulator / Offline Fallback"] -->|"Auto / Step / Error Test"| Client
```

---

## English

### ✨ Highlights

- **3D Human Avatars (`src/scene/officeGeometry.ts`)**: Sculpted humanoid PO & specialist agents with articulated heads, torsos, upper/lower arms, legs, and knees seated at workstations across 8 architectural rooms.
- **Walking Delegation Animation (`src/scene/OfficeCanvas.tsx`)**: When a cross-room link triggers (`delegation`, `tool`, `report`, `error`), the source avatar stands up, walks to the target room (`to-target`), performs a handoff animation (`delivering`), and returns home (`returning`) alongside curved `QuadraticBezierCurve3` data beams and flying packets.
- **Dynamic `CanvasTexture` Monitors**: Throttled ~10fps live textures on 3 central Hub displays (`NET // SIGNAL STREAM`, 7-node `SECOND BRAIN` radar, `TELEMETRY // OPS`) plus 2 monitors per specialist room (`TERMINAL // LIVE` and animated status equalizer/ring) reacting to `idle`, `working`, `waiting`, and `error`.
- **Daylight Studio UI**: Cool architectural blue-slate daylight lighting (`#cad6e8`), terrazzo floorplate, frosted-glass partition walls with LED rims, soft shadows (`PCFSoftShadowMap`), and a translucent tactical HUD (`TopBar`, `RoomSidebar`, `EventFeed`, `DemoControls`).
- **Live Hooks + Demo & Offline Fallback**: Streams real Antigravity hook lifecycle events (`SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, `PostInvocation`, `Stop`) with automatic 25s TTL decay, or runs 4 built-in demo scenarios (`Feature Pipeline`, `Bugfix Flow`, `Security Audit`, `Error & Recovery`) with seamless client-side **Offline Demo** fallback when the backend is stopped.
- **Fail-Open Privacy Bridge**: `scripts/hook-bridge.mjs` runs as pure Node ESM (`<= 1000ms` HTTP timeout, `1400ms` safety timer), strips code/env payloads (`CodeContent`, `ReplacementContent`, `Content`, `Replacement`, `Target`, `body`, `env`), redacts secrets/tokens, and always exits `0` so agents never stall when the server is offline.

### 🏢 8 Full-Stack Rooms (`shared/protocol.ts`)

| `RoomId` | Display Name | Short Label | Role | Responsibility |
| :--- | :--- | :--- | :--- | :--- |
| `second-brain` | **Phòng Điều Phối (PO)** | `PO HUB` | Product Owner / Orchestrator | Central hub receiving requests, dispatching tasks, and aggregating deliverables |
| `ba` | **Phòng Nghiệp Vụ (BA)** | `BA` | Business Analyst | Requirement clarification, acceptance criteria, and domain discovery |
| `techlead` | **Phòng Kiến Trúc (Techlead)** | `TECHLEAD` | Technical Lead | Architecture design, code review, performance tuning, Git workflow & final quality gate |
| `research` | **Phòng Nghiên Cứu (Research)** | `RESEARCH` | Docs & Web Intelligence | Web search, library evaluation, documentation lookup, and technical spikes |
| `backend` | **Phòng Backend & API** | `BACKEND` | Backend Engineer | Express REST API, WebSocket hub, state machine, and hook bridge |
| `frontend` | **Phòng Frontend & UI** | `FRONTEND` | Frontend Engineer | Three.js 3D viewport, tactical HUD, and interactive controls |
| `auditor` | **Phòng Bảo Mật (Auditor)** | `AUDITOR` | Security Auditor | Read-only security audit, authorization checks, IDOR & input validation |
| `qa-tester` | **Phòng Kiểm Thử (QA)** | `QA` | QA Tester | Test plans, automated tests, regression verification, and bug reproduction |

### 🚀 Quick Start

**Prerequisites:** **Node.js >= 18** and **npm**.

```bash
# 1. Clone and install dependencies
git clone https://github.com/dangtrungc4/ai-office-3d.git
cd ai-office-3d
npm install

# 2. Start both Frontend (:5173) and Backend (:3001)
npm run dev:all
```

Open **[http://localhost:5173](http://localhost:5173)** in your browser (API health check: [http://127.0.0.1:3001/api/health](http://127.0.0.1:3001/api/health)).

<details>
<summary><strong>Available npm scripts & API / WebSocket endpoints</strong></summary>

| Script | Description |
| :--- | :--- |
| `npm run dev:all` | Run Vite dev server (`:5173`) and Express/WS server (`:3001`) concurrently |
| `npm run dev` | Run Vite frontend only (`:5173`, proxies `/api` & `/ws` to `127.0.0.1:3001`) |
| `npm run server` | Run backend server only (`:3001`) via `tsx watch` |
| `npm run typecheck` | Run TypeScript typecheck for frontend and server |
| `npm run lint` | Run ESLint across the repository |
| `npm run test` | Run Vitest unit & integration test suite |
| `npm run build` | Build production frontend bundle to `dist/` |
| `npm run preview` | Preview built production bundle |

**Endpoints:** `GET /api/health`, `GET /api/state`, `POST /api/hooks`, `POST /api/demo/start`, `POST /api/demo/stop`, `POST /api/demo/step`, `POST /api/reset`, and WebSocket `ws://127.0.0.1:3001/ws`.

</details>

### Connecting Another Project

You can monitor AI agent activity in **any other repository** on your machine using a single `AI Office 3D` window.

#### What does the other project need?
- **No extra npm packages** or dependencies to install in the target project.
- **No need to copy** `scripts/hook-bridge.mjs` into the target project.
- Only **3 requirements**:
  1. **Node.js >= 18** installed on the machine.
  2. **Antigravity** running in the target project.
  3. `ai-office-3d` running locally (`npm run dev:all` or `npm run server` listening on `127.0.0.1:3001`).
- Place `.agents/hooks.json` inside `<PATH_TO_OTHER_PROJECT>/.agents/hooks.json` (or globally at `C:\Users\<USER>\.gemini\config\hooks.json` on Windows / `~/.gemini/config/hooks.json` on macOS/Linux).

#### Sample `.agents/hooks.json` (ready to copy)

Replace `<PATH_TO_AI_OFFICE_3D>` with the absolute path where you cloned `ai-office-3d` (for example `D:/projects/ai-office-3d` or `/Users/you/projects/ai-office-3d`):

```json
{
  "ai-office-3d": {
    "SessionStart": [
      {
        "type": "command",
        "command": "node <PATH_TO_AI_OFFICE_3D>/scripts/hook-bridge.mjs SessionStart",
        "timeout": 2
      }
    ],
    "PreToolUse": [
      {
        "matcher": "*",
        "hooks": [
          {
            "type": "command",
            "command": "node <PATH_TO_AI_OFFICE_3D>/scripts/hook-bridge.mjs PreToolUse",
            "timeout": 2
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "*",
        "hooks": [
          {
            "type": "command",
            "command": "node <PATH_TO_AI_OFFICE_3D>/scripts/hook-bridge.mjs PostToolUse",
            "timeout": 2
          }
        ]
      }
    ],
    "PreInvocation": [
      {
        "type": "command",
        "command": "node <PATH_TO_AI_OFFICE_3D>/scripts/hook-bridge.mjs PreInvocation",
        "timeout": 2
      }
    ],
    "PostInvocation": [
      {
        "type": "command",
        "command": "node <PATH_TO_AI_OFFICE_3D>/scripts/hook-bridge.mjs PostInvocation",
        "timeout": 2
      }
    ],
    "Stop": [
      {
        "type": "command",
        "command": "node <PATH_TO_AI_OFFICE_3D>/scripts/hook-bridge.mjs Stop",
        "timeout": 2
      }
    ]
  }
}
```

> **Why an absolute path?** Antigravity runs hook commands with `cwd` inside `.agents/`. Inside `ai-office-3d` itself, `node ../scripts/hook-bridge.mjs <Event>` works relatively; from another project, an absolute path `<PATH_TO_AI_OFFICE_3D>/scripts/hook-bridge.mjs` (using forward slashes `/`) is required. Open a **new chat session** in the target project so Antigravity reloads `hooks.json`.

### Environment Variables

| Variable | Default | Used By | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | `3001` | `server/index.ts` | Port for Express REST API & WebSocket `/ws` |
| `HOST` | `127.0.0.1` | `server/index.ts` | Bind address for backend server |
| `AI_OFFICE_HOOK_URL` | `http://127.0.0.1:3001/api/hooks` | `scripts/hook-bridge.mjs` | Target `/api/hooks` endpoint when using a custom `PORT` or `HOST` |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:3001,http://127.0.0.1:3001` | `server/index.ts` | Comma-separated allowed origins for CORS & WebSocket CSWSH check |

---

<a id="vietnamese"></a>

## Tiếng Việt

### ✨ Tính năng nổi bật

- **Nhân vật 3D có khớp chuyển động (`src/scene/officeGeometry.ts`)**: Tạo hình nhân sự PO & các chuyên gia với đầy đủ đầu, thân, tay trên/dưới, chân và khớp gối ngồi làm việc tại từng phòng ban.
- **Di chuyển bàn giao giữa các phòng (`src/scene/OfficeCanvas.tsx`)**: Khi phát sinh liên kết chéo (`delegation`, `tool`, `report`, `error`), nhân vật phòng nguồn đứng dậy đi bộ sang phòng đích (`to-target`), thực hiện động tác bàn giao (`delivering`) rồi quay về bàn (`returning`), đồng thời có tia cong `QuadraticBezierCurve3` và gói dữ liệu bay giữa 2 phòng.
- **Màn hình `CanvasTexture` động (~10fps)**: Hub trung tâm sở hữu 3 màn hình sống động (`NET // SIGNAL STREAM`, radar 7 phòng `SECOND BRAIN`, `TELEMETRY // OPS`); mỗi phòng chuyên môn có 2 màn hình (`TERMINAL // LIVE` và biểu đồ/vòng tiến độ) đổi màu theo trạng thái `idle`, `working`, `waiting`, `error`.
- **Giao diện Daylight Studio**: Ánh sáng kiến trúc sáng dịu (`#cad6e8`), sàn terrazzo, vách kính mờ viền LED, đổ bóng mềm `PCFSoftShadowMap` và HUD nổi trực quan (`TopBar`, `RoomSidebar`, `EventFeed`, `DemoControls`).
- **Live Hooks + Demo & Offline Fallback**: Nhận trực tiếp 6 hook events (`SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, `PostInvocation`, `Stop`) kèm TTL decay 25 giây tự đưa phòng về `idle`; hỗ trợ 4 kịch bản demo (`Feature Pipeline`, `Bugfix Flow`, `Security Audit`, `Error & Recovery`), `Auto Demo`, `Step`, `Error Test`, `Reset` và tự chuyển sang **Offline Demo** khi tắt backend.

### 🏢 8 Phòng ban Full-Stack (`shared/protocol.ts`)

| `RoomId` | Tên hiển thị trên 3D | Nhãn ngắn (`shortLabel`) | Vai trò | Chức năng chính |
| :--- | :--- | :--- | :--- | :--- |
| `second-brain` | **Phòng Điều Phối (PO)** | `PO HUB` | Product Owner / Orchestrator | Trung tâm điều phối tổng thể, nhận yêu cầu, giao việc tới các phòng chuyên môn và tổng hợp kết quả |
| `ba` | **Phòng Nghiệp Vụ (BA)** | `BA` | Business Analyst | Làm rõ yêu cầu, xác định tiêu chí chấp nhận và phân tích dữ liệu nghiệp vụ |
| `techlead` | **Phòng Kiến Trúc (Techlead)** | `TECHLEAD` | Technical Lead | Thiết kế kiến trúc, review code, tối ưu hiệu năng, quản lý Git và cổng chất lượng cuối |
| `research` | **Phòng Nghiên Cứu (Research)** | `RESEARCH` | Docs & Web Intelligence | Tìm kiếm tài liệu, tra cứu web, đánh giá thư viện và thử nghiệm kỹ thuật mới |
| `backend` | **Phòng Backend & API** | `BACKEND` | Backend Engineer | Phát triển REST API, WebSocket hub, logic máy chủ, xử lý trạng thái và hook bridge |
| `frontend` | **Phòng Frontend & UI** | `FRONTEND` | Frontend Engineer | Xây dựng giao diện 3D Three.js, bảng điều khiển HUD và trải nghiệm tương tác người dùng |
| `auditor` | **Phòng Bảo Mật (Auditor)** | `AUDITOR` | Security Auditor | Kiểm tra bảo mật (chỉ đọc), rà soát phân quyền, IDOR và xác thực dữ liệu đầu vào |
| `qa-tester` | **Phòng Kiểm Thử (QA)** | `QA` | QA Tester | Lập kế hoạch kiểm thử, chạy test tự động, kiểm thử hồi quy và tái hiện lỗi |

### 🚀 Yêu cầu & Cài đặt nhanh

- **Node.js >= 18** (khuyến nghị Node 20/24; hỗ trợ `fetch` và `AbortSignal.timeout`)
- **npm** đi kèm Node.js

```bash
# 1. Cài đặt dependencies
npm install

# 2. Chạy song song Frontend (:5173) và Backend (:3001)
npm run dev:all
```

Mở trình duyệt tại **[http://localhost:5173](http://localhost:5173)** (kiểm tra API: [http://127.0.0.1:3001/api/health](http://127.0.0.1:3001/api/health)).

| Lệnh | Mô tả |
| :--- | :--- |
| `npm run dev:all` | Chạy đồng thời Vite dev (`:5173`) và Telemetry server (`:3001`) |
| `npm run dev` | Chỉ chạy Frontend Vite (`:5173`, proxy `/api` và `/ws` sang `127.0.0.1:3001`) |
| `npm run server` | Chỉ chạy Backend Express + WebSocket (`:3001`) với `tsx watch` |
| `npm run typecheck` | Kiểm tra kiểu TypeScript cho cả Frontend (`tsconfig.json`) và Server (`tsconfig.server.json`) |
| `npm run lint` | Kiểm tra ESLint toàn bộ dự án |
| `npm run test` | Chạy bộ unit & integration test bằng Vitest |
| `npm run build` | Build production Frontend ra thư mục `dist/` |
| `npm run preview` | Xem trước bản build production |

### 🔗 Hướng dẫn kết nối với Project khác

Bạn có thể dùng một cửa sổ `AI Office 3D` duy nhất để theo dõi trực tiếp AI Agents đang làm việc ở **bất kỳ project nào khác** trên máy.

#### Project khác cần những gì?
- **Không cần cài đặt thêm bất kỳ npm package hay thư viện nào** vào project khác.
- **Không cần copy** `scripts/hook-bridge.mjs` sang project khác.
- Chỉ cần đảm bảo 3 điều kiện:
  1. Máy đã cài **Node.js >= 18**.
  2. Đang chạy **Antigravity** ở project cần theo dõi.
  3. Server `ai-office-3d` đang bật (`npm run dev:all` hoặc tối thiểu `npm run server` tại `http://127.0.0.1:3001`).
- Tạo file cấu hình hook tại **một trong hai vị trí**:
  - **Riêng cho project đó**: `<PATH_TO_OTHER_PROJECT>/.agents/hooks.json`
  - **Global cho mọi project**: `C:\Users\<USER>\.gemini\config\hooks.json` (Windows) hoặc `~/.gemini/config/hooks.json` (macOS/Linux)

#### File `.agents/hooks.json` mẫu (dùng ngay)

Thay `<PATH_TO_AI_OFFICE_3D>` bằng đường dẫn tuyệt đối tới thư mục bạn đã clone repo `ai-office-3d` (ví dụ `D:/projects/ai-office-3d` trên Windows hoặc `/Users/you/projects/ai-office-3d` trên macOS/Linux):

```json
{
  "ai-office-3d": {
    "SessionStart": [
      {
        "type": "command",
        "command": "node <PATH_TO_AI_OFFICE_3D>/scripts/hook-bridge.mjs SessionStart",
        "timeout": 2
      }
    ],
    "PreToolUse": [
      {
        "matcher": "*",
        "hooks": [
          {
            "type": "command",
            "command": "node <PATH_TO_AI_OFFICE_3D>/scripts/hook-bridge.mjs PreToolUse",
            "timeout": 2
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "*",
        "hooks": [
          {
            "type": "command",
            "command": "node <PATH_TO_AI_OFFICE_3D>/scripts/hook-bridge.mjs PostToolUse",
            "timeout": 2
          }
        ]
      }
    ],
    "PreInvocation": [
      {
        "type": "command",
        "command": "node <PATH_TO_AI_OFFICE_3D>/scripts/hook-bridge.mjs PreInvocation",
        "timeout": 2
      }
    ],
    "PostInvocation": [
      {
        "type": "command",
        "command": "node <PATH_TO_AI_OFFICE_3D>/scripts/hook-bridge.mjs PostInvocation",
        "timeout": 2
      }
    ],
    "Stop": [
      {
        "type": "command",
        "command": "node <PATH_TO_AI_OFFICE_3D>/scripts/hook-bridge.mjs Stop",
        "timeout": 2
      }
    ]
  }
}
```

> **Lưu ý về đường dẫn:** Antigravity chạy lệnh hook với `cwd` nằm tại `.agents/`. Vì vậy, trong chính repo `ai-office-3d` mới dùng `node ../scripts/hook-bridge.mjs <Event>`, còn ở **project khác** bạn **phải dùng đường dẫn tuyệt đối** `node <PATH_TO_AI_OFFICE_3D>/scripts/hook-bridge.mjs <Event>` (nên dùng dấu `/` để tránh lỗi escape `\` trong JSON trên Windows).

#### Cách kích hoạt
1. Bật `ai-office-3d` bằng `npm run dev:all` và mở [http://localhost:5173](http://localhost:5173).
2. Lưu file `.agents/hooks.json` ở project khác (hoặc file global `.gemini/config/hooks.json`).
3. **Mở một phiên chat mới** trong Antigravity tại project khác để Antigravity nạp cấu hình `hooks.json` (sự kiện `SessionStart` sẽ lập tức hiện trên Event Feed và văn phòng 3D).

#### Cách phân loại phòng ban & Cơ chế Fail-open
- **`server/services/hookMapper.ts`** tự phân loại sự kiện theo:
  - **Research / Browser tools** (`browser_*`, `fetch_*`, `search_web`, `read_url_content`, `web_search`) → **Phòng Nghiên Cứu (Research)**.
  - **Ủy thác subagent** (`invoke_subagent`, `send_message`) → tạo tia nối (`delegation` / `report`) tới phòng đích.
  - **Đường dẫn file, lệnh terminal & `agentName`**: `auditor`/`security`/`idor`/`npm audit`/`bandit` → **Auditor**; `qa`/`tests/`/`vitest`/`playwright`/`npm test`/`pytest` → **QA**; `techlead`/`architecture`/`eslint`/`tsc`/`vite build`/`git ` → **Techlead**; `frontend`/`src/`/`index.html`/`components`/`scene` → **Frontend & UI**; `backend`/`server/`/`scripts/`/`tsx`/`api` → **Backend & API**; `research`/`browser` → **Research**; `ba`/`docs/`/`project_context.md`/`specs` → **BA**; `po`/`second-brain` hoặc mặc định → **Phòng Điều Phối (PO)** (kèm nhớ ngữ cảnh theo `conversationId`).
- **Fail-open & Bảo mật**: Khi tắt server `ai-office-3d`, `scripts/hook-bridge.mjs` timeout sau `1000ms` (safety exit `1400ms`), vẫn in `{"decision":"allow"}` cho `PreToolUse` (hoặc `{}` cho event khác) và thoát `exit 0` nên hoàn toàn không làm kẹt project khác. Payload code (`CodeContent`, `ReplacementContent`, `Content`, `Replacement`, `Target`, `body`, `env`) bị cắt bỏ và token/mật khẩu/URL credentials/đường dẫn `.env`, `.ssh`, `.key` được ẩn (`[REDACTED]`).

### ⚙️ Tùy chỉnh & Biến môi trường

| Biến môi trường | Mặc định | Thành phần sử dụng | Mô tả |
| :--- | :--- | :--- | :--- |
| `PORT` | `3001` | `server/index.ts` | Cổng lắng nghe của Express REST API & WebSocket `/ws` |
| `HOST` | `127.0.0.1` | `server/index.ts` | Địa chỉ bind của backend server (mặc định loopback IPv4) |
| `AI_OFFICE_HOOK_URL` | `http://127.0.0.1:3001/api/hooks` | `scripts/hook-bridge.mjs` | Endpoint đích nhận hook payload nếu đổi `PORT` hoặc `HOST` |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:3001,http://127.0.0.1:3001` | `server/index.ts` | Danh sách Origin cho phép CORS & WebSocket `/ws` (phân cách bởi `,`) |

Ví dụ đổi sang cổng `3002` trong PowerShell:

```powershell
$env:PORT="3002"
$env:AI_OFFICE_HOOK_URL="http://127.0.0.1:3002/api/hooks"
npm run server
```

> Lưu ý: Nếu đổi `PORT` khác `3001` và chạy Frontend dev qua `npm run dev`, cần cập nhật `target` trong `vite.config.ts`.
