import { readFile } from "node:fs/promises";
import pg from "pg";

const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connectionString) throw new Error("Set DATABASE_URL. See .env.example.");

const client = new pg.Client({ connectionString, connectionTimeoutMillis: 20_000 });
await client.connect();
try {
  await client.query(await readFile(new URL("schema.sql", import.meta.url), "utf8"));
} finally {
  await client.end();
}
