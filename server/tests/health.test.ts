import request from "supertest";
import { it, expect } from "vitest";
import { createApp } from "../src/app.js";

const app = createApp();

it("reports liveness independently of the database", async () => {
  await request(app)
    .get("/api/v1/health")
    .expect(200, { success: true, data: { status: "ok" } });
});
it("reports unavailable while disconnected", async () => {
  await request(app)
    .get("/api/v1/health/ready")
    .expect(503, {
      success: false,
      error: { code: "NOT_READY", message: "Database unavailable." },
    });
});
it("keeps unknown API routes JSON in production", async () => {
  const response = await request(createApp(true))
    .get("/api/v1/unknown")
    .set("Accept", "text/html")
    .expect(404)
    .expect("Content-Type", /json/);
  expect(response.body.error.code).toBe("NOT_FOUND");
});
it("does not echo malformed JSON", async () => {
  const response = await request(app)
    .post("/api/v1/health")
    .type("json")
    .send("{private")
    .expect(400);
  expect(response.text).not.toContain("private");
});
