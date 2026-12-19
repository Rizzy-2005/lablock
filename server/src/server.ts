import { createServer } from "node:http";
import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";

const production = env.NODE_ENV === "production";
const server = createServer(createApp(production, env.SESSION_SECRET));
let closing = false;

async function shutdown() {
  if (closing) return;
  closing = true;
  const deadline = setTimeout(() => process.exit(1), 15000);
  deadline.unref();
  try {
    if (server.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    await connection;
    await disconnectDatabase();
  } catch {
    console.error("Shutdown failed.");
    process.exitCode = 1;
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

const connection = connectDatabase(env.MONGODB_URI)
  .then(() => true)
  .catch(() => {
    console.error(
      "Unable to connect to MongoDB. Check configuration and restart.",
    );
    if (production) {
      process.exitCode = 1;
    }
    return false;
  });

if (production && !(await connection)) {
  await shutdown();
} else if (!closing) {
  server.listen(env.PORT, production ? "0.0.0.0" : "127.0.0.1", () => {
    console.log("LabLock listening on port", env.PORT);
  });
}
