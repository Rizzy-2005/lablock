import * as repo from "./resource.repository.js";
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

export async function changeStatus(id: string, input: StatusChange) {
  // The conditional write prevents two simultaneous confirmations of the same transition.
  const changed = await repo.transition(id, input);
  if (changed) return changed;
  await get(id);
  throw new ResourceError(
    409,
    "STATUS_CONFLICT",
    "The resource is already in that condition. Refresh and try again.",
  );
}
