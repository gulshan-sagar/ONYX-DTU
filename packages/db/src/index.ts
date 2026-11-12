import dns from "node:dns";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import * as schema from "./schema.js";
import * as authSchema from "./auth-schema.js";

// Ensure Neon Cloud Postgres resolves reliably across campus/ISP networks that refuse cloud domain queries
if (typeof dns.lookup === "function") {
  const origLookup = dns.lookup;
  // @ts-ignore
  dns.lookup = function (hostname: string, options: any, callback: any) {
    const cb = typeof options === "function" ? options : callback;
    const opts = typeof options === "object" ? options : {};

    origLookup(hostname, opts, (err: any, address: any, family: any) => {
      if (!err && address) {
        return cb(null, address, family);
      }
      if (hostname && (hostname.includes("neon.tech") || hostname.includes("aws"))) {
        const resolver = new dns.Resolver();
        resolver.setServers(["8.8.8.8", "1.1.1.1"]);
        resolver.resolve4(hostname, (resErr, addresses) => {
          if (resErr || !addresses || addresses.length === 0) {
            return cb(err, address, family);
          }
          if (opts && opts.all) {
            return cb(null, addresses.map((a) => ({ address: a, family: 4 })));
          }
          return cb(null, addresses[0], 4);
        });
        return;
      }
      return cb(err, address, family);
    });
  };
}

const connectionString = process.env.DATABASE_URL;

// Fallback to mock url in testing/build environments if DATABASE_URL is not set
const fallbackUrl = "postgresql://mock:mock@localhost:5432/mock";

const client = postgres(connectionString || fallbackUrl, {
  max: 5,
  idle_timeout: 20,
  connect_timeout: 10,
  ssl: connectionString ? "require" : false,
});

export const db = drizzle(client, { schema: { ...schema, ...authSchema } });

export async function verifyDatabaseConnection(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required to connect to the database.");
  }
  await db.execute(sql`SELECT 1`);
}

export * from "./schema.js";
export * from "./auth-schema.js";
