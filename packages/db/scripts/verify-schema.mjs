#!/usr/bin/env node
/**
 * Live Postgres / Neon branch schema parity verifier & optional dry-run runner.
 * Never prints DATABASE_URL or secret values.
 *
 * Usage:
 *   DATABASE_URL=... node scripts/verify-schema.mjs
 *   node scripts/verify-schema.mjs --url-env=NEON_BRANCH_DATABASE_URL
 *   node scripts/verify-schema.mjs --dry-run=drizzle/0010_notifications_sync.sql
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import postgres from "postgres";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(dbRoot, "..", "..");

// Load root .env if present (does not override already-exported env vars)
const rootEnv = path.join(repoRoot, ".env");
if (fs.existsSync(rootEnv)) {
  config({ path: rootEnv, quiet: true });
}

const args = process.argv.slice(2);
const urlEnvArg = args.find((a) => a.startsWith("--url-env="));
const dryRunArg = args.find((a) => a.startsWith("--dry-run="));
const urlEnvName = urlEnvArg ? urlEnvArg.split("=")[1] : "DATABASE_URL";
const connectionUrl = process.env[urlEnvName];

if (!connectionUrl) {
  console.error(`FAIL: Environment variable "${urlEnvName}" is not set.`);
  process.exit(1);
}

// Parse declared tables, columns, and enums from TS schema files
function parseSchemaDefinitions() {
  const files = [
    path.join(dbRoot, "src", "schema.ts"),
    path.join(dbRoot, "src", "auth-schema.ts"),
  ];
  const tables = new Map();
  const enums = new Set();

  for (const file of files) {
    const src = fs.readFileSync(file, "utf8");
    for (const m of src.matchAll(/pgEnum\(\s*["']([^"']+)["']/g)) {
      enums.add(m[1]);
    }

    // Walk each pgTable("name", { ... }) block using brace matching
    const tableRe = /pgTable\(\s*["']([^"']+)["']\s*,\s*\{/g;
    let match;
    while ((match = tableRe.exec(src)) !== null) {
      const tableName = match[1];
      let depth = 1;
      let idx = match.index + match[0].length;
      while (idx < src.length && depth > 0) {
        const ch = src[idx];
        if (ch === "{") depth += 1;
        else if (ch === "}") depth -= 1;
        idx += 1;
      }
      const body = src.slice(match.index + match[0].length, idx - 1);
      const cols = new Set();
      // Match Drizzle column builders: uuid("col"), varchar("col", ...), text("col"), enumFn("col"), etc.
      for (const cm of body.matchAll(/:\s*[a-zA-Z0-9_]+\(\s*["']([^"']+)["']/g)) {
        cols.add(cm[1]);
      }
      tables.set(tableName, cols);
    }
  }
  return { tables, enums };
}

const { tables: expectedTables, enums: expectedEnums } = parseSchemaDefinitions();
const sql = postgres(connectionUrl, { max: 1 });

try {
  // Optional transactional rollback dry-run for a migration file
  if (dryRunArg) {
    const relFile = dryRunArg.split("=")[1];
    const migPath = path.resolve(dbRoot, relFile);
    if (!fs.existsSync(migPath)) {
      console.error(`FAIL: Dry-run migration file not found: ${relFile}`);
      process.exit(1);
    }
    const migSql = fs.readFileSync(migPath, "utf8");
    const sqlNoComments = migSql
      .replace(/--.*$/gm, "")
      .replace(/\/\*[\s\S]*?\*\//g, "");

    if (/\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+CONCURRENTLY\b/i.test(sqlNoComments)) {
      console.error(
        `INFO: "${relFile}" uses CREATE INDEX CONCURRENTLY and cannot run inside a BEGIN/ROLLBACK dry-run transaction. Apply it directly against a Neon branch first.`,
      );
      process.exit(1);
    }

    let rolledBack = false;
    try {
      await sql.begin(async (tx) => {
        await tx.unsafe(migSql);
        throw new Error("__ONYX_DRY_RUN_ROLLBACK__");
      });
    } catch (err) {
      if (err instanceof Error && err.message === "__ONYX_DRY_RUN_ROLLBACK__") {
        rolledBack = true;
      } else {
        throw err;
      }
    }
    console.log(
      `OK: Dry-run of "${relFile}" succeeded and rolled back cleanly (${rolledBack ? "zero persistent changes" : "unexpected"}).`,
    );
  }

  // Compare live tables, columns, and enums
  const liveTableRows = await sql`
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
    ORDER BY table_name, ordinal_position
  `;
  const liveTables = new Map();
  for (const row of liveTableRows) {
    if (!liveTables.has(row.table_name)) liveTables.set(row.table_name, new Set());
    liveTables.get(row.table_name).add(row.column_name);
  }

  const liveEnumRows = await sql`
    SELECT typname
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typtype = 'e'
  `;
  const liveEnums = new Set(liveEnumRows.map((r) => r.typname));

  const issues = [];
  for (const [table, cols] of [...expectedTables.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (!liveTables.has(table)) {
      issues.push(`Missing live table: ${table}`);
      continue;
    }
    const liveCols = liveTables.get(table);
    for (const col of [...cols].sort()) {
      if (!liveCols.has(col)) {
        issues.push(`Missing live column: ${table}.${col}`);
      }
    }
  }
  for (const en of [...expectedEnums].sort()) {
    if (!liveEnums.has(en)) {
      issues.push(`Missing live enum: ${en}`);
    }
  }

  if (issues.length > 0) {
    console.error(`\nFAIL: Live schema drift detected (${issues.length} issue(s)):`);
    for (const i of issues) console.error(`  - ${i}`);
    process.exitCode = 1;
  } else {
    console.log(
      `OK: Live schema parity verified via ${urlEnvName} (${expectedTables.size} tables, ${[...expectedTables.values()].reduce((acc, s) => acc + s.size, 0)} columns, ${expectedEnums.size} enums).`,
    );
  }
} finally {
  await sql.end();
}
