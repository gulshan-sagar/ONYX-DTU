#!/usr/bin/env node
/**
 * Offline schema drift & migration safety checker for CI.
 * Requires NO database connection or secrets.
 *
 * Verifies:
 *  1. Every .sql migration in packages/db/drizzle/ is registered in meta/_journal.json
 *     with sequential idx values and strictly increasing timestamps.
 *  2. Every pgTable() and pgEnum() declared in src/schema.ts and src/auth-schema.ts
 *     has a matching CREATE TABLE / CREATE TYPE statement across drizzle/*.sql.
 *  3. Every migration from idx >= 9 onward follows lock-safety & expand-contract policy:
 *     - CREATE [UNIQUE] INDEX CONCURRENTLY must NOT run inside BEGIN/COMMIT or use SET LOCAL.
 *     - Non-concurrent migrations must set lock_timeout and statement_timeout.
 *     - Destructive/locking DDL (DROP TABLE/COLUMN, ALTER COLUMN ... TYPE, SET NOT NULL)
 *       requires an explicit `-- expand-contract: approved` marker.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbRoot = path.resolve(__dirname, "..");
const drizzleDir = path.join(dbRoot, "drizzle");
const journalPath = path.join(drizzleDir, "meta", "_journal.json");
const schemaFiles = [
  path.join(dbRoot, "src", "schema.ts"),
  path.join(dbRoot, "src", "auth-schema.ts"),
];

const POLICY_START_IDX = 9;
const errors = [];
const warnings = [];

function fail(msg) {
  errors.push(msg);
}

// 1. Validate _journal.json vs *.sql files
if (!fs.existsSync(journalPath)) {
  console.error(`FAIL: Missing journal file at ${journalPath}`);
  process.exit(1);
}

const journal = JSON.parse(fs.readFileSync(journalPath, "utf8"));
const entries = Array.isArray(journal.entries) ? journal.entries : [];
const sqlFiles = fs
  .readdirSync(drizzleDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();
const sqlTags = new Set(sqlFiles.map((f) => f.replace(/\.sql$/, "")));
const journalTags = new Set();

let prevWhen = -1;
for (let i = 0; i < entries.length; i += 1) {
  const entry = entries[i];
  if (entry.idx !== i) {
    fail(`Journal idx mismatch at position ${i}: expected idx=${i}, found idx=${entry.idx} (${entry.tag}).`);
  }
  if (typeof entry.when !== "number" || entry.when <= prevWhen) {
    fail(`Journal timestamp must strictly increase: entry ${entry.idx} (${entry.tag}) has when=${entry.when} <= ${prevWhen}.`);
  }
  prevWhen = entry.when;

  if (typeof entry.tag !== "string" || !sqlTags.has(entry.tag)) {
    fail(`Journal entry ${entry.idx} references missing SQL file "${entry.tag}.sql".`);
  }
  if (journalTags.has(entry.tag)) {
    fail(`Duplicate journal tag "${entry.tag}".`);
  }
  journalTags.add(entry.tag);
}

for (const file of sqlFiles) {
  const tag = file.replace(/\.sql$/, "");
  if (!journalTags.has(tag)) {
    fail(`Orphan migration SQL file "${file}" is not listed in meta/_journal.json.`);
  }
}

// 2. Verify every pgTable and pgEnum declared in TS exists in SQL migrations
const schemaTables = new Set();
const schemaEnums = new Set();

for (const file of schemaFiles) {
  const content = fs.readFileSync(file, "utf8");
  for (const m of content.matchAll(/pgTable\(\s*["']([^"']+)["']/g)) {
    schemaTables.add(m[1]);
  }
  for (const m of content.matchAll(/pgEnum\(\s*["']([^"']+)["']/g)) {
    schemaEnums.add(m[1]);
  }
}

const sqlTables = new Set();
const sqlEnums = new Set();

for (const file of sqlFiles) {
  const raw = fs.readFileSync(path.join(drizzleDir, file), "utf8");
  const withoutComments = raw
    .replace(/--.*$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "");

  for (const m of withoutComments.matchAll(
    /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"?public"?\.)?"?([a-zA-Z0-9_]+)"?/gi,
  )) {
    sqlTables.add(m[1]);
  }
  for (const m of withoutComments.matchAll(
    /CREATE\s+TYPE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"?public"?\.)?"?([a-zA-Z0-9_]+)"?/gi,
  )) {
    sqlEnums.add(m[1]);
  }
}

for (const table of [...schemaTables].sort()) {
  if (!sqlTables.has(table)) {
    fail(`Schema drift: table "${table}" is declared in TS schema but missing CREATE TABLE in drizzle/*.sql.`);
  }
}

for (const enumName of [...schemaEnums].sort()) {
  if (!sqlEnums.has(enumName)) {
    fail(`Schema drift: enum "${enumName}" is declared in TS schema but missing CREATE TYPE in drizzle/*.sql.`);
  }
}

// 3. Enforce lock-safety, CONCURRENTLY rules, and expand-contract policy on migrations >= POLICY_START_IDX
const DESTRUCTIVE_PATTERNS = [
  { regex: /\bDROP\s+TABLE\b/i, label: "DROP TABLE" },
  { regex: /\bDROP\s+COLUMN\b/i, label: "DROP COLUMN" },
  { regex: /\bALTER\s+COLUMN\b[\s\S]{0,80}\bTYPE\b/i, label: "ALTER COLUMN ... TYPE" },
  { regex: /\bSET\s+NOT\s+NULL\b/i, label: "SET NOT NULL" },
];

for (const entry of entries) {
  if (entry.idx < POLICY_START_IDX) continue;
  const filePath = path.join(drizzleDir, `${entry.tag}.sql`);
  if (!fs.existsSync(filePath)) continue;

  const raw = fs.readFileSync(filePath, "utf8");
  const sqlOnly = raw
    .replace(/--.*$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "");

  const hasConcurrentIndex = /\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+CONCURRENTLY\b/i.test(sqlOnly);
  const hasExplicitTx = /\b(BEGIN|START\s+TRANSACTION|COMMIT)\s*;/i.test(sqlOnly);
  const hasSetLocal = /\bSET\s+LOCAL\b/i.test(sqlOnly);
  const hasLockTimeout = /\block_timeout\s*=/i.test(sqlOnly);
  const hasStatementTimeout = /\bstatement_timeout\s*=/i.test(sqlOnly);
  const expandContractApproved = /--\s*expand-contract:\s*approved/i.test(raw);

  if (hasConcurrentIndex) {
    if (hasExplicitTx) {
      fail(`${entry.tag}.sql: CREATE INDEX CONCURRENTLY cannot run inside BEGIN/COMMIT transaction blocks.`);
    }
    if (hasSetLocal) {
      fail(`${entry.tag}.sql: CREATE INDEX CONCURRENTLY cannot use SET LOCAL (use session-level SET lock_timeout outside a transaction).`);
    }
    if (!hasLockTimeout) {
      warnings.push(`${entry.tag}.sql: consider setting session-level SET lock_timeout = '5s'; before CREATE INDEX CONCURRENTLY.`);
    }
  } else {
    if (!hasLockTimeout) {
      fail(`${entry.tag}.sql: missing lock_timeout guard (add: SET LOCAL lock_timeout = '5s';).`);
    }
    if (!hasStatementTimeout) {
      fail(`${entry.tag}.sql: missing statement_timeout guard (add: SET LOCAL statement_timeout = '30s';).`);
    }
  }

  for (const rule of DESTRUCTIVE_PATTERNS) {
    if (rule.regex.test(sqlOnly) && !expandContractApproved) {
      fail(
        `${entry.tag}.sql: detected "${rule.label}" without "-- expand-contract: approved" marker. Follow packages/db/MIGRATIONS.md expand-and-contract workflow.`,
      );
    }
  }
}

// Report
for (const w of warnings) {
  console.warn(`WARN: ${w}`);
}

if (errors.length > 0) {
  console.error(`\nSchema drift / migration safety check FAILED (${errors.length} issue(s)):`);
  for (const e of errors) {
    console.error(`  - ${e}`);
  }
  process.exit(1);
}

console.log(
  `OK: ${sqlFiles.length} migration(s) synced with _journal.json; ${schemaTables.size} table(s) & ${schemaEnums.size} enum(s) covered; safety policy passed (idx >= ${POLICY_START_IDX}).`,
);
