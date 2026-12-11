import pg from 'pg';
// Tiền là số nguyên VND, nằm trong giới hạn an toàn của Number.
pg.types.setTypeParser(20, Number);

let pool: pg.Pool | null = null;
function getPool() {
  if (!pool) pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DB_POOL_MAX || 10), connectionTimeoutMillis: 5000, statement_timeout: 10000 });
  return pool;
}
export async function query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await getPool().query(sql, params)).rows as T[];
}
export type Tx = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;
export async function transaction<R>(fn: (q: Tx) => Promise<R>): Promise<R> {
  const client = await getPool().connect();
  try {
    await client.query('begin');
    const result = await fn(async (sql, params = []) => (await client.query(sql, params)).rows as never);
    await client.query('commit');
    return result;
  } catch (e) {
    await client.query('rollback');
    throw e;
  } finally {
    client.release();
  }
}
export async function close() { await pool?.end(); pool = null; }
