import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";

let pool: Pool | undefined;

function connect() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Set DATABASE_URL. See .env.example.");
  const created = new Pool({ connectionString, connectionTimeoutMillis: 10_000 });
  created.on("error", (error) => console.error("a database connection was lost:", error.message));
  attachDatabasePool(created);
  return created;
}

/** Select times with to_json(): a JavaScript date drops the microseconds that the booth compares. */
export async function rows<T extends object>(sql: string, values: unknown[] = []): Promise<T[]> {
  pool ??= connect();
  return (await pool.query<T>(sql, values)).rows;
}
