export const policy = {
  timeZone: "Asia/Kolkata",
  offsetMinutes: 330,
  slotMinutes: 60,
  minHours: 1,
  maxHours: 5,
  horizonDays: 7,
  maintenanceStart: 8,
  maintenanceEnd: 10,
} as const;

export const hour = policy.slotMinutes * 60_000;
export const day = 24 * hour;
export type Clock = () => Date;
