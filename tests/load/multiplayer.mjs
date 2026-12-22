import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { io } from "socket.io-client";

const ROOT = new URL("../../", import.meta.url);
const MAX_PLAYERS = 120;
const CONNECTION_LIMIT = 60;
const INPUT_INTERVAL_MS = 100;
const QUIET_INPUT = {
  move: { x: 0, y: 0 },
  action: {
    pass: false,
    through: false,
    shoot: false,
    shotPower: 0,
    powerShot: false,
    tackle: false,
    slide: false,
    switch: false,
    sprint: false,
    secondDefender: false,
    clear: false,
  },
};

const players = parseIntegerArgument("players", 120, 2, MAX_PLAYERS);
const durationSeconds = parseIntegerArgument("duration-seconds", 300, 1, 3600);
if (players % 2 !== 0) throw new Error("--players must be an even number.");

const serverPort = await getAvailablePort();
const serverUrl = `http://127.0.0.1:${serverPort}`;
const server = spawn(
  process.execPath,
  ["server/dist/index.js"],
  {
    cwd: ROOT,
    env: {
      ...process.env,
      CLIENT_ORIGIN: "http://localhost:5173",
      NGWU_PERF_METRICS: "1",
      PORT: String(serverPort),
    },
    stdio: ["ignore", "pipe", "pipe"],
  }
);
const serverOutput = [];
for (const stream of [server.stdout, server.stderr]) {
  stream.setEncoding("utf8");
  stream.on("data", (chunk) => {
    serverOutput.push(chunk);
    if (serverOutput.join("").length > 8192) serverOutput.shift();
  });
}

const sockets = [];
const stateIntervals = [];
const inputRoundTrips = [];
let stateCount = 0;
let stateBytes = 0;
let inputCount = 0;
let rejectedInputs = 0;
let activeRoomCount = 0;
let stateTimes = new WeakMap();
let loadStartedAt = 0;
let interval = null;
let pendingAcks = 0;
let failed = false;

try {
  await waitForServer();
  const firstWaveSize = Math.min(players / 2, CONNECTION_LIMIT);
  const hosts = await connectWave(firstWaveSize);
  const rooms = await Promise.all(hosts.map(createRoom));
  const guestsNeeded = players - firstWaveSize;

  if (guestsNeeded > 0) {
    if (players > CONNECTION_LIMIT) await delay(61_000);
    const guests = await connectWave(guestsNeeded);
    await Promise.all(
      guests.map((guest, index) => joinRoom(guest, rooms[index].code))
    );
  }

  activeRoomCount = rooms.length;
  loadStartedAt = performance.now();
  for (const socket of sockets) observeSocket(socket);
  interval = setInterval(sendInputs, INPUT_INTERVAL_MS);
  await delay(durationSeconds * 1000);
  clearInterval(interval);
  interval = null;
  const ackDeadline = Date.now() + 5000;
  while (pendingAcks > 0 && Date.now() < ackDeadline) await delay(10);

  const elapsedSeconds = (performance.now() - loadStartedAt) / 1000;
  const durationIsValid = elapsedSeconds <= durationSeconds * 1.5;
  const sortedIntervals = stateIntervals.sort((a, b) => a - b);
  const sortedRoundTrips = inputRoundTrips.sort((a, b) => a - b);
  const summary = {
    players,
    rooms: activeRoomCount,
    requestedDurationSeconds: durationSeconds,
    durationSeconds: Number(elapsedSeconds.toFixed(1)),
    metricsValid: durationIsValid,
    inputsPerSecond: Number((inputCount / elapsedSeconds).toFixed(1)),
    rejectedInputs,
    stateMessagesPerSecond: Number((stateCount / elapsedSeconds).toFixed(1)),
    averageStateBytesPerSecondPerPlayer: Math.round(
      stateBytes / elapsedSeconds / players
    ),
    stateIntervalMs: {
      p50: percentile(sortedIntervals, 0.5),
      p95: percentile(sortedIntervals, 0.95),
      max: sortedIntervals.at(-1) ?? null,
    },
    inputAckMs: {
      p50: percentile(sortedRoundTrips, 0.5),
      p95: percentile(sortedRoundTrips, 0.95),
      max: sortedRoundTrips.at(-1) ?? null,
    },
    server: readServerMetrics(),
  };
  console.log(JSON.stringify(summary, null, 2));
  if (!durationIsValid) {
    console.error("Load run invalid: elapsed time indicates the host was suspended.");
  }
  if (rejectedInputs > 0 || stateCount === 0 || inputCount === 0) {
    failed = true;
  }
  if (!durationIsValid) failed = true;
} finally {
  if (interval) clearInterval(interval);
  for (const socket of sockets) socket.disconnect();
  if (server.exitCode === null) {
    server.kill();
    await Promise.race([
      new Promise((resolve) => server.once("exit", resolve)),
      delay(5000).then(() => server.kill("SIGKILL")),
    ]);
  }
}

if (failed) {
  console.error("Load run failed: no state/input traffic or input rejections occurred.");
  console.error(serverOutput.join(""));
  process.exitCode = 1;
}

function parseIntegerArgument(name, fallback, min, max) {
  const prefix = `--${name}=`;
  const value = process.argv.find((argument) => argument.startsWith(prefix));
  const parsed = value ? Number(value.slice(prefix.length)) : fallback;
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`--${name} must be an integer from ${min} to ${max}.`);
  }
  return parsed;
}

async function getAvailablePort() {
  const probe = createServer();
  await new Promise((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", resolve);
  });
  const address = probe.address();
  if (!address || typeof address === "string") {
    throw new Error("Could not allocate a local port for the load test.");
  }
  await new Promise((resolve, reject) =>
    probe.close((error) => (error ? reject(error) : resolve()))
  );
  return address.port;
}

async function waitForServer() {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline && server.exitCode === null) {
    try {
      const response = await fetch(`${serverUrl}/health`);
      if (response.ok) return;
    } catch {
      await delay(100);
    }
  }
  throw new Error(`Load-test server did not start.\n${serverOutput.join("")}`);
}

async function connectWave(count) {
  const wave = Array.from({ length: count }, () =>
    io(serverUrl, {
      reconnection: false,
      timeout: 10_000,
      transports: ["websocket"],
    })
  );
  sockets.push(...wave);
  await Promise.all(
    wave.map(
      (socket) =>
        new Promise((resolve, reject) => {
          socket.once("connect", resolve);
          socket.once("connect_error", reject);
        })
    )
  );
  return wave;
}

function requestAck(socket, event, ...args) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error(`${event} acknowledgement timed out.`)),
      5000
    );
    socket.emit(event, ...args, (response) => {
      clearTimeout(timeout);
      if (!response?.ok) {
        reject(new Error(`${event} rejected: ${response?.error ?? "unknown error"}`));
        return;
      }
      resolve(response);
    });
  });
}

async function createRoom(socket) {
  const response = await requestAck(socket, "room:create");
  return { code: response.seat.code };
}

async function joinRoom(socket, code) {
  return requestAck(socket, "room:join", { code });
}

function observeSocket(socket) {
  let stateIndex = 0;
  socket.on("room:tick", (tick) => {
    const now = performance.now();
    const previous = stateTimes.get(socket);
    if (previous !== undefined) stateIntervals.push(now - previous);
    stateTimes.set(socket, now);
    stateIndex += 1;
    stateCount += 1;
    if (stateIndex % 10 === 0) {
      stateBytes += Buffer.byteLength(JSON.stringify(tick)) * 10;
    }
  });
}

function sendInputs() {
  for (const [index, socket] of sockets.entries()) {
    inputCount += 1;
    pendingAcks += 1;
    const sentAt = performance.now();
    socket.emit("room:input", QUIET_INPUT, (response) => {
      pendingAcks -= 1;
      if (!response?.ok) {
        rejectedInputs += 1;
        return;
      }
      if (index % 10 === 0) inputRoundTrips.push(performance.now() - sentAt);
    });
  }
}

function percentile(sortedValues, fraction) {
  if (sortedValues.length === 0) return null;
  return Number(sortedValues[Math.min(
    sortedValues.length - 1,
    Math.ceil(sortedValues.length * fraction) - 1
  )].toFixed(1));
}

function readServerMetrics() {
  const matches = serverOutput
    .join("")
    .match(/NGWU_PERF (\{[^\r\n]+\})/g);
  const latest = matches?.at(-1);
  return latest ? JSON.parse(latest.slice("NGWU_PERF ".length)) : null;
}
