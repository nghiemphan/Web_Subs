import { Redis } from 'ioredis';
let client: Redis | null = null;
export function redis() {
  if (!client) client = new Redis(process.env.REDIS_URL!, { maxRetriesPerRequest: 2 });
  return client;
}
export async function closeRedis() { await client?.quit(); client = null; }
