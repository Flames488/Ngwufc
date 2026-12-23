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
  - Hash-synced navigation across Home, the guest game dashboard, training/local 4v4 gameplay, the private 1v1 lobby preview, the 14-player roster, and Match Info. Route changes update document metadata and focus/announce the main content; online play remains labeled as a preview.
  - PWA manifest with a correctly sized square crest icon and a service worker that caches the app shell and same-origin static assets for offline revisits. No public deployment origin or canonical URL has been selected.
  - Essential behavior is verified by `client/src/App.test.tsx` and `client/src/data/roster.test.ts`; real-device visual review remains deferred to a consolidated review.
- **Stage 3:**
  - Node HTTP API keeps `GET /health` and adds `POST /api/v1/sessions` for opaque anonymous session records.
  - Strict request-shape validation, JSON parsing, a 16 KiB request-body limit, and a per-IP fixed-window limiter (120 requests/minute, 429 with `Retry-After`) protect the HTTP boundary.
  - Async `SessionStore` and `RoomStore` interfaces have in-memory `Map` adapters. The room store is a data foundation only; room creation, matchmaking, and lifecycle rules remain deferred.
  - Server unit/integration tests cover session creation, invalid and oversized requests, rate limiting, and in-memory store behavior. Load testing has not been run.
### Implemented and Tested (Stages 4–6)
- **Stage 4:** The React-owned Phaser pitch uses a responsive 960x540 field with `FIT` scaling and WebGL/Canvas selection; game instances are destroyed on unmount and skipped in jsdom.
- **Stage 5:** Keyboard and touch inputs emit the shared `LocalControlIntent` interface. Movement is a normalized analogue vector; touch controls use a fixed-position 360-degree joystick with dead-zone and sensitivity handling. Circular attack/defend HUD layouts expose persistent local preferences for size, opacity, sensitivity, haptics, and visibility.
- **Stage 6:** Player motion uses shared pure entity state, normalized frame-delta stepping, normalized diagonal movement, collision handling, and pitch-boundary clamping. The Phaser scene uses roster-specific sprites with idle/running animation; training includes controllable players and AI actors, while local match mode renders the selected 4v4 lineups.

### Implemented and Tested (Stage 7)
- **Stage 7:**
  - `packages/game-core/src/footballEngine.ts` is a Phaser-independent deterministic simulation core for ball acceleration, speed-limited movement, friction, possession, receiving/interceptions, directional passes/shots, through-passes, charged/power shots, standing and sliding tackles, defensive clearances, and boundary/goal-mouth detection.
  - Sliding tackles use a per-player cooldown; power shots require a charged input and the client only arms one after a deliberate hold-and-swipe gesture. Through-passes are rejected when there is no eligible forward teammate.
  - Bounded substeps keep local collision pickup stable. Keyboard and touch action intents share the same engine interface; action edges prevent repeated kicks while a control is held. Phaser applies sprint speed to the selected player and reports possession changes to the HUD.
  - Training mode retains its small practice group. Match mode uses the same engine with eight roster-based actors and shared pitch geometry.
  - Goal-mouth geometry remains a prototype; authoritative online play is not implemented.

### Implemented and Tested (Stage 8)
- **Stage 8:**
  - `packages/game-core/src/footballAI.ts` provides deterministic support positioning, defensive cover, opponent pursuit/pressure, AI tackles/shots, an input-requested second defender, and possession-based control selection.
  - In 4v4 mode, an outfield defender presses while teammates cover space; goalkeeper AI tracks danger near its goal. Movement uses the bounded player collision path.
  - AI passing and advanced tactical play are not implemented.

### Implemented and Tested (Stage 9)
- **Stage 9:**
  - `packages/game-core/src/matchRules.ts` handles score changes, goal kickoffs, sideline kick-ins, corners, and goal kicks. The elapsed clock has no automatic full-time limit because match duration and period decisions are deferred.
  - `packages/game-core/src/teamManagement.ts` selects four starters from each seven-player roster, assigns one goalkeeper plus a flexible 1-1-1 outfield shape, supports manual lineup changes, and allows unlimited manual rolling substitutions only during stoppages.
  - Guest gameplay offers a local 4v4 match without removing training. Team A can make manual substitutions at kickoff and subsequent stoppages; Team B gets a fair starting lineup and is never automatically substituted.
  - Goalkeepers use their feet. Fouls and penalties are disabled in this prototype; player-contact foul triggers remain for playtesting.

### Implemented (Stage 10; Stage 11 validation in progress)
- **Stage 10:**
  - `packages/game-core/` is the shared Phaser-independent rules, input, player, AI, roster, and match simulation package used by both workspaces.
  - Socket.IO creates six-character private room codes, allows two guest seats only, validates compact control intents, and runs an authoritative 20 Hz simulation loop.
  - Initial, reconnect, and room-change messages contain compact display snapshots. Periodic `room:tick` messages carry only positional tuples and current ball/match values; volatile delivery avoids queuing superseded frames.
  - Reconnect tokens are generated per seat, stored as SHA-256 digests, and accepted only during the 20-second disconnect grace period. Abandoned and waiting rooms are cleaned up without recording a result after disconnect expiry.
  - The online lobby displays server match snapshots through Phaser; the local match path remains unchanged.
  - Automated tests cover room capacity, input validation, room creation/join, reconnect and cleanup. A 120-client synthetic run measured sustained tick/broadcast performance; the p95 tick interval did not meet the 50 ms target. Two-device, weak-network and mobile-performance verification remain outstanding.

### Planned / Not Yet Implemented or Tested
- **Stage 11:** A procedural low-poly Three.js player overlay is prototyped in the online match view. It shares the Phaser 960x540 pitch coordinates, renders only server-provided snapshots, and falls back to the existing Phaser sprites if WebGL is unavailable. The base geometry supports roster-number skin variants and both team kits.
- The prototype has a simple procedural walk cycle, not a skeletal rig or the requested passing, shooting, tackling, sprint, goalkeeper, and celebration animation set. It is not yet integrated into local matches. Two-device/weak-network verification and Android performance testing remain; the local 120-client synthetic run missed the 20 Hz timing budget.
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

## 4. Current Match Rules and Open Decisions

The owner confirmed four players per team (three outfield and one goalkeeper) and feet-only goalkeeper play. The prototype uses a flexible 1-1-1 outfield shape, unlimited manual rolling substitutions at stoppages, kick-ins, corners, goal kicks, and a kickoff after each goal. Fouls and penalties are disabled for now.

Match duration, periods, and stoppage time remain deferred. The elapsed clock has no automatic full-time limit; matches end manually. Restart and substitution choices remain working concepts to revisit after playtesting.
