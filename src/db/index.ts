import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

declare global {
  var _postgresPool: Pool | undefined;
}

function sanitizeRemoteDatabaseUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    // pg@8.20+ treats sslmode=require in connectionString as strict verify-full,
    // which rejects Supabase/Neon pooler certs. Strip sslmode and pass explicit ssl config.
    parsed.searchParams.delete('sslmode');
    parsed.searchParams.delete('uselibpqcompat');
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

function buildPoolConfig() {
  const rawDatabaseUrl = process.env['DATABASE_URL']?.trim().replace(/^['"]|['"]$/g, '');
  const max = process.env['VERCEL'] ? 5 : 10;

  if (rawDatabaseUrl) {
    const isLocal =
      /localhost|127\.0\.0\.1/i.test(rawDatabaseUrl) || /sslmode=disable/i.test(rawDatabaseUrl);
    return {
      connectionString: isLocal ? rawDatabaseUrl : sanitizeRemoteDatabaseUrl(rawDatabaseUrl),
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max,
      connectionTimeoutMillis: 15000,
    };
  }

  return {
    host: process.env['SQL_HOST'],
    port: process.env['SQL_PORT'] ? Number(process.env['SQL_PORT']) : undefined,
    user: process.env['SQL_USER'],
    password: process.env['SQL_PASSWORD'],
    database: process.env['SQL_DB_NAME'],
    max,
    connectionTimeoutMillis: 15000,
  };
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool(buildPoolConfig());

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
