import { Schema, model, type InferSchemaType } from "mongoose";

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ["member", "admin"],
      required: true,
      default: "member",
    },
  },
  { timestamps: true },
);

export type Role = InferSchemaType<typeof userSchema>["role"];
export const User = model("User", userSchema);
