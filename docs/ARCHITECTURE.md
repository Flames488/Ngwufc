# NGWU FC — Architecture & Scalability Baseline

## 1. Monorepo Layout

- `client/` — Mobile-first React + TypeScript + Vite web application (static SPA output in `client/dist/`).
- `server/` — Authoritative Node.js + TypeScript backend (`server/src/app.ts` factory via built-in `node:http` in Stage 1).
- `docs/` — Architecture, scalability, load-testing, and undecided-rule documentation.

## 2. Implemented & Tested vs. Planned Architecture

### Implemented and Tested (Stages 1–2)
- **Stage 1:**
  - Shared root TypeScript (`tsconfig.base.json`) and `vitest` tooling across `client/` and `server/`.
  - Minimal Node HTTP server (`server/src/app.ts`) exposing `GET /health` and JSON `404` responses, verified by `server/src/app.test.ts`.
- **Stage 2:**
  - Mobile-first and desktop-responsive React shell (`client/src/App.tsx`, `client/src/index.css`) using the NGWU FC black, forest-green, gold, and warm-white visual direction and original unbranded stadium artwork (`client/src/assets/hero-footballer.jpg`), with a non-invented crest placeholder slot (`client/src/components/ui/ClubBrand.tsx`).
  - Hash-synced client navigation (`client/src/hooks/useNavigation.ts`) across Home, Local Match Setup (`PlayLobbyPage`), Private 1v1 Lobby Preview (`JoinMatchPage`), 14-Player Roster (`RosterPage`), and Match Info (`RulesPage`), verified by `client/src/App.test.tsx` and `client/src/data/roster.test.ts`.

### Planned / Not Yet Implemented or Tested
- **Stage 3:** Backend data models, payload validation, modular stores, and HTTP rate limiting.
- **Stage 4:** Install and integrate `phaser` for the 2D top-down pitch and canvas lifecycle.
- **Stages 5–9:** Pitch, controls, physics, AI, and match rules (pure deterministic simulation isolated from rendering and transport).
- **Stage 10:** Install and integrate `socket.io` and `socket.io-client` for authoritative private 1v1 online rooms.
- **Persistence (Deferred):** Supabase is deferred until MVP gameplay and persistence requirements justify it.
- **Load & concurrency verification:** Supporting 100+ concurrent users is an architectural requirement and target; it has **not** yet been load-tested in Stage 1.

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
