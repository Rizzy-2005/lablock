import mongoose, { Schema, model } from "mongoose";
import { isDeepStrictEqual } from "node:util";
import { validSlots } from "../../modules/reservations/reservation.rules.js";

interface ReservationData {
  resourceId: mongoose.Types.ObjectId;
  memberId: mongoose.Types.ObjectId;
  startTime: Date;
  endTime: Date;
  occupiedSlots: Date[];
  purpose?: string;
  cancelledAt: Date | null;
  cancelledBy: mongoose.Types.ObjectId | null;
  cancellationReason: string | null;
  releasedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
const schema = new Schema<ReservationData>(
  {
    resourceId: {
      type: Schema.Types.ObjectId,
      ref: "Resource",
      required: true,
      immutable: true,
    },
    memberId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    startTime: { type: Date, required: true, immutable: true },
    endTime: { type: Date, required: true, immutable: true },
    occupiedSlots: { type: [Date], required: true },
    purpose: { type: String, trim: true, maxlength: 500 },
    cancelledAt: { type: Date, default: null },
    cancelledBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    cancellationReason: { type: String, default: null, maxlength: 500 },
    releasedAt: { type: Date, default: null },
  },
  { timestamps: true, autoIndex: false, autoCreate: false },
);

schema.pre("validate", function () {
  if (
    this.isNew &&
    this.startTime &&
    this.endTime &&
    !validSlots(this.startTime, this.endTime, this.occupiedSlots)
  ) {
    this.invalidate("occupiedSlots", "Invalid hourly allocation.");
  }
});

export const allocationIndexes = [
  { field: "resourceId", name: "unique_resource_hour" },
  { field: "memberId", name: "unique_member_hour" },
] as const;
const partialFilterExpression = { "occupiedSlots.0": { $exists: true } };
for (const { field, name } of allocationIndexes) {
  schema.index(
    { [field]: 1, occupiedSlots: 1 },
    { name, unique: true, partialFilterExpression },
  );
}
export const Reservation = model("Reservation", schema);

async function installIndexes() {
  await Reservation.createIndexes();
  const indexes = await Reservation.listIndexes();
  for (const { field, name } of allocationIndexes) {
    const index = indexes.find((item) => item.name === name);
    if (
      !index?.unique ||
      !isDeepStrictEqual(Object.entries(index.key), [
        [field, 1],
        ["occupiedSlots", 1],
      ]) ||
      !isDeepStrictEqual(index.partialFilterExpression, partialFilterExpression)
    )
      throw new Error("Allocation index verification failed.");
  }
}

// Share one non-destructive initialization per connected client, including concurrent first requests.
const pending = new WeakMap<object, Promise<void>>();
export function ensureIndexes() {
  const client = mongoose.connection.getClient();
  let ready = pending.get(client);
  if (!ready) {
    ready = installIndexes().catch((error) => {
      pending.delete(client);
      throw error;
    });
    pending.set(client, ready);
  }
  return ready;
}
