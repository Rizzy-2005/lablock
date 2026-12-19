import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { registerSchema } from "../modules/auth/auth.schema.js";
import { createAdministrator } from "../modules/auth/auth.service.js";

const {
  ADMIN_NAME: name,
  ADMIN_EMAIL: email,
  ADMIN_PASSWORD: password,
  MONGODB_URI: uri,
} = process.env;
const input = registerSchema.safeParse({ name, email, password });
if (!input.success || !uri?.trim()) {
  console.error(
    "Supply MONGODB_URI and valid ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD.",
  );
  process.exitCode = 1;
} else {
  try {
    await connectDatabase(uri);
    if (await createAdministrator(input.data))
      console.log("Administrator created.");
    else {
      console.error("Email already registered. Existing account unchanged.");
      process.exitCode = 1;
    }
  } catch {
    console.error(
      "Administrator creation failed. Check database configuration.",
    );
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}
