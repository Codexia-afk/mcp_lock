export interface SqlStatement {
  bind(...values: unknown[]): SqlStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
  run(): Promise<{ meta?: { changes?: number } }>;
}

export interface SqlDb {
  prepare(query: string): SqlStatement;
}

let testDbOverride: SqlDb | null = null;

/** Registers an in-memory SQL adapter for unit tests outside workerd. */
export function setDbForTests(db: SqlDb | null): void {
  testDbOverride = db;
}

/** Resolves the active Cloudflare D1 binding (`env.DB`) or registered test adapter. */
export async function getDb(): Promise<SqlDb> {
  if (testDbOverride) {
    return testDbOverride;
  }
  const cfWorkersModule = "cloudflare:workers";
  const { env } = (await import(/* webpackIgnore: true */ /* @vite-ignore */ cfWorkersModule)) as {
    env?: { DB?: SqlDb };
  };
  if (!env?.DB) {
    throw new Error("Cloudflare D1 binding env.DB is not configured");
  }
  return env.DB;
}

function normalizeParams(params: unknown[]): unknown[] {
  return params.map((value) => (value === undefined ? null : value));
}

function bindStatement(db: SqlDb, sql: string, params: unknown[]): SqlStatement {
  const stmt = db.prepare(sql);
  return params.length > 0 ? stmt.bind(...normalizeParams(params)) : stmt;
}

/** Executes a SQL query and returns the first row or null. */
export async function queryOne<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T | null> {
  const db = await getDb();
  const row = await bindStatement(db, sql, params).first<T>();
  return row ?? null;
}

/** Executes a SQL query and returns all matching rows. */
export async function queryAll<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T[]> {
  const db = await getDb();
  const result = await bindStatement(db, sql, params).all<T>();
  return result.results ?? [];
}

/** Executes a mutating SQL statement and returns the number of affected rows. */
export async function execute(sql: string, ...params: unknown[]): Promise<number> {
  const db = await getDb();
  const result = await bindStatement(db, sql, params).run();
  return result.meta?.changes ?? 0;
}
