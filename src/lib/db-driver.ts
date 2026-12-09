import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

export type SqlParam = string | number | boolean | null;

export interface DbClient {
  dialect: "postgres" | "sqlite";
  all<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T[]>;
  get<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T | undefined>;
  run(sql: string, params?: SqlParam[]): Promise<void>;
  exec(sql: string): Promise<void>;
}

const globalForDriver = globalThis as unknown as {
  __sojournPgPool?: Pool;
  __sojournSqliteDb?: {
    exec: (sql: string) => void;
    prepare: (sql: string) => {
      all: (...args: unknown[]) => unknown[];
      get: (...args: unknown[]) => unknown;
      run: (...args: unknown[]) => void;
    };
  };
};

export function getPostgresConnectionString(): string {
  return (
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    process.env.POSTGRES_PRISMA_URL?.trim() ||
    ""
  );
}

/**
 * Converts SQLite `?` placeholders into PostgreSQL `$1, $2, ...` placeholders
 * while leaving `?` inside single-quoted string literals untouched.
 */
function toPgPlaceholders(sql: string): string {
  let idx = 0;
  let out = "";
  let inSingleQuote = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        out += "''";
        i++;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === "?" && !inSingleQuote) {
      idx++;
      out += `$${idx}`;
    } else {
      out += ch;
    }
  }
  return out;
}

function normalizeRow<T>(row: unknown): T {
  if (!row || typeof row !== "object") return row as T;
  return { ...(row as Record<string, unknown>) } as T;
}

function getSqliteInstance() {
  if (!globalForDriver.__sojournSqliteDb) {
    const configured = process.env.SOJOURN_DB_PATH || "./data/sojourn.db";
    const dbPath = path.isAbsolute(configured)
      ? configured
      : path.join(process.cwd(), configured);
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });

    // Dynamic require prevents Next.js/Vercel webpack bundling errors on node:sqlite
    const dynamicRequire = eval("require") as NodeRequire;
    const { DatabaseSync } = dynamicRequire("node:sqlite") as {
      DatabaseSync: new (p: string) => {
        exec: (sql: string) => void;
        prepare: (sql: string) => {
          all: (...args: unknown[]) => unknown[];
          get: (...args: unknown[]) => unknown;
          run: (...args: unknown[]) => void;
        };
      };
    };

    const db = new DatabaseSync(dbPath);
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA foreign_keys = ON;");
    globalForDriver.__sojournSqliteDb = db;
  }
  return globalForDriver.__sojournSqliteDb;
}

function getPgPool(connStr: string): Pool {
  if (!globalForDriver.__sojournPgPool) {
    const isLocal =
      connStr.includes("localhost") || connStr.includes("127.0.0.1");
    globalForDriver.__sojournPgPool = new Pool({
      connectionString: connStr,
      max: 8,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
  }
  return globalForDriver.__sojournPgPool;
}

export function createDbClient(): DbClient {
  const pgUrl = getPostgresConnectionString();

  if (pgUrl) {
    const pool = getPgPool(pgUrl);
    return {
      dialect: "postgres",
      async all<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T[]> {
        const res = await pool.query(toPgPlaceholders(sql), params);
        return res.rows.map((r) => normalizeRow<T>(r));
      },
      async get<T = Record<string, unknown>>(
        sql: string,
        params: SqlParam[] = [],
      ): Promise<T | undefined> {
        const res = await pool.query(toPgPlaceholders(sql), params);
        return res.rows[0] ? normalizeRow<T>(res.rows[0]) : undefined;
      },
      async run(sql: string, params: SqlParam[] = []): Promise<void> {
        await pool.query(toPgPlaceholders(sql), params);
      },
      async exec(sql: string): Promise<void> {
        await pool.query(sql);
      },
    };
  }

  const sqlite = getSqliteInstance();
  return {
    dialect: "sqlite",
    async all<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T[]> {
      const rows = sqlite.prepare(sql).all(...params);
      return rows.map((r) => normalizeRow<T>(r));
    },
    async get<T = Record<string, unknown>>(
      sql: string,
      params: SqlParam[] = [],
    ): Promise<T | undefined> {
      const row = sqlite.prepare(sql).get(...params);
      return row ? normalizeRow<T>(row) : undefined;
    },
    async run(sql: string, params: SqlParam[] = []): Promise<void> {
      sqlite.prepare(sql).run(...params);
    },
    async exec(sql: string): Promise<void> {
      sqlite.exec(sql);
    },
  };
}
