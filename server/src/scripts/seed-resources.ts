import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { findAdministrator } from "../modules/users/user.repository.js";
import { insert } from "../modules/resources/resource.repository.js";
import { metadata, type Metadata } from "../shared/resource.js";

const examples: [
  string,
  string,
  Metadata["category"],
  string,
  string,
  Record<string, string>,
  string?,
][] = [
  [
    "01",
    "Atlas GPU 04",
    "GPU Workstation",
    "AI Lab · A101",
    "For model training and computer vision experiments.",
    {
      GPU: "NVIDIA RTX 4090",
      VRAM: "24 GB",
      RAM: "128 GB",
      Storage: "2 TB NVMe",
    },
  ],
  [
    "02",
    "Atlas GPU 05",
    "GPU Workstation",
    "AI Lab · A102",
    "For large datasets and 3D rendering.",
    { GPU: "NVIDIA RTX A6000", VRAM: "48 GB", RAM: "256 GB" },
    "Cooling fan replacement and thermal testing.",
  ],
  [
    "03",
    "Compute Station 06",
    "Workstation",
    "Computing Lab · B204",
    "Linux workstation for development and simulation.",
    { CPU: "AMD Ryzen 9 7950X", RAM: "64 GB", OS: "Ubuntu 24.04" },
  ],
  [
    "04",
    "Jetson Nano",
    "Embedded Device",
    "Robotics Lab · C110",
    "Edge inference development kit with camera module.",
    { Memory: "4 GB", GPU: "128 CUDA cores", Camera: "IMX219" },
  ],
  [
    "05",
    "Raspberry Pi 5",
    "Embedded Device",
    "Robotics Lab · C112",
    "Single-board computer with active cooling and GPIO breakout.",
    { RAM: "8 GB", CPU: "Quad-core Cortex-A76", Storage: "64 GB microSD" },
  ],
  [
    "06",
    "Pixel 8",
    "Testing Device",
    "Mobile Lab · B206",
    "Physical Android handset for compatibility and accessibility testing.",
    { Display: "6.2 inch OLED", Storage: "128 GB", RAM: "8 GB" },
  ],
  [
    "07",
    "Rigol DS1054Z",
    "Laboratory Equipment",
    "Electronics Lab · C105",
    "Digital oscilloscope with four passive probes.",
    { Bandwidth: "50 MHz", Channels: "4", "Sample rate": "1 GSa/s" },
  ],
  [
    "08",
    "Orchid Room",
    "Meeting Room",
    "Research Centre · R201",
    "Team room with video conferencing and whiteboard.",
    { Seats: "8", Display: "65 inch", Inputs: "HDMI, USB-C" },
  ],
];

const uri = process.env.MONGODB_URI?.trim();
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
if (!uri || !email) {
  console.error(
    "Provide MONGODB_URI and ADMIN_EMAIL for an existing administrator.",
  );
  process.exitCode = 1;
} else {
  try {
    await connectDatabase(uri);
    const admin = await findAdministrator(email);
    if (!admin) {
      console.error("Administrator not found. No resources created.");
      process.exitCode = 1;
    } else {
      let created = 0;
      for (const [
        suffix,
        name,
        category,
        location,
        description,
        details,
        reason,
      ] of examples) {
        const data = metadata.parse({
          name,
          category,
          location,
          description,
          specifications: Object.entries(details).map(([label, value]) => ({
            label,
            value,
          })),
        });
        try {
          // Fixed seed IDs survive edits to the name. Inserts never replace existing documents.
          await insert(data, String(admin._id), {
            id: "6c61626c6f636b00000000" + suffix,
            reason,
          });
          created++;
        } catch (error) {
          if (!(
            error instanceof Error &&
            "code" in error &&
            error.code === 11000
          ))
            throw error;
        }
      }
      console.log(
        "Created",
        created,
        "resources. Skipped",
        examples.length - created,
        "existing entries.",
      );
    }
  } catch {
    console.error("Seeding failed. Check configuration and database access.");
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}
