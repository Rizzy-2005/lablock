import * as repo from "./resource.repository.js";
import {
  coordinated,
  unresolved,
} from "../reservations/reservation.repository.js";
import type { Clock } from "../../config/booking.config.js";
import type { Metadata, StatusChange } from "../../shared/resource.js";

export class ResourceError extends Error {
  constructor(
    public status: 404 | 409,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
function required<T>(value: T | null): T {
  if (!value) throw new ResourceError(404, "NOT_FOUND", "Resource not found.");
  return value;
}
async function unique<T>(write: () => Promise<T>) {
  try {
    return await write();
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === 11000)
      throw new ResourceError(
        409,
        "DUPLICATE_RESOURCE",
        "A resource with this name already exists.",
      );
    throw error;
  }
}
export const list = repo.list;
export const get = async (id: string) => required(await repo.get(id));
export const create = (input: Metadata, actor: string) =>
  unique(() => repo.insert(input, actor));
export const edit = async (id: string, changes: Partial<Metadata>) =>
  required(await unique(() => repo.edit(id, changes)));

export async function changeStatus(
  id: string,
  input: StatusChange,
  clock: Clock,
) {
  const changed =
    input.operationalStatus === "maintenance"
      ? await coordinated(async (session) => {
          // Write first so a concurrent booking must conflict. A rejection rolls this change back.
          const resource = await repo.transition(id, input, session);
          if (resource && (await unresolved(id, clock(), session))) {
            throw new ResourceError(
              409,
              "RESOURCE_HAS_RESERVATIONS",
              "Resolve active and upcoming reservations before maintenance.",
            );
          }
          return resource;
        })
      : await repo.transition(id, input);
  if (changed) return changed;
  await get(id);
  throw new ResourceError(
    409,
    "STATUS_CONFLICT",
    "The resource is already in that condition. Refresh and try again.",
  );
}
