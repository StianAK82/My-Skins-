import { createRequire } from "node:module";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const require = createRequire(path.join(process.cwd(), "lib/db/package.json"));
const pg = require("pg");

const url = process.env.DATABASE_URL?.trim() ?? "";
const dirs = [
  process.env.MIGRATIONS_DIR?.trim(),
  path.join(process.cwd(), "migrations"),
  path.join(process.cwd(), "lib/db/migrations"),
].filter(Boolean);

const seen = new Set();
const files = [];
for (const dir of dirs) {
  const names = (await readdir(dir).catch(() => [])).filter((name) => name.endsWith(".sql")).sort();
  for (const name of names) {
    if (seen.has(name)) continue;
    seen.add(name);
    files.push({ name, fullPath: path.join(dir, name) });
  }
}
files.sort((a, b) => a.name.localeCompare(b.name));

if (url === "" || files.length === 0) {
  console.log("migrate: nothing to do");
  process.exit(0);
}

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL_UNPOOLED?.trim() || url,
});
await client.connect();
try {
  await client.query("set lock_timeout = '60s'");
  await client.query("select pg_advisory_lock(7272741)");
  await client.query(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
  );
  const done = new Set((await client.query("select name from schema_migrations")).rows.map((row) => row.name));
  for (const file of files.filter((entry) => !done.has(entry.name))) {
    await client.query("begin");
    try {
      await client.query(await readFile(file.fullPath, "utf8"));
      await client.query("insert into schema_migrations (name) values ($1)", [file.name]);
      await client.query("commit");
      console.log(`migrate: applied ${file.name}`);
    } catch (error) {
      await client.query("rollback");
      throw error;
    }
  }
} finally {
  await client.end();
}
