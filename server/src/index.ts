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
attachRealtime(server);

server.listen(port, () => {
  console.log(`NGWU FC server listening on http://localhost:${port}`);
});
