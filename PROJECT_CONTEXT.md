# PROJECT_CONTEXT.md

> Đặt ở gốc repository của từng dự án. Mỗi dự án một bản. PO yêu cầu Techlead quét repo để sinh bản nháp, người dùng đọc và chỉnh, sau đó mọi agent đọc file này đầu tiên.
> Chỗ nào không chắc, ghi `CẦN XÁC NHẬN` thay vì đoán.

## 1. Tổng quan
- Tên dự án / mục đích (1-2 câu): **AI Office 3D** — Trung tâm điều khiển 3D trực quan hóa hoạt động thời gian thực của đội ngũ AI Dev-Support (1 Hub trung tâm `SECOND BRAIN [PO]` + 7 phòng chuyên môn), hỗ trợ đồng thời dữ liệu Hook thật từ Antigravity (`.agents/hooks.json`) và chế độ Simulate/Demo trên giao diện.
- Trạng thái: đang phát triển

## 2. Stack & môi trường
- Ngôn ngữ / framework / phiên bản (backend, frontend):
  - Runtime: **Node.js v24.16.0**, **npm 9.9.4**, **TypeScript ~5.9.3** (ESM)
  - Frontend: **React 19.3.x**, **Vite 8.4.x**, **Three.js 0.187.x** (`three` + `@types/three`), **Tailwind CSS v4.3.x** (`@tailwindcss/vite`), **Lucide React** (`lucide-react`)
  - Backend: **Express 5.3.x**, **WebSocket (`ws` 8.23.x)**, chạy TypeScript trực tiếp qua `tsx`
  - Testing & Quality: **Vitest 5.1.x**, **ESLint 10 + typescript-eslint 8**
- Cách chạy local:
  - Chạy song song Backend (`:3001`) + Frontend (`:5173`): `npm run dev:all`
  - Hoặc chạy riêng 2 terminal: `npm run server` và `npm run dev`
  - Vite proxy tự chuyển `/api/*` và `/ws` từ `:5173` sang `http://localhost:3001`
- Database & dịch vụ liên quan:
  - Không sử dụng database rời; toàn bộ trạng thái 8 phòng, KPIs, active links và log sự kiện gần nhất lưu **in-memory** trên Node.js server (`server/state/officeStore.ts`).
  - Nguồn sự kiện thật đến từ Antigravity Agent Hooks cấu hình tại `.agents/hooks.json` gọi `node scripts/hook-bridge.mjs`.

## 3. Cấu trúc thư mục
- Thư mục quan trọng và vai trò từng cái:
  - `.agents/agents/`: Mô tả vai trò đội AI Dev-Support (tài liệu hệ thống có sẵn)
  - `.agents/hooks.json`: Cấu hình Antigravity hooks cho 6 sự kiện (`SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, `PostInvocation`, `Stop`)
  - `shared/`: Single source of truth cho types, room definitions, API & WebSocket contract (`shared/protocol.ts`)
  - `server/`: Express REST API + WebSocket server (`server/index.ts`, `server/routes/api.ts`, `server/state/officeStore.ts`, `server/services/hookMapper.ts`, `server/services/demoSimulator.ts`)
  - `scripts/`: Bridge CLI nhận `stdin` từ Antigravity hook (`scripts/hook-bridge.mjs`) — pure Node ESM, độ trễ thấp, fail-open
  - `src/`: Giao diện Frontend React + Three.js (`src/scene/`, `src/components/`, `src/hooks/`)
  - `tests/`: Bộ kiểm thử Vitest (protocol, backend API/mapper, frontend)
  - `docs/`: Tài liệu thiết kế kỹ thuật và contract (`docs/architecture.md`)
- Nơi đặt file chính:
  - Routes/API: `server/routes/api.ts`
  - State & Services: `server/state/officeStore.ts`, `server/services/`
  - 3D Scene & Components: `src/scene/`, `src/components/`, `src/hooks/`
  - Tests: `tests/`

## 4. Lệnh thường dùng
- Chạy app (Frontend Vite `:5173`): `npm run dev`
- Chạy server (Backend Express + WS `:3001`): `npm run server`
- Chạy cả Frontend + Backend cùng lúc: `npm run dev:all`
- Build production frontend: `npm run build`
- Chạy test: `npm run test`
- Lint / format: `npm run lint`
- Kiểm tra kiểu TypeScript: `npm run typecheck`

## 5. Quy ước code
- Style, đặt tên, pattern đang dùng:
  - TypeScript `strict: true`, không để unused locals/parameters.
  - Component React viết dạng functional component + hooks (`PascalCase.tsx`); module logic/services dùng `camelCase.ts`.
  - Mọi room IDs (`second-brain`, `ba`, `techlead`, `backend`, `frontend`, `auditor`, `qa-tester`, `research`) và status (`idle | working | waiting | error`) phải import từ `shared/protocol.ts`.
  - Hook script `scripts/hook-bridge.mjs` bắt buộc **fail-open**: luôn trả `{"decision":"allow"}` cho `PreToolUse`, `{}` cho event khác, timeout ngắn (`<= 1200ms`) và luôn `exit 0` ngay cả khi server tắt.
- Cách viết test:
  - Dùng `vitest` (`tests/**/*.test.ts`), test logic thuần (`hookMapper`, `officeStore`, `protocol`) và endpoint Express.
- API: định dạng request/response, mã lỗi, versioning:
  - Chuẩn JSON thống nhất `{ ok: true, ... }` hoặc `{ ok: false, error: string }`.
  - REST endpoints dùng prefix `/api/*`, WebSocket dùng `/ws`; chi tiết xem `docs/architecture.md`.

## 6. Vùng cấm / cần cẩn thận
- File, bảng, module không được sửa nếu chưa hỏi:
  - `AGENTS.md` và `.agents/agents/*.md` (quy tắc hệ thống của văn phòng AI).
  - `shared/protocol.ts`: không tự ý breaking change contract khi chưa có Techlead duyệt (Backend & Frontend phụ thuộc song song).
- Thao tác nguy hiểm / cần cẩn thận:
  - `.agents/hooks.json` và `scripts/hook-bridge.mjs`: lỗi cú pháp, in sai stdout, treo tiến trình hoặc `exit != 0` có thể làm kẹt hoặc lỗi agent thật khi chạy trong Antigravity. Bắt buộc test kỹ fail-open và timeout <= 2s.
  - Không lưu hoặc log bí mật, token, hoặc nội dung nhạy cảm từ `toolCall.args` ra file hoặc hiển thị không che chắn nếu có dữ liệu nhạy cảm.

## 7. Dữ liệu & nghiên cứu
- Nguồn dữ liệu, vị trí, định dạng:
  - Nguồn thật: Hook events từ Antigravity (`stdin` JSON camelCase với `hookEventName` PascalCase: `SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, `PostInvocation`, `Stop`).
  - Nguồn mô phỏng: Kịch bản demo tích hợp sẵn (`DEMO_SCENARIOS` trong `shared/protocol.ts`, chạy từ `server/services/demoSimulator.ts` và fallback client nếu offline).
- Quy ước đặt tên, đơn vị:
  - Tọa độ 3D tính theo world units (trục Y hướng lên), timestamp theo chuẩn ISO-8601 UTC.
- Dữ liệu nhạy cảm cần che:
  - Khi log hoặc hiển thị `toolCall.args` trên HUD/EventFeed, chỉ trích xuất tóm tắt (tool name, target path/command ngắn) và tránh dump nguyên payload nhạy cảm (env, keys, headers).

## 8. Ngưỡng tự làm / hỏi (ghi đè mặc định trong AGENTS.md nếu cần)
- Số file tối đa cho "việc nhỏ": 3
- Việc luôn phải hỏi thêm (đặc thù dự án):
  - Đổi cấu trúc `shared/protocol.ts` gây breaking change giữa Backend và Frontend.
  - Kích hoạt hoặc sửa `.agents/hooks.json` làm thay đổi luồng tool runner nếu chưa xác minh fail-open.
  - Thêm database ngoài hoặc thay đổi thư viện 3D/framework chính.
- Việc luôn được tự làm thêm (đặc thù dự án):
  - Thêm kịch bản demo mới tuân thủ `DemoScenarioId` / `OfficeStateSnapshot`.
  - Tinh chỉnh ánh sáng, vật liệu, hiệu ứng 3D, layout HUD trong `src/`.
  - Bổ sung unit test trong `tests/`.
  - Tự động thực hiện quy trình Pull Request sau khi thay đổi đã pass đầy đủ `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`: tạo nhánh mới → commit → `git push` → mở PR (`gh pr create`) → merge vào `main` (`gh pr merge --merge --delete-branch`) → `git pull origin main`, không cần hỏi lại trước khi push/merge PR (vẫn tuyệt đối không force push hoặc sửa lịch sử Git).

## 9. Git workflow
- Nhánh chính, quy ước đặt tên nhánh:
  - Nhánh chính: `main`
  - Nhánh tính năng / sửa lỗi / tài liệu: `feat/<ten>`, `fix/<ten>`, `chore/<ten>`, `docs/<ten>`, `style/<ten>` (ví dụ `feat/backend-hooks`, `docs/bilingual-readme-showcase`)
- Quy ước commit: **Conventional Commits** (`feat:`, `fix:`, `refactor:`, `chore:`, `docs:`, `style:`, `test:`)
- Ai được push/merge: Techlead được phép tự động push nhánh mới, tạo PR và merge PR vào `main` sau khi pass cổng chất lượng cuối (theo quy tắc auto PR đã được người dùng phê duyệt); **không** force push hay sửa lịch sử Git.
- Quy trình PR / review: chạy tuần tự `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` để Techlead duyệt cổng cuối → tạo nhánh phụ → commit → push → `gh pr create` → `gh pr merge --merge --delete-branch` → chuyển về `main` và chạy `git pull origin main`.

## 10. Tài liệu
- Nơi đặt tài liệu: `docs/` (hiện có `docs/architecture.md`), `PROJECT_CONTEXT.md`, `README.md` (nếu bổ sung).
- Quy ước viết tài liệu: Tiếng Việt cho mô tả nghiệp vụ/hướng dẫn, giữ nguyên thuật ngữ kỹ thuật, tên symbol và payload JSON.

## 11. Ghi chú / quyết định đã chốt
- **Chọn Vanilla `three` + `@types/three` (thay vì `@react-three/fiber` + `@react-three/drei`)**: Kiểm soát trực tiếp WebGL render loop, raycasting, camera tweening và HTML 2D labels; tránh rủi ro xung đột peer dependencies giữa React 19.3, Three.js 0.187 và `drei`.
- **Chọn TypeScript ~5.9.3 (thay vì 7.0.x)**: Tương thích hoàn toàn với `typescript-eslint@8.x`, Vite 8 và Vitest 5.
- **Chọn `scripts/hook-bridge.mjs` bằng pure Node ESM**: Thời gian khởi chạy nhanh (~30-50ms) so với spawn `tsx`, đảm bảo đáp ứng giới hạn timeout 2s của Antigravity hooks và fail-open an toàn.
- **Tách ranh giới làm việc song song**: `shared/protocol.ts` chốt trước; Backend sở hữu `server/`, `scripts/`, `.agents/hooks.json`; Frontend sở hữu `src/`, `index.html`.
- **Quy ước Auto Pull Request & Merge vào `main`**: Mọi thay đổi sau khi pass đầy đủ `typecheck`, `lint`, `test`, `build` được tự động tạo nhánh → commit → push → mở PR → merge vào `main` → xóa nhánh phụ và đồng bộ `main` mà không cần hỏi lại trước khi push/merge PR (vẫn giữ nguyên quy tắc không force push và không sửa lịch sử Git).
