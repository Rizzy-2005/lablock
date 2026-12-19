import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const path = fileURLToPath(new URL("../../.env", import.meta.url));
if (existsSync(path)) process.loadEnvFile(path);
if (process.argv.includes("--production")) process.env.NODE_ENV = "production";

const result = z
  .object({
    SESSION_SECRET: z
      .string()
      .trim()
      .min(32)
      .refine((value) => new Set(value).size >= 12),
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    MONGODB_URI: z
      .string()
      .trim()
      .regex(/^mongodb(?:\+srv)?:\/\/\S+$/)
      .or(z.literal(""))
      .optional(),
  })
  .refine(
    (config) => config.NODE_ENV !== "production" || !!config.MONGODB_URI,
    {
      path: ["MONGODB_URI"],
      message: "MongoDB is required in production.",
    },
  )
  .safeParse(process.env);

if (!result.success) {
  const fields = result.error.issues.map((issue) => issue.path.join("."));
  throw new Error("Invalid server configuration for " + fields.join(", "));
}
export const env = result.data;
