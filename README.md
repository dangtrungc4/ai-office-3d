# AI Office 3D

Trung tâm điều khiển mô phỏng văn phòng AI **3D Isometric** (Three.js + React 19 + Express 5 + WebSocket) trực quan hóa hoạt động thời gian thực của đội ngũ **Antigravity AI Agents / Subagents** thông qua hệ thống Hooks, đồng thời tích hợp chế độ mô phỏng **Demo / Simulate** ngay trên giao diện.

---

## 1. Giới thiệu AI Office 3D

- **Trực quan hóa văn phòng 3D**: Gồm 1 Hub điều phối trung tâm và 7 phòng chuyên môn bố trí theo mặt bằng kiến trúc Full-Stack.
- **Theo dõi Hook thật (Real-time Telemetry)**: Nhận sự kiện vòng đời agent (`SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, `PostInvocation`, `Stop`) qua `scripts/hook-bridge.mjs`, phân loại phòng tự động và phát WebSocket `/ws` tới giao diện 3D.
- **Chủ động mô phỏng (Demo / Simulate)**: Hỗ trợ chạy tự động, đi từng bước, giả lập lỗi và tự chuyển sang **Offline Demo** nếu backend chưa khởi động.
- **An toàn & Fail-open**: `hook-bridge.mjs` lược bỏ payload code/bí mật nhạy cảm, giới hạn timeout 1 giây và luôn `exit 0` để không bao giờ làm kẹt agent khi tắt server.

---

## 2. Yêu cầu & Cài đặt nhanh

### Yêu cầu môi trường

- **Node.js >= 18** (hỗ trợ `fetch` và `AbortSignal.timeout`; dự án phát triển trên Node.js v24)
- **npm** (đi kèm Node.js)

### Cài đặt & chạy local

```bash
# 1. Cài đặt dependencies
npm install

# 2. Chạy song song Frontend (:5173) và Backend (:3001)
npm run dev:all
```

Sau khi khởi động thành công, mở trình duyệt tại:

- **Giao diện 3D**: [http://localhost:5173](http://localhost:5173)
- **Backend Health Check**: [http://127.0.0.1:3001/api/health](http://127.0.0.1:3001/api/health)

### Các lệnh npm khác

| Lệnh                 | Mô tả                                                                                               |
| :-------------------- | :---------------------------------------------------------------------------------------------------- |
| `npm run dev:all`   | Chạy đồng thời Vite dev (`:5173`) và Telemetry server (`:3001`)                              |
| `npm run dev`       | Chỉ chạy Frontend Vite (`:5173`, proxy `/api` và `/ws` sang `127.0.0.1:3001`)              |
| `npm run server`    | Chỉ chạy Backend Express + WebSocket (`:3001`) với `tsx watch`                                 |
| `npm run typecheck` | Kiểm tra kiểu TypeScript cho cả Frontend (`tsconfig.json`) và Server (`tsconfig.server.json`) |
| `npm run lint`      | Kiểm tra ESLint toàn bộ dự án                                                                    |
| `npm run test`      | Chạy bộ unit & integration test bằng Vitest                                                        |
| `npm run build`     | Build production Frontend ra thư mục `dist/`                                                      |
| `npm run preview`   | Xem trước bản build production                                                                     |

---

## 3. Kiến trúc & 8 Phòng ban Full-Stack

### Luồng dữ liệu tổng quát

```text
Antigravity (.agents/hooks.json)
   │  stdin JSON (6 hook events)
   ▼
scripts/hook-bridge.mjs (Pure Node ESM, timeout 1000ms, fail-open exit 0)
   │  POST http://127.0.0.1:3001/api/hooks
   ▼
server/ (Express 5 + ws tại 127.0.0.1:3001)
   ├─ hookMapper.ts     -> Heuristic map tool/path/command/agent -> RoomId
   ├─ officeStore.ts    -> In-memory state, KPIs, ActiveLinks, TTL decay 25s
   └─ WebSocket /ws     -> Broadcast snapshot & event thời gian thực
   ▼
src/ (React 19 + Three.js + Tailwind CSS v4 tại :5173)
   └─ OfficeCanvas + HUD (TopBar KPIs, RoomSidebar, EventFeed, DemoControls)
```

### Danh sách 8 phòng ban (khớp `shared/protocol.ts`)

| `RoomId`       | Tên hiển thị trên 3D                 | Nhãn ngắn (`shortLabel`) | Vai trò                     | Chức năng chính                                                                                                     |
| :--------------- | :--------------------------------------- | :--------------------------- | :--------------------------- | :--------------------------------------------------------------------------------------------------------------------- |
| `second-brain` | **Phòng Điều Phối (PO)**       | `PO HUB`                   | Product Owner / Orchestrator | Trung tâm điều phối tổng thể, nhận yêu cầu, giao việc tới các phòng chuyên môn và tổng hợp kết quả |
| `ba`           | **Phòng Nghiệp Vụ (BA)**        | `BA`                       | Business Analyst             | Làm rõ yêu cầu, xác định tiêu chí chấp nhận và phân tích dữ liệu nghiệp vụ                           |
| `techlead`     | **Phòng Kiến Trúc (Techlead)**  | `TECHLEAD`                 | Technical Lead               | Thiết kế kiến trúc, review code, tối ưu hiệu năng, quản lý Git và cổng chất lượng cuối                 |
| `research`     | **Phòng Nghiên Cứu (Research)** | `RESEARCH`                 | Docs & Web Intelligence      | Tìm kiếm tài liệu, tra cứu web, đánh giá thư viện và thử nghiệm kỹ thuật mới                           |
| `backend`      | **Phòng Backend & API**           | `BACKEND`                  | Backend Engineer             | Phát triển REST API, WebSocket hub, logic máy chủ, xử lý trạng thái và hook bridge                            |
| `frontend`     | **Phòng Frontend & UI**           | `FRONTEND`                 | Frontend Engineer            | Xây dựng giao diện 3D Three.js, bảng điều khiển HUD và trải nghiệm tương tác người dùng                |
| `auditor`      | **Phòng Bảo Mật (Auditor)**     | `AUDITOR`                  | Security Auditor             | Kiểm tra bảo mật (chỉ đọc), rà soát phân quyền, IDOR và xác thực dữ liệu đầu vào                     |
| `qa-tester`    | **Phòng Kiểm Thử (QA)**         | `QA`                       | QA Tester                    | Lập kế hoạch kiểm thử, chạy test tự động, kiểm thử hồi quy và tái hiện lỗi                             |

### Trực quan hóa hoạt động trong 3D

- **Di chuyển nhân vật giữa các phòng**: Khi có liên kết chéo (`delegation`, `tool`, `report`, `error`), nhân vật tại phòng nguồn sẽ đứng dậy đi bộ sang phòng đích (`to-target`), thực hiện động tác bàn giao (`delivering`) rồi quay về bàn làm việc (`returning`), đi kèm đường tia cong mang gói dữ liệu bay giữa 2 phòng.
- **Màn hình động (`CanvasTexture`)**:
  - Hub trung tâm có 3 màn hình sống động (sóng tín hiệu `NET // SIGNAL STREAM`, radar 7 phòng `SECOND BRAIN`, và log/biểu đồ `TELEMETRY // OPS`).
  - Mỗi phòng chuyên môn có 2 màn hình (`TERMINAL // LIVE` và biểu đồ cột/vòng tiến độ trạng thái), tự đổi màu và tốc độ animation theo trạng thái `idle` (xám), `working` (màu phòng), `waiting` (vàng), `error` (đỏ).

### 2 Chế độ hoạt động

1. **Live Hooks (`mode: "live"`)**: Mặc định khi khởi động server; hiển thị trực tiếp mọi sự kiện từ Antigravity Hooks. Nếu một phòng ở trạng thái `working`/`waiting` quá 25 giây không có event mới, hệ thống tự động đưa về `idle` (TTL decay) để tránh kẹt trạng thái.
2. **Demo / Simulate (`mode: "demo"`)**: Chọn 1 trong 4 kịch bản (`Feature Pipeline`, `Bugfix Flow`, `Security Audit`, `Error & Recovery`), nhấn **Auto Demo** để chạy tự động hoặc **Step** để đi từng bước. Nếu server backend chưa bật, Frontend tự kích hoạt **Offline Demo** để vẫn xem được đầy đủ hiệu ứng 3D.

---

## 4. Hướng dẫn kết nối với Project khác

Bạn có thể dùng một cửa sổ `AI Office 3D` duy nhất để quan sát trực tiếp hoạt động AI Agents đang code ở **bất kỳ repository/project nào khác** trên máy.

### Project khác cần những gì?

- **Không cần cài đặt thêm bất kỳ npm package hay thư viện nào** vào project khác.
- **Không cần copy** `scripts/hook-bridge.mjs` sang project khác.
- Chỉ cần đảm bảo 3 điều kiện trên máy:
  1. Đã cài **Node.js >= 18**.
  2. Đang chạy **Antigravity** ở project cần theo dõi.
  3. Server `ai-office-3d` đang bật (`npm run dev:all` hoặc tối thiểu `npm run server` để lắng nghe tại `http://127.0.0.1:3001`).
- Tạo file cấu hình hook tại **một trong hai vị trí**:
  - **Chỉ áp dụng cho project đó**: `<đường-dẫn-project-khác>/.agents/hooks.json`
  - **Áp dụng global cho mọi project trên Windows**: `C:\Users\<TênUser>\.gemini\config\hooks.json`

### File `.agents/hooks.json` mẫu (dùng ngay)

Tạo file `.agents/hooks.json` trong project khác với nội dung sau (thay `<PATH_TO_AI_OFFICE_3D>` bằng đường dẫn tuyệt đối tới thư mục bạn đã clone repo `ai-office-3d`, ví dụ `D:/projects/ai-office-3d` trên Windows hoặc `/Users/you/projects/ai-office-3d` trên macOS/Linux):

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

> **Lưu ý quan trọng về đường dẫn:** Antigravity thực thi lệnh hook với thư mục làm việc (`cwd`) nằm tại `.agents/`. Vì vậy, bên trong chính repo `ai-office-3d` mới dùng đường dẫn tương đối `node ../scripts/hook-bridge.mjs <Event>`, còn khi kết nối từ **project khác** bạn **bắt buộc phải dùng đường dẫn tuyệt đối** `node <PATH_TO_AI_OFFICE_3D>/scripts/hook-bridge.mjs <Event>` (nên dùng dấu `/` để tránh lỗi escape `\` trong JSON trên Windows).

### Cách kích hoạt

1. Bật `ai-office-3d` bằng `npm run dev:all` và mở [http://localhost:5173](http://localhost:5173).
2. Lưu file `.agents/hooks.json` ở project khác (hoặc file global `C:\Users\<TênUser>\.gemini\config\hooks.json`).
3. **Mở một phiên chat / conversation mới** trong Antigravity tại project khác để Antigravity nạp cấu hình `hooks.json` (sự kiện `SessionStart` sẽ lập tức xuất hiện trên Event Feed và văn phòng 3D).

### Cách hoạt động & Phân loại phòng ban

- **Tự động phân loại (`server/services/hookMapper.ts`)**:
  - **Công cụ nghiên cứu / trình duyệt**: `browser_*`, `fetch_*`, `search_web`, `read_url_content`, `web_search` → **Phòng Nghiên Cứu (Research)**.
  - **Ủy thác / nhắn subagent**: `invoke_subagent`, `send_message` → tạo tia nối (`delegation` / `report`) tới phòng đích tương ứng.
  - **Đường dẫn file, lệnh terminal & tên agent (`agentName`)**:
    - `auditor`, `security`, `idor`, `npm audit`, `bandit` → **Phòng Bảo Mật (Auditor)**
    - `qa-tester`, `qa`, `tests/`, `vitest`, `playwright`, `npm test`, `pytest` → **Phòng Kiểm Thử (QA)**
    - `techlead`, `tech-lead`, `architecture`, `eslint`, `tsc`, `vite build`, `git ` → **Phòng Kiến Trúc (Techlead)**
    - `frontend`, `src/`, `index.html`, `components`, `scene` → **Phòng Frontend & UI**
    - `backend`, `server/`, `scripts/`, `.agents/hooks.json`, `tsx`, `node scripts/`, `curl .../api`, `api` → **Phòng Backend & API**
    - `research`, `browser` → **Phòng Nghiên Cứu (Research)**
    - `ba`, `business analyst`, `docs/`, `project_context.md`, `specs` → **Phòng Nghiệp Vụ (BA)**
    - `po`, `second-brain`, `second_brain`, `product owner` (hoặc mặc định khi chưa xác định được) → **Phòng Điều Phối (PO)**
  - **Nhớ ngữ cảnh theo phiên (`conversationId`)**: Các lượt gọi tool tiếp theo của cùng một agent sẽ giữ nguyên phòng của agent đó cho tới khi chuyển sang dấu hiệu phòng rõ ràng hơn.
- **Cơ chế Fail-open & Bảo mật**:
  - Khi server `ai-office-3d` **đang tắt**, `scripts/hook-bridge.mjs` sẽ timeout sau `1000ms` (tối đa `1400ms` với safety timer), vẫn in `{"decision":"allow"}` cho `PreToolUse` (hoặc `{}` cho event khác) và thoát với mã `0`. Project khác vẫn chạy bình thường, không bị chặn tool hay lỗi phiên làm việc.
  - Nội dung file code (`CodeContent`, `ReplacementContent`, `Content`, `Replacement`, `Target`, `body`, `env`) bị cắt bỏ ngay tại `hook-bridge.mjs`, và các chuỗi token/mật khẩu/URL chứa credentials/đường dẫn `.env`, `.ssh`, `.key` cũng được ẩn (`[REDACTED]`) trước khi hiển thị.

---

## 5. Tùy chỉnh & Biến môi trường

| Biến môi trường    | Mặc định                                                                                 | Thành phần sử dụng      | Mô tả                                                                                                 |
| :--------------------- | :------------------------------------------------------------------------------------------ | :-------------------------- | :------------------------------------------------------------------------------------------------------ |
| `PORT`               | `3001`                                                                                    | `server/index.ts`         | Cổng lắng nghe của Express REST API & WebSocket `/ws`                                              |
| `HOST`               | `127.0.0.1`                                                                               | `server/index.ts`         | Địa chỉ bind của backend server (mặc định loopback IPv4)                                         |
| `AI_OFFICE_HOOK_URL` | `http://127.0.0.1:3001/api/hooks`                                                         | `scripts/hook-bridge.mjs` | Endpoint đích nhận hook payload nếu bạn đổi `PORT` hoặc `HOST` của server                  |
| `ALLOWED_ORIGINS`    | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:3001,http://127.0.0.1:3001` | `server/index.ts`         | Danh sách Origin được phép gọi CORS và kết nối WebSocket `/ws` (phân cách bởi dấu `,`) |

Ví dụ chạy server trên cổng khác (ví dụ `3002`) trong PowerShell:

```powershell
$env:PORT="3002"
$env:AI_OFFICE_HOOK_URL="http://127.0.0.1:3002/api/hooks"
npm run server
```

> Lưu ý: Nếu đổi `PORT` khác `3001` và chạy Frontend dev qua `npm run dev`, cần cập nhật lại `target` trong `vite.config.ts` để Vite proxy trỏ đúng cổng mới.
