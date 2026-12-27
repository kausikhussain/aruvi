import fs from "node:fs";
import path from "node:path";

function resolveTargetDbPath() {
  return process.env.ARUVI_DB_PATH?.trim() || path.join(process.cwd(), ".tmp", "db", "aruvi.sqlite");
}

function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "1") {
    console.error("Blocked: database bootstrap requires non-production NODE_ENV or ALLOW_DEMO_SEED=1.");
    process.exit(1);
  }

  const sqlite = process.getBuiltinModule?.("node:sqlite");
  if (!sqlite?.DatabaseSync) {
    console.error("Built-in node:sqlite requires Node 22.5+.");
    process.exit(1);
  }

  const target = resolveTargetDbPath();
  fs.mkdirSync(path.dirname(target), { recursive: true });

  const migrationsDir = path.join(process.cwd(), "lib", "db", "migrations");
  const sqlFiles = fs
    .readdirSync(migrationsDir)
    .filter((f) => /^\d+_.+\.sql$/.test(f))
    .sort();

  const db = new sqlite.DatabaseSync(target);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );`
  );

  const existing = new Set(
    db
      .prepare("SELECT version FROM schema_migrations")
      .all()
      .map((r) => Number(r.version))
  );

  const applied = [];
  for (const file of sqlFiles) {
    const versionMatch = /^(\d+)_(.+)\.sql$/.exec(file);
    if (!versionMatch) continue;
    const version = Number(versionMatch[1]);
    const name = `${versionMatch[1]}_${versionMatch[2]}`;
    if (existing.has(version)) continue;

    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    db.exec("BEGIN IMMEDIATE;");
    try {
      db.exec(sql);
      db.prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)").run(
        version,
        name,
        new Date().toISOString()
      );
      db.exec("COMMIT;");
      applied.push(name);
    } catch (err) {
      db.exec("ROLLBACK;");
      throw err;
    }
  }

  console.log(
    `SQLite schema ready at ${target} (newly applied: ${applied.length ? applied.join(", ") : "up-to-date"}).`
  );
  db.close();
}

main();
