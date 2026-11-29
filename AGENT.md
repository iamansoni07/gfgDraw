# GFG Draw — Agent Source of Truth

This file is the single reference for AI coding agents working in this repository. Prefer facts in this document over assumptions from generic Excalidraw or MERN tutorials. Do not invent endpoints, routes, or files that are not listed here.

---

## 1. Project Overview & Problem Statement

**GFG Draw** is a persistent lecture whiteboard for Data Structures & Algorithms instructors (mentorship / GeeksforGeeks-style teaching).

**Problem:** Live DSA lectures need diagrams (trees, arrays, linked lists, graphs) that survive the session. Generic drawing tools reset on refresh, do not give instructors a board library, and do not offer a student-safe read-only link.

**Product intent:** Instructors log in, create boards in GFG Draw's own canvas editor (`WhiteboardApp`, native Canvas 2D engine), save them to MongoDB, and share a read-only student link. Students open the link without an account; they can view, step through walkthroughs and replay the drawing, but not edit.

**Excalidraw is gone.** The old `/board` editor embedded `@excalidraw/excalidraw`; it was removed (component, dependency, Vite alias, CSS). Boards saved by it are converted on open (see `engine/legacyExcalidraw.ts`).

---

## 2. Tech Stack & Directory Structure

| Layer | Stack |
| --- | --- |
| Frontend | React 19, Vite 8, React Router 7, Axios, Yjs (in-memory doc for lecture boards; IndexedDB for `/canvas`), Tailwind 4 |
| Lecture API (`backend/`) | Node.js, Express 5, Mongoose 9, CORS, dotenv. No auth library: scrypt + HMAC tokens from `node:crypto` |
| Database | MongoDB (URI via `backend/.env` → `MONGO_URI`) |
| Sync server (`server/`) | Hono + SQLite + y-websocket relay for `/canvas` rooms (separate; not used by lecture boards) |
| Dev | Frontend `npx vite` in `frontend/` (`:5173`); backend `npm run dev` in `backend/` (nodemon, `:5050`) |

```
backend/
├── .env                      # PORT, MONGO_URI, AUTH_SECRET — never commit (.env.example lists keys)
├── app.js                    # the Express app: dotenv first; CORS (CORS_ORIGIN), express.json (JSON_LIMIT, 10 MB; 4 MB on Vercel), DB-connect middleware, routes, JSON errors
├── index.js                  # long-running server entry (PORT, default 5050)
├── api/index.js, vercel.json # Vercel serverless entry (exports app.js). Vercel caps request bodies at 4.5 MB
├── config/db.js              # cached mongoose connection (serverless-friendly, bufferCommands off)
├── middleware/auth.js        # requireAuth / optionalAuth (Bearer token)
├── middleware/errors.js      # JSON 404 + error handler (413, bad JSON, validation)
├── middleware/rateLimit.js   # in-memory per-IP limit for login/register
├── utils/auth.js             # scrypt password hashes; signed tokens (30 days)
├── models/User.js, Board.js, BoardFile.js
├── controllers/authController.js, boardController.js, fileController.js
└── routes/authRoutes.js, boardRoutes.js
frontend/src/
├── App.jsx                   # AuthProvider + routes + theme
├── api/client.ts             # axios instance (token header), API_ORIGIN, resolveAssetUrl, describeError
├── auth/AuthContext.tsx      # useAuth, RequireAuth
├── hooks/useBoardAutosave.ts # debounced autosave + retry + beforeunload
├── types/board.ts            # BoardContent / BoardPage / Walkthrough
├── engine/table.ts           # dsa-table node: cells, highlights, pointers, drawing
├── engine/textToDiagram.ts   # draw-from-text parsers + layouts
├── engine/walkthrough.ts     # step capture, interpolation, drawing-order replay
├── engine/legacyExcalidraw.ts# old Excalidraw scene → BoardContent
├── engine/imageCache.ts      # image loading for `image` nodes
└── components/
    ├── Dashboard.jsx, AuthPage.tsx, BrandMark.tsx
    ├── LectureBoard.tsx      # loads /api/boards/:id → WhiteboardApp lecture mode; NewLectureBoard
    ├── WhiteboardApp.tsx     # the editor (lecture mode when `lecture` prop is set)
    ├── LectureHeader.tsx, RadialToolMenu.tsx, TableToolbar.tsx
    ├── DrawFromTextModal.tsx, WalkthroughPanel.tsx, WalkthroughPlayer.tsx
    └── StudioHeader.tsx …    # header for the local /canvas studio
```

**API base URL:** `API_BASE` in `frontend/src/config.js` (`VITE_API_URL`, default `http://localhost:5050`), used by `api/client.ts`.

**Design system:** `--ui-*` tokens in `index.css`, primitives in `styles/ui.css` (`ui-btn`, `ui-menu`, `ui-input`, `ui-badge`, …), `ui/BrandMark.tsx`, `ui/Tooltip.tsx`, and chrome geometry in `ui/layout.ts` (52 px header, floating top-centre toolbar, 36 px footer). New UI should use these instead of hard-coded colours or offsets. Port 5000 is avoided because the macOS AirPlay Receiver holds it.

**TypeScript:** `frontend/tsconfig.json` uses `baseUrl`, which TypeScript 7 rejects; `vite build` doesn't typecheck. ESLint only covers `.js/.jsx`.

---

## 3. Database Schema & REST API Contract

### Models

**User** — `name` (≤80), `email` (unique, lowercased), `passwordHash` (`scrypt:salt:key`, `select: false`), timestamps.

**Board**

| Field | Type | Notes |
| --- | --- | --- |
| `owner` | ObjectId → User | `null` for boards made before accounts existed |
| `title` | String | default `'Untitled Board'`, ≤200 |
| `content` | Mixed | `BoardContent`: `{ format: 'gfg-board', version: 1, pages: [{ id, name, createdAt, nodes[], edges[], notes?, walkthrough? }] }` |
| `elementCount` | Number | nodes + edges, for the dashboard |
| `elements` | Array | **legacy** Excalidraw scene; kept (never written by the new editor) so conversion can be redone |
| `isPublic` | Boolean | default `true`; controls the student link |
| `thumbnail` | `{ key, updatedAt }` | dashboard preview, a `BoardFile` with `kind: 'thumbnail'` |

**BoardFile** — `key` (random 24-byte base64url, unique), `board`, `owner`, `kind` (`image` | `thumbnail`), `mimeType`, `size`, `data` (Buffer).

### Auth

- `POST /api/auth/register` `{ name, email, password≥8 }` → `201 { token, user }`; 409 duplicate email. **The first account on a server takes over every ownerless (pre-accounts) board.**
- `POST /api/auth/login` `{ email, password }` → `{ token, user }`; 401 on mismatch. Both rate-limited (20 per 15 min per IP).
- `GET /api/auth/me` → `{ user }`.
- Token: `Authorization: Bearer <token>`, HMAC-SHA256 signed with `AUTH_SECRET` (required in production; dev falls back to a per-process secret), 30-day expiry, stored in `localStorage.gfg_auth_token`.

### Boards (`/api/boards`)

| Method | Auth | Behaviour |
| --- | --- | --- |
| `GET /` | required | Caller's boards, newest first, **without** `content`/`elements` (`elementCount`, `isLegacy`, `thumbnailUrl` computed) |
| `POST /` | required | `{ title?, content?, isPublic? }` → 201, owner = caller |
| `GET /:id` | optional | Owner: full board + `canEdit: true` + `hasThumbnail`. Others: only if `isPublic`, `canEdit: false`. Otherwise 404. `elements` only sent while `content` is null |
| `PUT /:id` | owner | `{ title?, content?, elementCount?, isPublic? }`; non-owner gets 403 (public board) or 404 (private) |
| `DELETE /:id` | owner | Also deletes the board's files |
| `PUT /:id/thumbnail` | owner | Raw PNG/JPEG/WebP ≤300 KB. Replaces the preview (new key, old file deleted). Saved with `timestamps: false`, so it doesn't bump `updatedAt` (no dashboard reorder, no student-view reload) |
| `POST /:id/files` | owner | Raw image body (PNG/JPEG/GIF/WebP, magic bytes checked, ≤8 MB; SVG refused) → `{ id, url: '/api/files/<key>' }` |

`GET /api/files/:key` — no auth (canvas/`<img>` loads can't send a token); the unguessable key is the protection. CORS + `Cross-Origin-Resource-Policy: cross-origin` so canvases aren't tainted (PNG export works). Cached immutable.

Errors are always JSON `{ message }`. 413 `{ code: 'PAYLOAD_TOO_LARGE' }` above `JSON_LIMIT` (default 10 MB, under Mongo's 16 MB document cap). Invalid ids → 404.

---

## 4. Frontend Routing & Architecture

### Routes (`frontend/src/App.jsx`)

| Path | Auth | Component |
| --- | --- | --- |
| `/login` | — | `AuthPage` (log in / create account; `?next=` same-app paths only) |
| `/` | required | `Dashboard` (or local `WhiteboardApp` when `?room=` is present) |
| `/board/new` | required | `NewLectureBoard`: POSTs, then replaces the URL with `/board/:id` |
| `/board/:id` | required | `LectureBoard` → `WhiteboardApp` in lecture mode (read-only if not the owner) |
| `/view/:id` | — | `LectureBoard readOnly` (student view) |
| `/canvas`, `/canvas/:roomId`, `/infinite` | — | Local scratch canvas (IndexedDB, optional y-websocket) |

### Lecture mode (`WhiteboardApp` with `lecture` prop)

- Server I/O is injected: `LectureBoard` passes `lecture.io` (`save`, `setPublic`, `uploadImage`, `reload`) and registers the image URL resolver, so `WhiteboardApp` (also bundled by `packages/canvas-sdk`) never imports the axios client. Keep it that way.
- Store: `new YjsStore({ persistence: 'memory' })` + `store.loadContent(content)` (origin `'load'`, not undoable, allowed in view mode). No IndexedDB/BroadcastChannel/WebSocket, so a stale local copy can never merge into a server board.
- Saving: `useBoardAutosave` PUTs `store.serializeContent()` 1 s after the last change (at least every 5 s while drawing), retries network/5xx every 5 s, stops on 401/403/404/413 and shows the message in the header. `⌘/Ctrl+S` saves now; leaving with unsaved changes warns.
- Student view polls `GET /boards/:id` every 8 s and reloads the content when `updatedAt` changes (not during playback).
- Header: `LectureHeader` (back, title, save status, Steps, From text, Present, More menu, Student link popover with the `isPublic` toggle).
- Legacy boards: `LectureBoard` converts `elements` with `convertExcalidrawElements` when `content` is null; the converted content is saved on the first edit.

### Editor features

- **Tool keys:** V R D O A L P T E K, S = frame, G = array/table, I = image, X = draw from text. **F opens the tool wheel** (`RadialToolMenu`, window capture-phase listener; letters pick, F/Esc/click-outside close). Tool letters ignore Ctrl/⌘/Alt.
- **Images:** drop, paste, toolbar or `I`. Lecture boards upload to `/boards/:id/files` and store `imageSrc: '/api/files/<key>'`; `/canvas` stores a data URL. Node: `_ext.shape: 'image'`.
- **Array / table:** `_ext.shape: 'dsa-table'`, `_ext.table = { cells[][], showIndex, highlights{'r:c': color}, pointers[{id,label,row,col,color}], name? }`. Size follows the cell count (no resize handles in this editor). Click selects a cell; double-click/Enter/typing a digit edits; Enter/Tab move on. `TableToolbar` does highlights, rows/cols, pointers.
- **Draw from text:** `engine/textToDiagram.ts` — array `[..]`, matrix `[[..]]`/rows, binary tree (LeetCode level order with `null`), linked list `a -> b -> null` / `<->`, graph (edge lines `A - B : w`, `A -> B`, adjacency `A: B, C`, `edges [[0,1]]`). Auto-detect plus explicit type chips, since `[1,2,3]` is both an array and a tree.
- **Walkthroughs:** per page, `walkthrough.steps[]` = full snapshots `{ id, title, note, nodes, edges }` (max 60, counted against the 10 MB board). Playback renders the step instead of the live page, animating moves, pointer slides and fades (`interpolateScene`). Students get "Walkthrough · N steps" and "Replay drawing" (`drawingOrderSteps`, by `_ext.createdAt`).
- **Free arrows:** arrows drawn in empty space keep `_ext.points` and render via `routeEdge`'s fallback; arrows between shapes leave/enter on facing sides.
- **Hit-test index** rebuilds whenever the store version or page changes.
- **Dashboard previews:** `useBoardThumbnail` renders the first page with `engine/thumbnail.ts` (840×340 WebP, light "paper" look, ~5 KB) and uploads it 4 s after edits stop, at most every 30 s, immediately when a board has none (new or converted), and before "Back to dashboard". The dashboard only loads these images (lazy), never board content.
- **Placement:** draw-from-text inserts go to the nearest free spot around the middle of the view (`findFreeOffset`). Graph layout tries circle (input and DFS order) and force-directed variants and keeps the one with the fewest edge crossings. Edge labels sit at the path's midpoint.
- **Wheel/pinch zoom** uses a native non-passive `wheel` listener on the canvas (React's `onWheel` is passive, so `preventDefault` was ignored and pinch zoomed the page).

### Local `/canvas` notes

- `YjsStore` makes a placeholder page synchronously, then drops it after IndexedDB syncs if it is still empty (`whenReady()`); this fixed a new empty "Page 1" on every reload.

### Theme

`App.jsx` owns `data-theme` + `localStorage.gfg_theme`; the editor reads the same key. Canvas colours go through `resolveColor`, which flips `#111827` ink between themes; store `#111827`, not theme-specific colours.

---

## 5. Engineering Conventions & Guardrails

### Secrets and ignores

- Keep `node_modules/` and `.env` out of git (already in `.gitignore`).
- Never commit `backend/.env` or paste `MONGO_URI` / `AUTH_SECRET` into docs or chat logs.
- `backend/.env.example` lists the keys (`PORT`, `MONGO_URI`, `AUTH_SECRET`, `CORS_ORIGIN`).

### UI

- Keep Light/Dark consistent with the GFG green system in `App.css` (`--gfg-primary`, `--bg-app`, `--text-heading`).
- Keep GFG Draw's own editor look (BrandMark emblem, left tool rail, lecture header). Do not reintroduce Excalidraw.
- Student `/view/:id` must remain non-editable (`role: 'view'` in `WhiteboardApp`; the API only lets owners write).

### Git

Use conventional commits:

- `feat:` new user-facing capability
- `fix:` bug fix
- `chore:` tooling, deps, ignore files
- `docs:` AGENT.md / README

Do not commit unless the human asks. Current `main` can be **ahead of `origin/main`**; do not `git push` unless asked.

### Code habits

- Backend handlers: async try/catch, JSON errors, 404 for missing ids.
- Frontend API calls: Axios + local status (saving / toasts); do not silently swallow UX.
- Prefer updating `elements` + `title` together on save so PUT does not wipe the scene.
- Do not add `deleteBoard` or routes that already exist.
- Do not write exploits, attack scripts, or commit secrets.

---

## 6. Current Implementation Status & Roadmap

### Completed (verified in repo)

**Backend (`backend/`)**

- Instructor accounts (register/login/me), board ownership, owner-only writes, public/private student link
- `express.json` limit 10 MB (was Express's 100 KB default, which rejected boards of ~120 pen strokes) and JSON errors
- Image files stored per board (`BoardFile`), served by unguessable key
- Verified by a 36-check API script and a 36-check Playwright run of the whole lecture flow, both against throwaway databases (scripts not in the repo)

**Frontend**

- Lecture boards use GFG Draw's own editor (`WhiteboardApp` lecture mode); Excalidraw removed
- Login page, protected dashboard/editor, public student view
- Arrays/matrices (`dsa-table`), draw from text, walkthrough steps + drawing replay (replaces the old stroke playback), images, `F` tool wheel
- `Dashboard.jsx`: list, search, sort, share copy, delete, log out (via `api/client.ts`)
- Unit tests: `tests/unit/{textToDiagram,table,legacyExcalidraw}.test.ts`
- **Architectural Drafting Studio & Native Path2D Engine (Phase 4):**
  - **Zero Third-Party Drawing Libraries:** `roughjs` and `perfect-freehand` completely eliminated; replaced with a 100% custom native HTML5 Canvas 2D / `Path2D` rendering pipeline (`frontend/src/engine/renderer.ts`).
  - **Three Native Architectural Rendering Styles:**
    1. `"precision"` (Default): Geometric vector strokes, anti-aliased paths, subtle directional elevation shadow, and sharp typography.
    2. `"blueprint"`: Technical drafting style with primary border stroke, 3.5px inner hairline offset, and corner registration cross-ticks (`+`).
    3. `"ink"`: Custom velocity-weighted Catmull-Rom / quadratic Bezier ribbon with dynamic stroke tapering derived purely from native canvas math.
  - **Edge-to-Edge Studio Framing (No Floating Pill Docks):**
    - **Header (`frontend/src/components/StudioHeader.tsx`):** 44px full-width docked top bar with custom geometric GFG Draw SVG emblem, editable title, `⌘K` Quick Actions button, collaborator avatars, Follow Spotlight, Editor/Viewer role badge, Share modal, and JSON Canvas / PNG / SVG export.
    - **Left Docked Tool Strip (`frontend/src/components/Toolbar.tsx`):** 48px vertical rail with 1px right hairline border and emerald active indicator bar.
    - **Live Viewport Rulers (`frontend/src/components/RulerOverlay.tsx`):** 20px top (from x=68px) and left (from y=64px) canvas rulers with zoom-adaptive tick intervals and live cursor position indicators.
    - **Contextual Selection Micro-Bar (`frontend/src/components/SelectionInspector.tsx`):** Sharp 6px corners floating 10px above selection center with swatches, stroke widths (1px, 2px, 4px), style switcher (`Precision` / `Blueprint` / `Ink`), empty/fill/hatch toggles, duplicate, and delete.
    - **Bottom Telemetry & Multi-Page Footer (`frontend/src/components/BottomTelemetryBar.tsx`):** 30px docked footer with multi-page tabs (emerald top indicator on active tab) and live monospace telemetry readout (`(X, Y)`, `W × H`, grid toggle, theme toggle, zoom controls `-`, `100%`, `+`, `Fit`).
    - **Brand Color Palette:**
      - Light ("Studio Paper"): `#F7F7F5` canvas, `#FFFFFF` chrome, `#E4E4E7` hairline borders, `#111827` primary ink, `#059669` vibrant emerald accent.
      - Dark ("Carbon Studio"): `#0B0E14` canvas, `#11151D` chrome, `#1F2633` hairline borders, `#F3F4F6` primary ink, `#10B981` luminous emerald accent.

- **Phase 2 Architectural Studio Advanced Engine (Completed):**
  - **1. Smart Orthogonal (Elbow) Connectors & Obstacle Routing (`frontend/src/engine/connectorRouter.ts`):**
    - Three routing modes: `"straight" | "curved" | "elbow"`, switchable from `SelectionInspector`.
    - Orthogonal 90-degree routing with 24px anchor exit/entry stubs.
    - Automatic obstacle avoidance querying `RBush` along candidate segments, routing around padded obstacle perimeters, and simplifying collinear waypoints.
    - Middle segment interactive drag handle to adjust elbow segment offset.
    - Selectable endpoint markers: `arrow`, `diamond`, `circle`, `none` for both `fromEnd` and `toEnd`.
  - **2. Magnetic Snapping & Distance Telemetry (`frontend/src/engine/snapping.ts`):**
    - 6px magnetic alignment snapping to visible nodes in `RBush` across left, center-X, right, top, center-Y, and bottom edges.
    - Crisp 1px dashed Emerald (`#10B981`) alignment hairlines with `×` intersection crosshairs.
    - Alt/Option key distance measurement with CAD-style dimension lines and exact pixel gap (`px`) badges.
  - **3. Frames (`S`; was `F`, which now opens the tool wheel) & Slide Presentation Mode (`frontend/src/components/PresentationOverlay.tsx` & `frontend/src/engine/pdfExport.ts`):**
    - Frame tool (`S`) with header title tag and automatic parent-child translation of enclosed nodes/connectors when dragged.
    - Distraction-free full-screen presentation mode (`Cmd/Ctrl + Enter` or Header "Present" button).
    - Orders frames by index/spatial position with smooth 350ms `lerp` camera transitions and Follow Presenter live sync.
    - 100% self-contained native PDF 1.4 multi-page slide export ("Export Frames as PDF") without external libraries.
  - **4. Functional `⌘K` Command Palette & Shortcuts (`frontend/src/components/CommandPalette.tsx`):**
    - Fast keyboard-navigable command modal with fuzzy filtering across Tools, Styles, View/Stage, Arrange/Selection, and Export.
    - Alignment (left, center, right, top, middle, bottom) and distribution (horizontal, vertical).
    - Clipboard Copy/Paste (`Cmd/Ctrl+C` & `Cmd/Ctrl+V`) cloning nodes and internal edges with `+24px` offset and fresh IDs committed to Yjs.

### Partial / gaps

| Item | Status |
| --- | --- |
| Live collaboration on lecture boards | Not built: one editor at a time; two tabs on the same board overwrite each other (last save wins). Students see changes by polling every 8 s |
| `server/` y-websocket persistence (`/canvas` rooms) | Broken: stores raw protocol frames (mostly cursor messages) and can't restore a room after everyone leaves |
| "E2EE" in README | Not implemented: `engine/crypto.ts` encrypt/decrypt are never called |
| AI assistant | Calls providers from the browser with keys in `localStorage`; outdated model ids |
| Resize handles | None in this editor (tables size from their cells) |
| Orphaned images | Files of deleted image nodes stay until the board is deleted |
| `frontend/tsconfig.json` | Rejected by TypeScript 7 (`baseUrl`) |
| Root `package-lock.json` | Out of sync with the workspaces (`npm ci` fails) |
| `index.css` vs theme tokens | Leftover dark globals / `overflow: hidden`; its `h1, h2` colour rule is unlayered, so it beats Tailwind utility classes (use inline colour or a class from `App.css`) |
| `tests/e2e/*.spec.ts` (repo's own) | Fail before and after this work: `locator('canvas')` also matches the two ruler canvases. They also need `npx playwright install` |
| `frontend/package.json` vs lockfiles | `@excalidraw/excalidraw` removed from `package.json`; lockfiles not regenerated |

### Roadmap ideas

- **Focus Mode** — hide instructor chrome during live lecture
- **Code Blocks** — the `/canvas` plugin code card has basic highlighting; LaTeX kit only prints raw TeX

---

## Quick start (local)

```bash
# backend (MongoDB must be running; see backend/.env.example)
cd backend && npm install && npm run dev

# frontend (second terminal)
cd frontend && npx vite
```

Create `backend/.env` from `.env.example` with `PORT`, `MONGO_URI` and a random `AUTH_SECRET`. Do not copy production secrets into this file. The first account you register takes over boards made before accounts existed.
