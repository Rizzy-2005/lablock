import { z } from "zod";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Enter a valid email address."));
const password = z
  .string()
  .min(1, "Enter your password.")
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Password must fit within 72 UTF-8 bytes.",
  );
export const loginSchema = z.strictObject({ email, password });
export const registerSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1, "Enter your name.")
    .max(80, "Use at most 80 characters for your name."),
  email,
  password: password.refine(
    (value) => Array.from(value).length >= 12 && value.trim().length > 0,
    "Use at least 12 characters for your password.",
  ),
});
export type Credentials = z.infer<typeof loginSchema>;
export type Registration = z.infer<typeof registerSchema>;
