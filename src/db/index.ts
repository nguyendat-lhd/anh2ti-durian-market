import path from "path";
import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

function resolveDatabaseUrl(): string {
  const envUrl = process.env.DATABASE_URL?.trim();
  if (envUrl && (envUrl.startsWith("libsql://") || envUrl.startsWith("https://"))) {
    return envUrl;
  }
  const sqliteFilePath = path.join(process.cwd(), "data", "durian.sqlite");
  return `file:${sqliteFilePath}`;
}

let _client: Client | null = null;
let _db: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function getLibsqlClient(): Client {
  if (!_client) {
    _client = createClient({
      url: resolveDatabaseUrl(),
      authToken: process.env.DATABASE_AUTH_TOKEN,
    });
  }
  return _client;
}

export function getDb() {
  if (!_db) {
    _db = drizzle(getLibsqlClient(), { schema });
  }
  return _db;
}

