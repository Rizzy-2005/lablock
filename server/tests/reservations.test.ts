import { randomBytes } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import request from "supertest";
import { beforeAll, beforeEach, afterAll, it, expect } from "vitest";
import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/config/database.js";
import { createAdministrator } from "../src/modules/auth/auth.service.js";
import {
  Reservation,
  ensureIndexes,
} from "../src/db/models/reservation.model.js";
import { ResourceModel } from "../src/db/models/resource.model.js";
import { insert } from "../src/modules/resources/resource.repository.js";

let mongo: MongoMemoryReplSet;
const local = (hour: number, date = "2031-01-02") =>
  date + "T" + String(hour).padStart(2, "0") + ":00:00+05:30";
let now = new Date(local(0));
const app = createApp(false, randomBytes(32).toString("hex"), () => now);
const alice = request.agent(app),
  secondAlice = request.agent(app),
  bob = request.agent(app),
  admin = request.agent(app);
type Agent = typeof alice;
const headers = {
  Host: "localhost:5173",
  Origin: "http://localhost:5173",
  "X-LabLock": "1",
};
const base = "/api/v1/reservations";
const adminPath = "/api/v1/admin/reservations";
const resources = "/api/v1/resources/";
let a: string, b: string, aliceId: string, adminId: string;
const payload = (
  resourceId: string,
  hour = 10,
  durationHours = 2,
  date?: string,
) => ({ resourceId, startTime: local(hour, date), durationHours });
const book = (agent: Agent, id = a, hour = 10, length = 2, date?: string) =>
  agent
    .post(base)
    .set(headers)
    .send(payload(id, hour, length, date));
const change = (
  agent: Agent,
  id: string,
  action = "cancel",
  data: object = {},
) =>
  agent
    .patch(base + "/" + id + "/" + action)
    .set(headers)
    .send(data);
const maintain = (id = a) =>
  admin
    .patch(resources + id + "/status")
    .set(headers)
    .send({
      operationalStatus: "maintenance",
      maintenanceReason: "Calibration",
    });
const available = (agent: Agent, id = a, date = "2031-01-02") =>
  agent.get(resources + id + "/availability").query({ date });
const code = (expected: string) => (res: request.Response) => {
  expect(res.body.error?.code).toBe(expected);
};

beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({
    replSet: { count: 1, ip: "127.0.0.1" },
  });
  const uri = mongo.getUri("reservations_test");
  if (new URL(uri).hostname !== "127.0.0.1")
    throw Error("Expected isolated replica set");
  await connectDatabase(uri);
  const password = randomBytes(24).toString("hex");
  const account = await createAdministrator({
    email: "admin@example.org",
    name: "Administrator",
    password,
  });
  if (!account) throw Error("Missing test administrator");
  adminId = account.id;
  await admin
    .post("/api/v1/auth/login")
    .set(headers)
    .send({ email: account.email, password })
    .expect(200);
  const registered = await alice
    .post("/api/v1/auth/register")
    .set(headers)
    .send({ email: "alice@example.org", name: "Alice", password })
    .expect(201);
  aliceId = registered.body.data.user.id;
  await secondAlice
    .post("/api/v1/auth/login")
    .set(headers)
    .send({ email: "alice@example.org", password })
    .expect(200);
  await bob
    .post("/api/v1/auth/register")
    .set(headers)
    .send({ email: "bob@example.org", name: "Bob", password })
    .expect(201);
  const create = (name: string) =>
    insert(
      {
        name,
        description: "Test workstation",
        location: "Lab A",
        category: "Workstation",
        specifications: [],
      },
      adminId,
    );
  a = (await create("First")).id;
  b = (await create("Second")).id;
}, 120000);
beforeEach(async () => {
  now = new Date(local(0));
  await Reservation.deleteMany({ resourceId: { $in: [a, b] } });
  await ResourceModel.updateMany(
    { _id: { $in: [a, b] } },
    { $set: { operationalStatus: "operational", maintenanceReason: null } },
  );
});
afterAll(async () => {
  await disconnectDatabase();
  await mongo?.stop();
});

it("enforces the two partial unique multikey indexes", async () => {
  await ensureIndexes();
  const indexes = await Reservation.listIndexes();
  for (const [name, field] of [
    ["unique_resource_hour", "resourceId"],
    ["unique_member_hour", "memberId"],
  ]) {
    expect(indexes.find((index) => index.name === name)).toMatchObject({
      key: { [field]: 1, occupiedSlots: 1 },
      unique: true,
      partialFilterExpression: { "occupiedSlots.0": { $exists: true } },
    });
  }
});
it("creates an allocation from authenticated identity and UTC hours", async () => {
  const res = await alice
    .post(base)
    .set(headers)
    .send({ ...payload(a), purpose: " Training " })
    .expect(201);
  expect(res.body.data.reservation).toMatchObject({
    memberId: aliceId,
    resourceId: a,
    status: "upcoming",
    purpose: "Training",
    startTime: "2031-01-02T04:30:00.000Z",
    endTime: "2031-01-02T06:30:00.000Z",
  });
  const doc = await Reservation.findById(res.body.data.reservation.id);
  expect(doc?.occupiedSlots.map(Number)).toEqual([
    Date.parse(local(10)),
    Date.parse(local(11)),
  ]);
});
it("rejects anonymous access and administrator booking", async () => {
  await request(app).post(base).set(headers).send(payload(a)).expect(401);
  await request(app)
    .get(base + "/mine")
    .expect(401);
  await book(admin).expect(403);
});
it("returns 404 for absent resources", async () => {
  await book(alice, "000000000000000000000000")
    .expect(404)
    .expect(code("RESOURCE_NOT_FOUND"));
});
it.each([
  { occupiedSlots: [] },
  { memberId: "123" },
  { endTime: local(14) },
  { status: "active" },
])("rejects client allocation fields %#", async (extra) => {
  await alice
    .post(base)
    .set(headers)
    .send({ ...payload(a), ...extra })
    .expect(400);
});
it("rejects invalid duration, ambiguous or off-hour timestamps and malformed dates", async () => {
  await book(alice, a, 10, 6).expect(400).expect(code("INVALID_DURATION"));
  for (const startTime of [
    "2031-01-02T10:00",
    "2031-01-02T10:00:00Z",
    "2031-02-30T10:00:00+05:30",
  ]) {
    await alice
      .post(base)
      .set(headers)
      .send({ ...payload(a), startTime })
      .expect(400)
      .expect(code("INVALID_START_TIME"));
  }
  await available(alice, a, "2031-02-30").expect(400);
  await book(alice, a, 7, 2).expect(400).expect(code("SCHEDULED_MAINTENANCE"));
});
it("rejects duplicate, contained and partial conflicts without partial writes", async () => {
  await book(alice, a, 10, 4).expect(201);
  await book(alice, a, 10, 4).expect(409);
  await book(bob, a, 11, 1).expect(409).expect(code("RESOURCE_SLOT_CONFLICT"));
  await book(bob, a, 13, 2).expect(409).expect(code("RESOURCE_SLOT_CONFLICT"));
  await book(alice, b, 13, 2).expect(409).expect(code("MEMBER_SLOT_CONFLICT"));
  expect(await Reservation.countDocuments()).toBe(1);
  await book(bob, b, 10, 4).expect(201);
  await book(alice, a, 14, 1).expect(201);
  expect(await Reservation.countDocuments()).toBe(3);
});
it("protects details, owner actions and filtered lists", async () => {
  const { id } = (await book(alice).expect(201)).body.data.reservation;
  await book(bob, b).expect(201);
  await bob.get(base + "/" + id).expect(403);
  await change(bob, id).expect(403);
  await change(bob, id, "release").expect(403);
  await admin.get(base + "/" + id).expect(200);
  await alice.get(base + "/" + id).expect(200);
  await alice.get(adminPath).expect(403);
  const mine = await alice
    .get(base + "/mine")
    .query({ status: "upcoming" })
    .expect(200);
  expect(mine.body.data.reservations).toMatchObject([
    { id, resource: { name: "First" } },
  ]);
  const all = await admin
    .get(adminPath)
    .query({
      resourceId: a,
      memberId: aliceId,
      status: "upcoming",
      date: "2031-01-02",
    })
    .expect(200);
  expect(all.body.data.reservations).toMatchObject([
    { id, member: { name: "Alice", email: "alice@example.org" } },
  ]);
  expect(all.text).not.toContain("passwordHash");
});
it("cancels repeatedly rebooked intervals and retains history", async () => {
  for (let i = 0; i < 3; i++) {
    const { id } = (await book(alice).expect(201)).body.data.reservation;
    await change(alice, id).expect(200);
    await change(alice, id)
      .expect(409)
      .expect(code("INVALID_RESERVATION_STATE"));
    const doc = await Reservation.findById(id);
    expect(doc?.occupiedSlots).toHaveLength(0);
    expect(doc?.endTime).toEqual(new Date(local(12)));
    expect(doc?.cancelledAt).toEqual(now);
  }
  expect(await Reservation.countDocuments()).toBe(3);
  await maintain().expect(200);
});
it("requires an administrative reason and records the actor", async () => {
  const { id } = (await book(alice)).body.data.reservation;
  await change(admin, id)
    .expect(400)
    .expect(code("CANCELLATION_REASON_REQUIRED"));
  await change(admin, id, "cancel", { cancellationReason: " Repair " }).expect(
    200,
  );
  const doc = await Reservation.findById(id);
  expect(String(doc?.cancelledBy)).toBe(adminId);
  expect(doc?.cancellationReason).toBe("Repair");
  await book(bob).expect(201);
});
it("rejects maintenance with upcoming or active allocations, then allows it after completion", async () => {
  const { id } = (await book(alice)).body.data.reservation;
  await maintain().expect(409).expect(code("RESOURCE_HAS_RESERVATIONS"));
  now = new Date(local(10));
  await maintain().expect(409);
  await change(alice, id).expect(409);
  now = new Date(local(12));
  await change(alice, id, "release").expect(409);
  await maintain().expect(200);
  await book(bob, a, 15).expect(409).expect(code("RESOURCE_UNDER_MAINTENANCE"));
  const result = await available(admin).expect(200);
  expect(result.body.data.slots[15].reason).toBe("RESOURCE_UNDER_MAINTENANCE");
});
it("releases only remaining full hours and preserves scheduled timestamps", async () => {
  const { id } = (await book(alice, a, 10, 4)).body.data.reservation;
  await change(alice, id, "release").expect(409);
  now = new Date("2031-01-02T11:20:00+05:30");
  await change(admin, id, "release").expect(403);
  await change(alice, id, "release").expect(200);
  await change(alice, id, "release").expect(409);
  await change(alice, id).expect(409);
  const doc = await Reservation.findById(id);
  expect(doc?.releasedAt).toEqual(now);
  expect(doc?.startTime).toEqual(new Date(local(10)));
  expect(doc?.endTime).toEqual(new Date(local(14)));
  expect(doc?.occupiedSlots.map(Number)).toEqual([
    Date.parse(local(10)),
    Date.parse(local(11)),
  ]);
  await book(bob, a, 11, 1).expect(400);
  await book(bob, a, 12, 2).expect(201);
  await book(alice, b, 12, 2).expect(201);
});
it("releases a whole slot at its exact start and permits subsequent maintenance", async () => {
  const { id } = (await book(alice)).body.data.reservation;
  now = new Date(local(10));
  await change(alice, id, "release").expect(200);
  expect((await Reservation.findById(id))?.occupiedSlots).toHaveLength(0);
  await maintain().expect(200);
});
it("accounts for midnight continuations, personal commitments and daily maintenance privately", async () => {
  await book(alice, a, 23, 4).expect(201);
  const next = await available(bob, a, "2031-01-03").expect(200);
  expect(next.text).not.toContain(aliceId);
  expect(next.text).not.toContain("Alice");
  expect(next.body.data.slots).toHaveLength(24);
  expect(next.body.data.slots[2].reason).toBe("RESOURCE_SLOT_CONFLICT");
  expect(next.body.data.slots[3].validDurations).toEqual([1, 2, 3, 4, 5]);
  expect(next.body.data.slots[7].validDurations).toEqual([1]);
  expect(next.body.data.slots[8].reason).toBe("SCHEDULED_MAINTENANCE");
  const personal = await available(alice, b, "2031-01-03").expect(200);
  expect(personal.body.data.slots[0].reason).toBe("MEMBER_SLOT_CONFLICT");
  await book(bob, b, 1, 2, "2031-01-03").expect(201);
  const today = await available(bob, b).expect(200);
  expect(today.body.data.slots[23].validDurations).toEqual([1, 2]);
});
it("permits rollover from day seven but no new starts on day eight", async () => {
  const res = await available(alice, a, "2031-01-08").expect(200);
  expect(res.body.data.slots[23].validDurations).toEqual([1, 2, 3, 4, 5]);
  await book(alice, a, 23, 5, "2031-01-08").expect(201);
  await book(bob, b, 0, 1, "2031-01-09")
    .expect(400)
    .expect(code("BOOKING_WINDOW_EXCEEDED"));
  const history = await alice
    .get(base + "/mine")
    .query({ date: "2031-01-09" })
    .expect(200);
  expect(history.body.data.reservations).toHaveLength(1);
});

it.each(["resource", "member", "partial"])(
  "persists exactly one simultaneous %s allocation",
  async (kind) => {
    const results = await Promise.all([
      book(alice, a, 10, 3),
      book(
        kind === "member" ? secondAlice : bob,
        kind === "member" ? b : a,
        kind === "partial" ? 12 : 10,
        3,
      ),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(results.find((r) => r.status === 409)?.body.error.code).toBe(
      kind === "member" ? "MEMBER_SLOT_CONFLICT" : "RESOURCE_SLOT_CONFLICT",
    );
    const docs = await Reservation.find();
    expect(docs).toHaveLength(1);
    expect(String(docs[0]._id)).toBe(
      results.find((r) => r.status === 201)?.body.data.reservation.id,
    );
    expect(docs[0].occupiedSlots).toHaveLength(3);
  },
);
it("serialises competing maintenance and booking requests", async () => {
  const [booking, maintenance] = await Promise.all([book(alice), maintain()]);
  const booked = booking.status === 201;
  expect([booking.status, maintenance.status]).toEqual(
    booked ? [201, 409] : [409, 200],
  );
  expect(booked ? maintenance.body.error.code : booking.body.error.code).toBe(
    booked ? "RESOURCE_HAS_RESERVATIONS" : "RESOURCE_UNDER_MAINTENANCE",
  );
  expect((await ResourceModel.findById(a))?.operationalStatus).toBe(
    booked ? "operational" : "maintenance",
  );
  expect(await Reservation.countDocuments({ resourceId: a })).toBe(
    booked ? 1 : 0,
  );
});
it("accepts exactly one competing cancellation", async () => {
  const { id } = (await book(alice)).body.data.reservation;
  const results = await Promise.all([
    change(alice, id),
    change(secondAlice, id),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  expect((await Reservation.findById(id))?.occupiedSlots).toHaveLength(0);
});

it("rejects concurrent repeated releases and preserves the partial hour", async () => {
  const { id } = (await book(alice).expect(201)).body.data.reservation;
  now = new Date(Date.parse(local(10)) + 1);
  const results = await Promise.all([
    change(alice, id, "release"),
    change(secondAlice, id, "release"),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  const record = await Reservation.findById(id);
  expect(record?.releasedAt).toEqual(now);
  expect(record?.occupiedSlots).toEqual([new Date(local(10))]);
  await maintain().expect(200);
});

it("advertises only unelapsed starts and rejects a stale slot", async () => {
  now = new Date(local(11));
  const before = await available(alice).expect(200);
  expect(before.body.data.slots[11].validDurations).toEqual([1, 2, 3, 4, 5]);
  now = new Date(+now + 1);
  const after = await available(alice).expect(200);
  expect(after.body.data.slots[11]).toMatchObject({
    validDurations: [],
    reason: "PAST",
  });
  await book(alice, a, 11).expect(400).expect(code("INVALID_START_TIME"));
  expect(await Reservation.countDocuments()).toBe(0);
});

it("keeps the allocation revision internal and rolls it back on a failed insert", async () => {
  await admin
    .patch(resources + a)
    .set(headers)
    .send({ allocationRevision: 42 })
    .expect(400);
  await book(alice).expect(201);
  await book(bob).expect(409);
  const doc = await ResourceModel.findById(a).select("+allocationRevision");
  const detail = await alice.get(resources + a).expect(200);
  expect(detail.text).not.toContain("allocationRevision");
  expect(doc?.allocationRevision).toBeGreaterThan(0);
  const revision = doc?.allocationRevision;
  await book(bob).expect(409);
  expect(
    (await ResourceModel.findById(a).select("+allocationRevision"))
      ?.allocationRevision,
  ).toBe(revision);
});
