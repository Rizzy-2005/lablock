// Browser-safe contract shared by the API and resource forms.
import { z } from "zod";

export const categories = [
  "GPU Workstation",
  "Workstation",
  "Embedded Device",
  "Testing Device",
  "Laboratory Equipment",
  "Meeting Room",
  "Other",
] as const;
export const statuses = ["operational", "maintenance"] as const;
export const maxSpecifications = 16;
const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "This field is required.")
    .max(max, "Use at most " + max + " characters.");
export const metadata = z.strictObject({
  name: text(100),
  category: z.enum(categories),
  description: text(1500),
  location: text(120),
  specifications: z
    .array(z.strictObject({ label: text(50), value: text(200) }))
    .max(maxSpecifications),
});
export const statusChange = z.discriminatedUnion("operationalStatus", [
  z.strictObject({
    operationalStatus: z.literal("maintenance"),
    maintenanceReason: text(400),
  }),
  z.strictObject({ operationalStatus: z.literal("operational") }),
]);
export const filters = z.strictObject({
  search: z.string().trim().max(120).optional(),
  category: z.enum(categories).optional(),
  status: z.enum(statuses).optional(),
});
export type Metadata = z.infer<typeof metadata>;
export type StatusChange = z.infer<typeof statusChange>;
export type Filters = z.infer<typeof filters>;
export type Resource = Metadata & {
  id: string;
  operationalStatus: (typeof statuses)[number];
  maintenanceReason: string | null;
  createdAt: string;
  updatedAt: string;
};
