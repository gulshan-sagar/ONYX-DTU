import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import * as schema from "./schema";
import * as authSchema from "./auth-schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is required to initialise the database client.");
}

const client = postgres(connectionString, {
  max: 5,
  idle_timeout: 20,
  connect_timeout: 10,
  ssl: "require",
});

export const db = drizzle(client, { schema: { ...schema, ...authSchema } });
export async function verifyDatabaseConnection(): Promise<void> {
  await db.execute(sql`SELECT 1`);
}
export * from "./schema";
export * from "./auth-schema";
