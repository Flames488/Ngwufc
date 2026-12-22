# NGWU FC — Load-Testing & Concurrency Verification Plan

## 1. Current Status (Honest Baseline)

- **Automated tests run:**
  - Client navigation, roster, status messaging, route metadata, and accessible navigation behavior (`client/src/App.test.tsx`, `client/src/data/roster.test.ts`).
  - HTTP `/health`, `404`, anonymous session creation, malformed/oversized payload rejection, and rate-limit responses (`server/src/app.test.ts`).
  - In-memory room/session stores and fixed-window limiter behavior (`server/src/stores.test.ts`, `server/src/rateLimit.test.ts`).
  - Stage 10 private-room creation/join, seat limits, server-side control validation, reconnect-token restoration, disconnect cleanup, and Socket.IO state sync (`server/src/gameRooms.test.ts`, `server/src/realtime.test.ts`).
- **Not yet tested (architectural expectations only):**
  - 100+ concurrent HTTP or WebSocket connections, concurrent 1v1 multiplayer rooms, fixed-tick server simulation CPU/jitter, disconnect/reconnect recovery under load, memory leak checks over sustained match churn, and rate-limit isolation under load.
  - Two separate physical devices, mobile-data/weak-network recovery, and representative Android frame pacing have not been tested.
  - The Stage 3 API/load benchmark and Stage 10/11 load/device tests have not been run.

---

## 2. Target Concurrency Profile

- **Minimum MVP Target:** `>= 100` concurrent users reliably.
- **Recommended Verification Envelope:** `120` concurrent users (`20%` headroom), such as:
  - `50–60` concurrent active 1v1 multiplayer rooms (`100–120` active sockets), **plus**
  - Concurrent HTTP health/lobby/session requests.

---

## 3. Staged Verification Plan

### A. Stage 3 — HTTP API & Rate-Limiting Load Tests
- **Scope:** Validate HTTP endpoints, payload validation, and rate limiting under concurrent load.
- **Method:** Synthetic HTTP benchmark (e.g., `autocannon` or `k6`) ramping from `25` -> `100` -> `150` concurrent connections.
- **Checks:**
  - `GET /health` and Stage 3 endpoints sustain target throughput with zero `5xx` errors.
  - Malformed or oversized payloads fail fast (`4xx`) without blocking valid traffic.
  - Rate-limited clients receive `429` without degrading legitimate clients.

### B. Stage 10/11 — Multiplayer Room, Tick & Reconnection Load Tests
- **Scope:** Verify authoritative room management, Socket.IO communication efficiency, reconnection handling, and security under `>= 100` concurrent simulated players.
- **Method:** Automated headless Socket.IO load harness (`tests/load/` added in Stage 10/11) running locally/staging against the Node.js server:
  1. **Steady-state multiplayer pass:** Spawn `120` virtual players into `60` private 1v1 rooms sending realistic input rates for `5–10` minutes.
  2. **Match churn pass:** Repeatedly create rooms, complete matches, and tear down rooms across multiple cycles to verify clean resource release.
  3. **Reconnection chaos pass:** Randomly disconnect `15–20%` of active sockets mid-match, reconnect within the grace window using their reconnect token, and expire another subset past the grace window to verify deterministic cleanup.
  4. **Abuse & failure handling pass:** Inject invalid room codes, unauthorized/out-of-turn events, oversized payloads, and event-flooding clients alongside normal matches.

### C. Stage 11 — End-to-End Mobile & Weak-Network Verification
- **Scope:** Confirm measured performance on real phones alongside backend load.
- **Checks:**
  - Two-phone real-device online 1v1 test over mobile data / throttled Wi-Fi.
  - Measure client frame pacing, input responsiveness, and recovery from brief signal drops.

---

## 4. Key Metrics & Pass Criteria

All metrics must be recorded from actual test runs (never estimated) before claiming readiness:

1. **Performance & Latency:**
   - Server simulation tick duration stays well below the fixed tick interval (e.g., p95 tick compute `< 50%` of tick budget).
   - Node.js event-loop lag stays low and stable throughout the sustained `120`-user run.
   - HTTP p95 latency stays within interactive thresholds under concurrent load.
2. **Real-Time Bandwidth Efficiency:**
   - Measure outbound bytes/sec per client and total server egress at `100+` concurrent users to confirm compatibility with modest mobile connections.
3. **Memory Usage & Leak Prevention:**
   - Record baseline RSS/heap before load, peak RSS/heap during `60` active rooms, and post-teardown RSS/heap after all rooms close and expire.
   - Verify active room counts, socket maps, and timers return to `0` after teardown with no unbounded memory growth across churn cycles.
4. **Reconnection Reliability:**
   - Reconnecting within the grace window restores the player to the correct room and authoritative state with no duplicate player entries or score corruption.
   - Expired disconnects trigger clean forfeit/teardown according to the owner-approved match rules.
5. **Security & Failure Handling:**
   - Server rejects tampered scores, invalid moves, unauthenticated/wrong-room actions, and malformed payloads without crashing the process.
   - Event floods trigger per-socket/per-IP throttling or disconnect without impacting healthy rooms.
   - Unhandled exceptions / rejections remain `0` across all load and chaos runs.
