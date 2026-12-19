import mongoose from "mongoose";

export function databaseReady() {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected;
}

export async function connectDatabase(uri: string | undefined) {
  if (!uri) {
    console.warn("MongoDB is not configured. Readiness will return 503.");
    return;
  }
  mongoose.connection.on("error", () =>
    console.error("MongoDB connection error."),
  );
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
