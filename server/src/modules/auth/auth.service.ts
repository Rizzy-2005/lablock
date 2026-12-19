import bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";
import {
  findById,
  findForLogin,
  insertUser,
} from "../users/user.repository.js";
import type { Credentials, Registration } from "./auth.schema.js";
import type { Role } from "../../db/models/user.model.js";

const cost = 12;
function publicUser(user: {
  _id: unknown;
  name: string;
  email: string;
  role: Role;
}) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

async function createAccount(
  { name, email, password }: Registration,
  role: Role,
) {
  const passwordHash = await bcrypt.hash(password, cost);
  const user = await insertUser({ name, email, passwordHash, role });
  return user && publicUser(user);
}
export const registerMember = (input: Registration) =>
  createAccount(input, "member");
export const createAdministrator = (input: Registration) =>
  createAccount(input, "admin");

// Keep the bcrypt comparison on the unknown-email path too.
let dummyHash: Promise<string> | undefined;
export async function login({ email, password }: Credentials) {
  const user = await findForLogin(email);
  dummyHash ??= bcrypt.hash(randomBytes(32).toString("hex"), cost);
  const matches = await bcrypt.compare(
    password,
    user?.passwordHash ?? (await dummyHash),
  );
  return user && matches ? publicUser(user) : null;
}
export async function currentUser(id: string) {
  const user = await findById(id);
  return user && publicUser(user);
}
