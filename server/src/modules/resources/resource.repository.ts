import { ResourceModel as Model } from "../../db/models/resource.model.js";
import type { ClientSession } from "mongoose";
import type {
  Filters,
  Metadata,
  StatusChange,
  Resource,
} from "../../shared/resource.js";

const normalise = (name: string) =>
  name.trim().replace(/\s+/g, " ").toLowerCase();
function present(doc: InstanceType<typeof Model>): Resource {
  const {
    name,
    category,
    location,
    description,
    specifications,
    operationalStatus,
    maintenanceReason,
    createdAt,
    updatedAt,
  } = doc;
  return {
    id: String(doc._id),
    name,
    category,
    location,
    description,
    specifications: specifications.map(({ label, value }) => ({
      label,
      value,
    })),
    operationalStatus,
    maintenanceReason: maintenanceReason ?? null,
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  };
}
export async function list({ search, category, status }: Filters) {
  const query = Model.find();
  if (category) query.where("category", category);
  if (status) query.where("operationalStatus", status);
  if (search) {
    const pattern = new RegExp(
      search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i",
    );
    query.or([{ name: pattern }, { location: pattern }]);
  }
  return (await query.sort({ normalisedName: 1 })).map(present);
}
export async function get(id: string) {
  const doc = await Model.findById(id);
  return doc && present(doc);
}
export async function insert(
  input: Metadata,
  createdBy: string,
  seed?: { id: string; reason?: string },
) {
  await Model.init();
  const doc = await Model.create({
    ...input,
    normalisedName: normalise(input.name),
    createdBy,
    ...(seed ? { _id: seed.id } : {}),
    ...(seed?.reason
      ? { operationalStatus: "maintenance", maintenanceReason: seed.reason }
      : {}),
  });
  return present(doc);
}
export async function edit(id: string, changes: Partial<Metadata>) {
  const doc = await Model.findByIdAndUpdate(
    id,
    {
      $set: {
        ...changes,
        ...(changes.name ? { normalisedName: normalise(changes.name) } : {}),
      },
    },
    { returnDocument: "after", runValidators: true },
  );
  return doc && present(doc);
}
export function lockForBooking(id: string, session: ClientSession) {
  return Model.findByIdAndUpdate(
    id,
    { $inc: { allocationRevision: 1 } },
    { session, timestamps: false },
  )
    .select("operationalStatus")
    .exec();
}
export async function transition(
  id: string,
  input: StatusChange,
  session?: ClientSession,
) {
  const doc = await Model.findOneAndUpdate(
    { _id: id, operationalStatus: { $ne: input.operationalStatus } },
    {
      $set: {
        operationalStatus: input.operationalStatus,
        maintenanceReason:
          input.operationalStatus === "maintenance"
            ? input.maintenanceReason
            : null,
      },
    },
    { returnDocument: "after", runValidators: true, session },
  );
  return doc && present(doc);
}
