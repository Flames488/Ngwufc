# NGWU FC — Architecture & Scalability Baseline

## 1. Monorepo Layout

- `client/` — Mobile-first React + TypeScript + Vite web application (static SPA output in `client/dist/`).
- `server/` — Authoritative Node.js + TypeScript backend (`server/src/app.ts` factory via built-in `node:http` in Stage 1).
- `docs/` — Architecture, scalability, load-testing, and undecided-rule documentation.

## 2. Implemented & Tested vs. Planned Architecture

### Implemented and Tested (Stages 1–3)
- **Stage 1:**
  - Shared root TypeScript (`tsconfig.base.json`) and `vitest` tooling across `client/` and `server/`.
  - Minimal Node HTTP server (`server/src/app.ts`) exposing `GET /health` and JSON `404` responses, verified by `server/src/app.test.ts`.
- **Stage 2:**
  - Mobile-first and desktop-responsive React shell (`client/src/App.tsx`, `client/src/index.css`) using NGWU FC's black, forest-green, gold, and warm-white palette, original stadium artwork, and official club crest.
  - Hash-synced navigation across Home, Local Match Setup Preview, Private 1v1 Lobby Preview, the 14-Player Roster, and Match Info. Route changes update document metadata and focus/announce the main content; unbuilt gameplay and online play are labeled as previews.
  - PWA manifest with a correctly sized square crest icon and a service worker that caches the app shell and same-origin static assets for offline revisits. No public deployment origin or canonical URL has been selected.
  - Essential behavior is verified by `client/src/App.test.tsx` and `client/src/data/roster.test.ts`; real-device visual review remains deferred to a consolidated review.
- **Stage 3:**
  - Node HTTP API keeps `GET /health` and adds `POST /api/v1/sessions` for opaque anonymous session records.
  - Strict request-shape validation, JSON parsing, a 16 KiB request-body limit, and a per-IP fixed-window limiter (120 requests/minute, 429 with `Retry-After`) protect the HTTP boundary.
  - Async `SessionStore` and `RoomStore` interfaces have in-memory `Map` adapters. The room store is a data foundation only; room creation, matchmaking, and lifecycle rules remain deferred.
  - Server unit/integration tests cover session creation, invalid and oversized requests, rate limiting, and in-memory store behavior. Load testing has not been run.
- **Stage 4:**
  - The client includes Phaser 3 and a React-owned pitch mount in `client/src/components/game/PhaserPitch.tsx`.
  - The pitch uses a neutral 960x540 responsive field shell with Phaser `FIT` scaling and WebGL/Canvas auto-selection.
  - Game instances are destroyed on React unmount and are not mounted in jsdom test environments.
  - The component is visual-only: no players, ball simulation, formation, AI, match clock, scoring, or hardcoded match rules are implemented.
- **Stage 5:**
  - Local keyboard and touch controls emit a pure `LocalControlIntent` for movement and momentary action state.
  - The pitch shell moves only a neutral control marker; no player, ball, physics, or match action is active.
- **Stage 6:**
  - Local player movement is represented by a testable pure entity state and normalized frame-delta stepping.
  - Diagonal movement is normalized and pitch-boundary collision clamps the entity inside the field.
  - The Phaser scene renders one controllable player with procedural idle/running animation; teammate AI, ball possession, and match entities remain deferred.

### Implemented and Tested (Stage 7)
- **Stage 7:**
  - `client/src/game/footballEngine.ts` is a Phaser-independent deterministic simulation core for ball acceleration, speed-limited movement, friction, possession, receiving/interceptions, directional pass/shot actions, tackles, and boundary/goal-mouth detection.
  - Simulation uses bounded substeps for stable local collision pickup. Keyboard and touch action intents share the same engine interface; action edges prevent repeated kicks while a control is held.
  - `PhaserPitch.tsx` renders a ball, two controllable home players, a stationary opposing practice player, provisional goal mouths, and event/possession feedback. Goal/out events stop the ball but do not score or restart.
  - Goal-mouth geometry and field dimensions are visual prototypes, not confirmed rules. Match score, kickoffs/restarts, fouls, clock, and authoritative online play are not implemented.

### Implemented and Tested (Stage 8)
- **Stage 8:**
  - `client/src/game/footballAI.ts` provides deterministic support positioning, defensive cover, opponent pursuit/pressure, AI tackles/shots, and possession-based control selection.
  - `PhaserPitch.tsx` steps the non-controlled teammate and practice opponent through the existing bounded player movement/collision path; the game engine accepts per-actor AI actions with edge-triggered action handling.
  - The current scene still contains only two home actors and one opposing practice actor. AI passing, full lineups/formations, and a complete match against AI are not implemented; no final player count or formation is implied.

### Planned / Not Yet Implemented or Tested
- **Stage 9:** Match rules and team management; owner decisions on unresolved rules remain required.
- **Stage 10:** Install and integrate `socket.io` and `socket.io-client` for authoritative private 1v1 online rooms.
- **Persistence (Deferred):** Supabase is deferred until MVP gameplay and persistence requirements justify it.
- **Load & concurrency verification:** Supporting 100+ concurrent users is an architectural requirement and target; it has **not** yet been load-tested in Stage 1.

### Stage 3 Limitations
- Session and room stores are in-memory and reset on process restart; no database, identity, authorization, expiry, or room endpoints are implemented.
- Rate limiting keys on the direct socket IP and does not trust forwarded headers; deployments behind a proxy need an explicit trusted-proxy strategy.
- The default HTTP limit is 120 requests per IP per minute. The 100+ concurrent-user target remains unverified.

## 3. Scalability Target & Principles (>= 100 Concurrent Users)

NGWU FC's MVP must support **at least 100 concurrent users reliably**, including users participating in active online multiplayer sessions, while preserving a clean path to scale beyond 100 concurrent users without a complete rewrite.

### Modular Boundaries (Avoiding Rewrite Traps)
1. **Stateless Frontend Delivery:** `client/` builds to static assets suitable for CDN/static hosting with zero server-side rendering session affinity.
2. **Pure Match Simulation Core (Stages 7–9):** Physics, ball mechanics, AI, and match state transitions will be written as pure TypeScript modules independent of Phaser and Socket.IO so:
   - Local matches run deterministically on the user's phone.
   - Online 1v1 matches run the exact same authoritative simulation on the server.
3. **Storage & Room Registry Abstractions (Stages 3 & 10):**
   - Start with clean in-memory `Map`-backed `RoomStore` and `SessionStore` interfaces inside a single Node.js process (sufficient for 100+ CCU without premature Redis or microservices).
   - Keep interfaces asynchronous/cleanly bounded so migrating to an external store (e.g., Redis) or horizontal room sharding beyond single-node capacity requires swapping store adapters rather than rewriting game or room logic.
4. **Efficient Real-Time Communication (Stage 10):**
   - Clients send compact, validated input intents; the authoritative server simulates at a fixed tick rate and emits compact room-scoped state snapshots (never global broadcasts).
5. **Session, Room & Reconnection Lifecycle (Stage 10):**
   - Enforce per-room capacity, room idle TTLs, explicit disconnect grace windows with reconnect tokens, and full timer/memory cleanup when matches end.
6. **Security & Rate Limiting (Stages 3 & 10):**
   - Validate all HTTP and socket payloads on the server; enforce request size limits, per-IP/per-socket rate limits, and authoritative server-only scoring.
7. **Database Efficiency (When Persistence Is Added):**
   - Use pooled connections, indexed queries, and asynchronous post-match writes rather than per-tick database writes.

### Deferred Infrastructure (Do Not Introduce Prematurely)
- Do **not** add Redis, Kubernetes, microservices, message queues, or Supabase before the active stage justifies them.

## 4. Undecided Football Rules (Do Not Hard-Code)

The following rules remain open for owner confirmation and playtesting:
1. Final on-pitch player count and exact formation (4-a-side / 3 outfield + 1 GK is only a working concept).
2. Match duration, halves/periods, and stoppage time.
3. Substitution limits, timing, and whether substituted players can return.
4. Kickoff, throw-ins/kick-ins, corners, goal kicks, fouls, and penalties.
5. Whether goalkeeper handling is always prohibited in every game mode.
6. Final art direction beyond the black, forest-green, gold, and warm-white brand palette.
