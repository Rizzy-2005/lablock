import { User, type Role } from "../../db/models/user.model.js";

export function findAdministrator(email: string) {
  return User.findOne({ email, role: "admin" }).select("_id").exec();
}

export function findForLogin(email: string) {
  return User.findOne({ email }).select("+passwordHash").exec();
}

export function findById(id: string) {
  return User.findById(id).exec();
}

export async function insertUser(input: {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
}) {
  await User.init();
  try {
    return await User.create(input);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === 11000)
      return null;
    throw error;
  }
}
