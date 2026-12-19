import { randomBytes } from "node:crypto";
import express from "express";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import request from "supertest";
import { beforeAll, afterAll, it, expect, vi } from "vitest";
import MongoStore from "connect-mongo";
import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/config/database.js";
import { User } from "../src/db/models/user.model.js";
import { sessions } from "../src/middleware/session.js";
import { requireRole } from "../src/middleware/authenticate.js";
import { createAdministrator } from "../src/modules/auth/auth.service.js";

let mongo: MongoMemoryServer;
const secret = randomBytes(32).toString("base64");
const app = createApp(false, secret);
const base = "/api/v1/auth";
const headers = {
  Host: "localhost:5173",
  Origin: "http://localhost:5173",
  "X-LabLock": "1",
};
const member = {
  name: "Sam",
  email: "sam@example.org",
  password: randomBytes(20).toString("hex"),
};
const credentials = { email: member.email, password: member.password };
function cookie(response: request.Response) {
  return response.get("Set-Cookie")![0].split(";")[0];
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { ip: "127.0.0.1" } });
  const uri = mongo.getUri("lablock_test");
  if (new URL(uri).hostname !== "127.0.0.1")
    throw new Error("Expected isolated MongoDB.");
  await connectDatabase(uri);
}, 120000);
afterAll(async () => {
  await disconnectDatabase();
  await mongo?.stop();
});

it.each(["register", "login"])(
  "expires exactly eight hours after %s despite activity",
  async (mode) => {
    const isolated = createApp(false, secret);
    const input = { ...member, email: mode + "-expiry@example.org" };
    const clock = vi.spyOn(Date, "now");
    const start = Date.now();
    const eightHours = 8 * 60 * 60 * 1000;
    try {
      clock.mockReturnValue(start);
      let response = await request(isolated)
        .post(base + "/register")
        .set(headers)
        .send(input)
        .expect(201);
      if (mode === "login") {
        response = await request(isolated)
          .post(base + "/login")
          .set(headers)
          .send({ email: input.email, password: input.password })
          .expect(200);
      }
      const sid = cookie(response);
      const me = () =>
        request(isolated)
          .get(base + "/me")
          .set("Cookie", sid);
      clock.mockReturnValue(start + eightHours - 1);
      await me().expect(200);
      clock.mockReturnValue(start + eightHours);
      const expired = await me().expect(401);
      expect(expired.get("Set-Cookie")![0]).toContain("lablock.sid=;");
      // Roll back the clock to prove the stored session was destroyed.
      clock.mockReturnValue(start + 1000);
      await me().expect(401);
    } finally {
      clock.mockRestore();
    }
  },
);

it("invalidates legacy authenticated sessions without an authentication time", async () => {
  const isolated = createApp(false, secret);
  const res = await request(isolated)
    .post(base + "/register")
    .set(headers)
    .send({ ...member, email: "legacy@example.org" })
    .expect(201);
  const legacy = express();
  legacy.get("/", sessions(secret, false), (req, res) => {
    delete req.session.authenticatedAt;
    res.sendStatus(200);
  });
  const sid = cookie(res);
  await request(legacy).get("/").set("Cookie", sid).expect(200);
  const rejected = await request(isolated)
    .get(base + "/me")
    .set("Cookie", sid)
    .expect(401);
  expect(rejected.get("Set-Cookie")![0]).toContain("lablock.sid=;");
});

it("keeps the member and allows manual login after session persistence fails", async () => {
  const agent = request.agent(createApp(false, secret));
  const input = { ...member, email: "recovery@example.org" };
  const save = vi
    .spyOn(MongoStore.prototype, "set")
    .mockImplementationOnce((_id, _session, done) => {
      done?.(new Error("session persistence failed"));
    });
  try {
    const result = await agent
      .post(base + "/register")
      .set(headers)
      .send(input)
      .expect(201);
    expect(result.body).toEqual({
      success: true,
      data: {
        accountCreated: true,
        signInRequired: true,
        message: expect.stringContaining("sign in"),
      },
    });
    expect(save).toHaveBeenCalledOnce();
    expect(result.get("Set-Cookie")![0]).toContain("lablock.sid=;");
  } finally {
    save.mockRestore();
  }
  await agent.get(base + "/me").expect(401);
  await agent
    .post(base + "/login")
    .set(headers)
    .send({ email: input.email, password: input.password })
    .expect(200);
  await agent.get(base + "/me").expect(200);
});

it("rejects anonymous access without storing a session", async () => {
  const res = await request(app)
    .get(base + "/me")
    .expect(401);
  expect(res.get("Set-Cookie")).toBeUndefined();
});
it("registers a member, persists the session, rotates on login and invalidates on logout", async () => {
  const agent = request.agent(app);
  const registered = await agent
    .post(base + "/register")
    .set(headers)
    .send({ ...member, email: " SAM@example.org " })
    .expect(201);
  const profile = {
    id: expect.any(String),
    name: "Sam",
    email: member.email,
    role: "member",
  };
  expect(registered.body.data.user).toEqual(profile);
  expect(registered.get("Set-Cookie")![0]).toMatch(/HttpOnly; SameSite=Lax/);
  const first = cookie(registered);
  const me = await agent.get(base + "/me").expect(200);
  expect(me.body.data.user).toEqual(profile);
  const signedIn = await agent
    .post(base + "/login")
    .set(headers)
    .send(credentials)
    .expect(200);
  expect(signedIn.body.data.user).toEqual(profile);
  const second = cookie(signedIn);
  expect(first).not.toBe(second);
  await request(app)
    .get(base + "/me")
    .set("Cookie", first)
    .expect(401);
  await agent.get(base + "/me").expect(200);
  const out = await agent
    .post(base + "/logout")
    .set(headers)
    .expect(200);
  expect(out.get("Set-Cookie")![0]).toContain("lablock.sid=;");
  await request(app)
    .get(base + "/me")
    .set("Cookie", second)
    .expect(401);
  await agent.get(base + "/me").expect(401);
});

it("handles duplicate emails without promotion", async () => {
  const input = { ...member, email: "other@example.org" };
  await request(app)
    .post(base + "/register")
    .set(headers)
    .send(input)
    .expect(201);
  await request(app)
    .post(base + "/register")
    .set(headers)
    .send({ ...input, email: input.email.toUpperCase() })
    .expect(409);
  expect(await createAdministrator(input)).toBeNull();
  expect((await User.findOne({ email: input.email }))?.role).toBe("member");
});
it.each([
  { role: "admin" },
  { passwordHash: "x" },
  { name: " " },
  { email: "bad" },
  { password: "short" },
  { password: "🙂".repeat(19) },
])("rejects invalid or privileged fields %#", async (fields) => {
  await request(app)
    .post(base + "/register")
    .set(headers)
    .send({ ...member, ...fields })
    .expect(400);
});
it("rejects cross-origin and missing-origin requests", async () => {
  await request(app)
    .post(base + "/logout")
    .set("Host", headers.Host)
    .set("Origin", headers.Origin)
    .expect(403);
  await request(app)
    .post(base + "/register")
    .set({ ...headers, Origin: "https://other.invalid" })
    .send(member)
    .expect(403);
  await request(app)
    .post(base + "/logout")
    .expect(403);
});
it("shares the attempt limit between registration and login", async () => {
  const limited = createApp(false, secret);
  for (let i = 0; i < 15; i++) {
    await request(limited)
      .post(base + "/login")
      .set(headers)
      .send({})
      .expect(400);
  }
  await request(limited)
    .post(base + "/register")
    .set(headers)
    .send(member)
    .expect(429);
});
it("uses the same error for unknown accounts and wrong passwords", async () => {
  const isolated = createApp(false, secret);
  await request(isolated)
    .post(base + "/register")
    .set(headers)
    .send({ ...member, email: "login@example.org" })
    .expect(201);
  for (const email of ["missing@example.org", "login@example.org"]) {
    const result = await request(isolated)
      .post(base + "/login")
      .set(headers)
      .send({ email, password: "wrong" })
      .expect(401);
    expect(result.body.error.message).toBe("Incorrect email or password.");
  }
});
it("denies members and checks the current database role on each request", async () => {
  const secured = express();
  secured.get(
    "/admin",
    sessions(secret, false),
    requireRole("admin"),
    (_req, res) => res.sendStatus(200),
  );
  await request(secured).get("/admin").expect(401);
  const res = await request(app)
    .post(base + "/register")
    .set(headers)
    .send({ ...member, email: "role@example.org" })
    .expect(201);
  const sid = cookie(res);
  await request(secured).get("/admin").set("Cookie", sid).expect(403);
  await User.updateOne({ _id: res.body.data.user.id }, { role: "admin" });
  await request(secured).get("/admin").set("Cookie", sid).expect(200);
});
it("sets Secure behind the production proxy", async () => {
  const res = await request(createApp(true, secret))
    .post(base + "/register")
    .set({
      ...headers,
      Origin: "https://lab.example.org",
      Host: "lab.example.org",
      "X-Forwarded-Proto": "https",
    })
    .send({ ...member, email: "proxy@example.org" })
    .expect(201);
  expect(res.get("Set-Cookie")![0]).toContain("Secure");
});
