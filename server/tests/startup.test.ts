import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { connectDatabase, disconnectDatabase } from "../src/config/database.js";

vi.mock("../src/config/database.js", () => ({
  connectDatabase: vi.fn(),
  disconnectDatabase: vi.fn(),
}));
const listen = vi.hoisted(() => vi.fn());
vi.mock("node:http", () => ({
  createServer: () => ({ listen, listening: false }),
}));
vi.mock("../src/app.js", () => ({ createApp: vi.fn() }));

const uri = "mongodb://database.invalid/lablock";
const originalExitCode = process.exitCode;
const signals = ["SIGINT", "SIGTERM"] as const;
const originalListeners = signals.map((signal) => process.listeners(signal));

beforeEach(() => {
  vi.resetModules();
  vi.spyOn(process, "loadEnvFile").mockImplementation(() => {});
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("MONGODB_URI", uri);
  vi.stubEnv("PORT", "3000");
  vi.stubEnv("SESSION_SECRET", randomBytes(32).toString("base64"));
});

afterEach(() => {
  signals.forEach((signal, index) => {
    for (const listener of process.listeners(signal)) {
      if (!originalListeners[index].includes(listener))
        process.off(signal, listener);
    }
  });
  process.exitCode = originalExitCode;
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it.each([undefined, "short", "a".repeat(64)])(
  "rejects missing or weak session secrets (case %#)",
  async (value) => {
    vi.stubEnv("SESSION_SECRET", value);
    await expect(import("../src/config/env.js")).rejects.toThrow(
      "Invalid server configuration for SESSION_SECRET",
    );
  },
);

it.each([undefined, "", "   ", "https://database.invalid"])(
  "rejects invalid production MongoDB configuration (case %#)",
  async (value) => {
    vi.stubEnv("MONGODB_URI", value);
    await expect(import("../src/config/env.js")).rejects.toThrow(
      "Invalid server configuration for MONGODB_URI",
    );
  },
);

it("waits for production MongoDB before listening", async () => {
  let connected!: () => void;
  const pending = new Promise<void>((resolve) => {
    connected = resolve;
  });
  vi.mocked(connectDatabase).mockReturnValueOnce(pending);
  const startup = import("../src/server.js");
  await vi.waitFor(() => expect(connectDatabase).toHaveBeenCalledWith(uri));
  expect(listen).not.toHaveBeenCalled();
  connected();
  await startup;
  expect(listen).toHaveBeenCalledWith(3000, "0.0.0.0", expect.any(Function));
});

it("fails safely without listening when the initial production connection rejects", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(connectDatabase).mockRejectedValueOnce(new Error(uri));
  await import("../src/server.js");
  expect(listen).not.toHaveBeenCalled();
  expect(process.exitCode).toBe(1);
  expect(disconnectDatabase).toHaveBeenCalledOnce();
  expect(log.mock.calls).toEqual([
    ["Unable to connect to MongoDB. Check configuration and restart."],
  ]);
});

it("allows development without MongoDB", async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("MONGODB_URI", "");
  vi.mocked(connectDatabase).mockResolvedValueOnce(undefined);
  await import("../src/server.js");
  expect(listen).toHaveBeenCalledWith(3000, "127.0.0.1", expect.any(Function));
});
