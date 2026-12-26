import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;

export class DatabaseConfigurationError extends Error {
  override readonly name = "DatabaseConfigurationError";
}

export type QueryResult<T = any> = {
  rows: T[];
  rowCount: number | null;
};

export type PoolClientLike = {
  query: <T = any>(text: string, values?: unknown[]) => Promise<QueryResult<T>>;
  release: () => void;
};

export type PoolLike = {
  query: <T = any>(text: string, values?: unknown[]) => Promise<QueryResult<T>>;
  connect: () => Promise<PoolClientLike>;
};

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
const building =
  process.env.npm_lifecycle_event === "build" ||
  process.env.NEXT_PHASE === "phase-production-build";

if (published && !building && databaseUrl === "") {
  throw new DatabaseConfigurationError(
    "DATABASE_URL is not set: declare the database in cursor-app.json and publish again",
  );
}

function migrationDirs(): string[] {
  const extra = process.env.MIGRATIONS_DIR?.trim();
  return [extra, path.join(process.cwd(), "migrations"), path.join(process.cwd(), "lib/db/migrations")].filter(
    (dir): dir is string => Boolean(dir),
  );
}

async function listMigrationFiles(): Promise<Array<{ name: string; fullPath: string }>> {
  const seen = new Set<string>();
  const files: Array<{ name: string; fullPath: string }> = [];
  for (const dir of migrationDirs()) {
    const names = (await readdir(dir).catch(() => [])).filter((name) => name.endsWith(".sql")).sort();
    for (const name of names) {
      if (seen.has(name)) continue;
      seen.add(name);
      files.push({ name, fullPath: path.join(dir, name) });
    }
  }
  return files.sort((a, b) => a.name.localeCompare(b.name));
}

async function applySqlMigrations(exec: (sqlText: string) => Promise<void>, query: PoolLike["query"]) {
  await exec(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
  );
  const done = new Set((await query<{ name: string }>("select name from schema_migrations")).rows.map((row) => row.name));
  for (const file of await listMigrationFiles()) {
    if (done.has(file.name)) continue;
    const sqlText = await readFile(file.fullPath, "utf8");
    await exec("begin");
    try {
      await exec(sqlText);
      await query("insert into schema_migrations (name) values ($1)", [file.name]);
      await exec("commit");
    } catch (error) {
      await exec("rollback").catch(() => undefined);
      throw error;
    }
  }
}

function wrapPgPool(pool: pg.Pool): PoolLike {
  return {
    async query<T>(text: string, values?: unknown[]) {
      const result = await pool.query(text, values);
      return { rows: result.rows as T[], rowCount: result.rowCount };
    },
    async connect() {
      const client = await pool.connect();
      return {
        async query<T>(text: string, values?: unknown[]) {
          const result = await client.query(text, values);
          return { rows: result.rows as T[], rowCount: result.rowCount };
        },
        release() {
          client.release();
        },
      };
    },
  };
}

function wrapPglite(lite: PGlite): PoolLike {
  let chain = Promise.resolve();
  const run = async <T>(text: string, values?: unknown[]): Promise<QueryResult<T>> => {
    const result = await lite.query<T>(text, values);
    return { rows: result.rows, rowCount: result.affectedRows ?? result.rows.length };
  };
  const enqueue = <T>(fn: () => Promise<T>): Promise<T> => {
    const next = chain.then(fn, fn);
    chain = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };
  return {
    query: (text, values) => enqueue(() => run(text, values)),
    async connect() {
      return {
        query: (text, values) => enqueue(() => run(text, values)),
        release() {},
      };
    },
  };
}

async function startPglite(): Promise<PGlite> {
  const useMemory =
    process.env.NODE_ENV === "production" ||
    process.env.NODE_ENV === "test" ||
    process.env.PGLITE_MEMORY === "1";
  const lite = new PGlite(useMemory ? undefined : ".pglite");
  const pool = wrapPglite(lite);
  await applySqlMigrations(async (sqlText) => {
    await lite.exec(sqlText);
  }, pool.query);
  return lite;
}

const cache = globalThis as unknown as {
  mySkinsPool?: pg.Pool;
  mySkinsPglite?: Promise<PGlite>;
  mySkinsReady?: Promise<void>;
};

let drizzleDb: ReturnType<typeof drizzlePg> | ReturnType<typeof drizzlePglite>;
let poolImpl: PoolLike;

if (databaseUrl !== "") {
  cache.mySkinsPool ??= new Pool({ connectionString: databaseUrl, max: 5 });
  poolImpl = wrapPgPool(cache.mySkinsPool);
  drizzleDb = drizzlePg(cache.mySkinsPool, { schema });
  cache.mySkinsReady ??= (async () => {
    const client = await cache.mySkinsPool!.connect();
    try {
      await applySqlMigrations(
        async (sqlText) => {
          await client.query(sqlText);
        },
        async (text, values) => {
          const result = await client.query(text, values);
          return { rows: result.rows, rowCount: result.rowCount };
        },
      );
    } finally {
      client.release();
    }
  })();
} else {
  cache.mySkinsPglite ??= startPglite();
  const lite = await cache.mySkinsPglite;
  poolImpl = wrapPglite(lite);
  drizzleDb = drizzlePglite(lite, { schema });
}

export async function ensureDatabaseReady(): Promise<void> {
  if (cache.mySkinsReady) await cache.mySkinsReady;
  if (cache.mySkinsPglite) await cache.mySkinsPglite;
}

export const pool: PoolLike = {
  query: (text, values) => poolImpl.query(text, values),
  connect: () => poolImpl.connect(),
};

export const db = drizzleDb as ReturnType<typeof drizzlePg>;
export * from "./schema";
