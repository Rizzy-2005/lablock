import { randomBytes } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import request from "supertest";
import { beforeAll, afterAll, it, expect } from "vitest";
import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/config/database.js";
import { createAdministrator } from "../src/modules/auth/auth.service.js";
import { ResourceModel } from "../src/db/models/resource.model.js";

const app = createApp(false, randomBytes(32).toString("hex"));
const admin = request.agent(app),
  member = request.agent(app);
const headers = {
  Host: "localhost:5173",
  Origin: "http://localhost:5173",
  "X-LabLock": "1",
};
const base = "/api/v1/resources";
const gpu = {
  name: " Atlas GPU ",
  location: " Lab [A] ",
  category: "GPU Workstation",
  description: "Training",
  specifications: [{ label: " RAM ", value: " 64 GB " }],
};
let mongo: MongoMemoryReplSet;
let id: string;
let creator: string;
beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({
    replSet: { count: 1, ip: "127.0.0.1" },
  });
  const uri = mongo.getUri("resources_test");
  if (new URL(uri).hostname !== "127.0.0.1")
    throw Error("Expected isolated MongoDB");
  await connectDatabase(uri);
  const credentials = {
    email: "admin@example.org",
    password: randomBytes(20).toString("hex"),
  };
  const account = await createAdministrator({
    ...credentials,
    name: "Administrator",
  });
  if (!account) throw Error("Missing test administrator");
  creator = account.id;
  await admin
    .post("/api/v1/auth/login")
    .set(headers)
    .send(credentials)
    .expect(200);
  await member
    .post("/api/v1/auth/register")
    .set(headers)
    .send({ ...credentials, name: "Member", email: "member@example.org" })
    .expect(201);
  const result = await admin.post(base).set(headers).send(gpu).expect(201);
  id = result.body.data.resource.id;
}, 120000);
afterAll(async () => {
  await disconnectDatabase();
  await mongo?.stop();
});

it("requires authentication", async () => {
  await request(app).get(base).expect(401);
  await request(app)
    .get(base + "/" + id)
    .expect(401);
});
it("lists resources for members", async () => {
  const res = await member.get(base).expect(200);
  expect(res.body.data.resources).toContainEqual(
    expect.objectContaining({ id }),
  );
});
it("blocks member creation", async () => {
  await member.post(base).set(headers).send(gpu).expect(403);
});
it("blocks member edits", async () => {
  await member
    .patch(base + "/" + id)
    .set(headers)
    .send({ name: "Renamed" })
    .expect(403);
});
it("blocks member maintenance", async () => {
  await member
    .patch(base + "/" + id + "/status")
    .set(headers)
    .send({ operationalStatus: "maintenance", maintenanceReason: "Repair" })
    .expect(403);
});
it("stores trimmed metadata and the responsible administrator", async () => {
  const doc = await ResourceModel.findById(id);
  expect(doc?.normalisedName).toBe("atlas gpu");
  expect(String(doc?.createdBy)).toBe(creator);
  expect(doc?.specifications[0].value).toBe("64 GB");
  expect(doc?.operationalStatus).toBe("operational");
});
it.each([
  { category: "bad" },
  { location: " " },
  { specifications: [{ label: " ", value: "A" }] },
  { specifications: Array(17).fill({ label: "x", value: "y" }) },
  { operationalStatus: "maintenance" },
])("rejects invalid creation %#", async (fields) => {
  await admin
    .post(base)
    .set(headers)
    .send({ ...gpu, ...fields })
    .expect(400);
});
it.each(["Atlas GPU", "aTLAS gpu"])("rejects duplicate %s", async (name) => {
  await admin
    .post(base)
    .set(headers)
    .send({ ...gpu, name })
    .expect(409);
});
it("retrieves details", async () => {
  const res = await member.get(base + "/" + id).expect(200);
  expect(res.body.data.resource).toMatchObject({
    name: "Atlas GPU",
    location: "Lab [A]",
    specifications: [{ label: "RAM", value: "64 GB" }],
  });
});
it("rejects malformed ids", async () => {
  await admin.get(base + "/bad").expect(400);
});
it("returns 404 for missing ids", async () => {
  await member.get(base + "/000000000000000000000000").expect(404);
});
it("searches literal names and locations without accepting query operators", async () => {
  for (const search of ["[A]", "atLaS"]) {
    const res = await member.get(base).query({ search }).expect(200);
    expect(res.body.data.resources.map((r: { id: string }) => r.id)).toContain(
      id,
    );
  }
  const res = await member.get(base).query({ search: ".*" }).expect(200);
  expect(res.body.data.resources).toEqual([]);
  await member.get(base + "?search[$ne]=x").expect(400);
});
it.each([
  { operationalStatus: "maintenance" },
  { maintenanceReason: "x" },
  { createdBy: "x" },
  { normalisedName: "x" },
  { _id: "x" },
  {},
])("rejects protected or empty edits %#", async (input) => {
  await admin
    .patch(base + "/" + id)
    .set(headers)
    .send(input)
    .expect(400);
});
it("edits metadata and keeps the unique index in sync", async () => {
  const res = await admin
    .post(base)
    .set(headers)
    .send({ ...gpu, name: "Test kit" })
    .expect(201);
  const url = base + "/" + res.body.data.resource.id;
  await admin.patch(url).set(headers).send({ name: " ATLAS GPU " }).expect(409);
  await admin
    .patch(url)
    .set(headers)
    .send({ name: "New kit", specifications: [] })
    .expect(200);
  expect(
    (await ResourceModel.findById(res.body.data.resource.id))?.normalisedName,
  ).toBe("new kit");
});
it("validates maintenance, filters, rejects repeated transitions and clears the reason on restoration", async () => {
  const res = await admin
    .post(base)
    .set(headers)
    .send({ ...gpu, name: "Orchid", category: "Meeting Room" })
    .expect(201);
  const room = res.body.data.resource.id;
  const url = base + "/" + room + "/status";
  const change = (input: object) => admin.patch(url).set(headers).send(input);
  for (const maintenanceReason of [" ", undefined])
    await change({
      operationalStatus: "maintenance",
      maintenanceReason,
    }).expect(400);
  const repair = {
    operationalStatus: "maintenance",
    maintenanceReason: " Paint ",
  };
  await change(repair).expect(200);
  await change(repair).expect(409);
  const filtered = await member
    .get(base)
    .query({ category: "Meeting Room", status: "maintenance" })
    .expect(200);
  expect(filtered.body.data.resources).toEqual([
    expect.objectContaining({ id: room, maintenanceReason: "Paint" }),
  ]);
  const excluded = await member
    .get(base)
    .query({ category: "Meeting Room", status: "operational" })
    .expect(200);
  expect(excluded.body.data.resources).toEqual([]);
  await change({ operationalStatus: "operational" }).expect(200);
  expect((await ResourceModel.findById(room))?.maintenanceReason).toBeNull();
});
