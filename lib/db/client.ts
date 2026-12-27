import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { DB_MIGRATIONS } from "./migrations";

interface SqliteBuiltinModule {
  DatabaseSync: new (path: string) => DatabaseSync;
}

let cachedDb: DatabaseSync | null = null;
let cachedPath: string | null = null;

export function resolveDbPath(): string {
  const override = process.env.ARUVI_DB_PATH?.trim();
  if (override) return override;
  if (process.env.VERCEL || process.env.VERCEL_ENV || process.env.NOW_REGION) {
    return path.join(os.tmpdir(), "aruvi-db", "aruvi.sqlite");
  }
  return path.join(/*turbopackIgnore: true*/ process.cwd(), ".tmp", "db", "aruvi.sqlite");
}

function loadSqliteConstructor(): SqliteBuiltinModule["DatabaseSync"] {
  const mod = (
    process as NodeJS.Process & {
      getBuiltinModule?: (id: string) => unknown;
    }
  ).getBuiltinModule?.("node:sqlite") as SqliteBuiltinModule | undefined;

  if (!mod?.DatabaseSync) {
    throw new Error("Node.js built-in node:sqlite (DatabaseSync) requires Node 22.5+.");
  }
  return mod.DatabaseSync;
}

export function applyMigrations(db: DatabaseSync): number[] {
  db.exec("PRAGMA foreign_keys = ON;");
  try {
    db.exec("PRAGMA journal_mode = WAL;");
  } catch {
    // Ephemeral filesystems may omit WAL support
  }
  db.exec("PRAGMA busy_timeout = 5000;");

  db.exec(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );`
  );

  const existingRows = db
    .prepare("SELECT version FROM schema_migrations")
    .all() as { version: number }[];
  const appliedSet = new Set(existingRows.map((r) => r.version));
  const newlyApplied: number[] = [];

  for (const migration of DB_MIGRATIONS) {
    if (appliedSet.has(migration.version)) continue;
    db.exec("BEGIN IMMEDIATE;");
    try {
      db.exec(migration.sql);
      db.prepare(
        "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)"
      ).run(migration.version, migration.name, new Date().toISOString());
      db.exec("COMMIT;");
      newlyApplied.push(migration.version);
    } catch (err) {
      db.exec("ROLLBACK;");
      throw err;
    }
  }

  return newlyApplied;
}

export function getDb(): DatabaseSync {
  const targetPath = resolveDbPath();
  if (cachedDb && cachedPath === targetPath) {
    return cachedDb;
  }

  if (cachedDb) {
    try {
      cachedDb.close();
    } catch {
      // ignore close errors
    }
    cachedDb = null;
    cachedPath = null;
  }

  if (targetPath !== ":memory:") {
    fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(targetPath), { recursive: true });
  }

  const DatabaseCtor = loadSqliteConstructor();
  const db = new DatabaseCtor(targetPath);
  applyMigrations(db);
  cachedDb = db;
  cachedPath = targetPath;
  return db;
}

export function runInTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE;");
  try {
    const out = fn(db);
    db.exec("COMMIT;");
    return out;
  } catch (err) {
    try {
      db.exec("ROLLBACK;");
    } catch {
      // ignore rollback errors
    }
    throw err;
  }
}

export function closeDb(): void {
  if (cachedDb) {
    try {
      cachedDb.close();
    } catch {
      // ignore
    }
    cachedDb = null;
    cachedPath = null;
  }
}
