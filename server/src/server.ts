import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";

const production = env.NODE_ENV === "production";
const server = createApp(production).listen(
  env.PORT,
  production ? "0.0.0.0" : "127.0.0.1",
  () => {
    console.log("LabLock listening on port", env.PORT);
  },
);
const connection = connectDatabase(env.MONGODB_URI).catch(() => {
  console.error(
    "Unable to connect to MongoDB. Check configuration and restart.",
  );
});

let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  const deadline = setTimeout(() => process.exit(1), 15000);
  deadline.unref();
  try {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await connection;
    await disconnectDatabase();
  } catch {
    console.error("Shutdown failed.");
    process.exitCode = 1;
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
