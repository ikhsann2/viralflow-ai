import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { SCHEMA } from "./schema";

/** PostgreSQL. Dengan DATABASE_URL memakai server Postgres; tanpa itu memakai PGlite (Postgres tertanam) di folder data. */
type Row = Record<string, any>;
type Driver = { query: (sql: string, params?: any[]) => Promise<{ rows: Row[] }>; exec: (sql: string) => Promise<unknown> };

export const DATA_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.DATA_DIR || "data");
const g = globalThis as unknown as { __vfdb?: Promise<Driver> };

async function connect(): Promise<Driver> {
  let d: Driver;
  if (process.env.DATABASE_URL) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    d = { query: (s, p) => pool.query(s, p), exec: (s) => pool.query(s) };
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const lite = await PGlite.create(path.join(DATA_DIR, "postgres"));
    d = { query: (s, p) => lite.query<Row>(s, p), exec: (s) => lite.exec(s) };
  }
  await d.exec(SCHEMA);
  return d;
}

export function db() {
  if (!g.__vfdb) {
    g.__vfdb = connect();
    g.__vfdb.catch(() => { g.__vfdb = undefined; });
  }
  return g.__vfdb;
}
export async function q<T = Row>(sql: string, params: any[] = []): Promise<T[]> {
  return (await (await db()).query(sql, params)).rows as T[];
}
export async function one<T = Row>(sql: string, params: any[] = []): Promise<T | null> {
  return (await q<T>(sql, params))[0] ?? null;
}
export const newId = () => randomUUID();
export async function log(userId: string, action: string, detail = "") {
  await q("INSERT INTO audit_logs(id,user_id,action,detail) VALUES($1,$2,$3,$4)", [newId(), userId, action, detail]);
}
