import { mkdirSync } from "node:fs";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/** The same type for both databases below, so the rest of the code does not care which one runs. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const migrationsFolder = path.join(process.cwd(), "drizzle");

/** PostgreSQL inside this process. `dir` undefined keeps it in memory (tests). */
export async function openLocal(dir?: string): Promise<Db> {
  const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([
    import("@electric-sql/pglite"),
    import("drizzle-orm/pglite"),
    import("drizzle-orm/pglite/migrator"),
  ]);
  if (dir) mkdirSync(dir, { recursive: true });
  const db = drizzle(new PGlite(dir), { schema });
  await migrate(db, { migrationsFolder });
  return db as unknown as Db;
}

export async function openRemote(url: string, runMigrations = false): Promise<Db> {
  const [{ default: postgres }, { drizzle }, { migrate }] = await Promise.all([
    import("postgres"),
    import("drizzle-orm/postgres-js"),
    import("drizzle-orm/postgres-js/migrator"),
  ]);
  // prepare: false also works with pooled addresses (Neon, Supabase).
  const db = drizzle(postgres(url, { prepare: false, max: 5, onnotice: () => {} }), { schema });
  if (runMigrations) await migrate(db, { migrationsFolder });
  return db as unknown as Db;
}

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const db = await openRemote(url);
    const { syncLegacyCollections } = await import("./seed");
    await syncLegacyCollections(db);
    const { importShowcase, importSubcategories } = await import("./showcase");
    await importSubcategories(db);
    // The host has no /public files to read: there `npm run db:setup` copies the built-in dresses.
    if (!process.env.VERCEL) await importShowcase(db);
    return db;
  }
  if (process.env.VERCEL) throw new Error("DATABASE_URL is missing. Add your PostgreSQL address to the host's settings.");
  const db = await openLocal(path.join(process.cwd(), ".data", "db"));
  const { seedIfEmpty, syncLegacyCollections } = await import("./seed");
  await seedIfEmpty(db);
  await syncLegacyCollections(db);
  const { importShowcase, importSubcategories } = await import("./showcase");
  await importSubcategories(db);
  await importShowcase(db);
  return db;
}

// Kept on globalThis so a code reload in development does not open the database twice.
const store = globalThis as unknown as { diyaDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  store.diyaDb ??= open().catch((error) => {
    store.diyaDb = undefined;
    throw error;
  });
  return store.diyaDb;
}
