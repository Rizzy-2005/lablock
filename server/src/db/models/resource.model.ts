import { Schema, model } from "mongoose";
import { categories, statuses } from "../../shared/resource.js";

const requiredText = { type: String, trim: true, required: true } as const;
const specification = new Schema(
  { label: requiredText, value: requiredText },
  { _id: false },
);
const schema = new Schema(
  {
    name: requiredText,
    allocationRevision: { type: Number, default: 0, select: false },
    normalisedName: { ...requiredText, unique: true },
    category: { ...requiredText, enum: categories },
    description: requiredText,
    location: requiredText,
    specifications: [specification],
    operationalStatus: {
      type: String,
      enum: statuses,
      required: true,
      default: "operational",
    },
    maintenanceReason: { type: String, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);
export const ResourceModel = model("Resource", schema);
