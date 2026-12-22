import dotenv from "dotenv";
import { createAppServer } from "./app.js";
import { attachRealtime } from "./realtime.js";

dotenv.config();

const rawPort = process.env.PORT ?? "3001";
const port = Number.parseInt(rawPort, 10);

if (!Number.isInteger(port) || port <= 0) {
  throw new Error(`Invalid PORT environment variable: ${rawPort}`);
}

const server = createAppServer();
const realtime = attachRealtime(server);

server.listen(port, () => {
  console.log(`NGWU FC server listening on http://localhost:${port}`);
});

if (process.env.NGWU_PERF_METRICS === "1") {
  const metricsTimer = setInterval(() => {
    console.log(`NGWU_PERF ${JSON.stringify(realtime.getMetrics())}`);
  }, 10_000);
  metricsTimer.unref();
}
