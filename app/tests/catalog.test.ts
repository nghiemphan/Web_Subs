import { describe, it, expect, afterAll } from 'vitest';
import { query, close } from '@/lib/db';
import { catalog } from '@/lib/catalog';
afterAll(close);
describe('danh mục', () => {
  it('đọc từ cơ sở dữ liệu và bỏ dịch vụ đang ẩn', async () => {
    expect((await catalog()).length).toBe(26);
    await query(`update services set active=false where slug='fb-follow'`);
    const list = await catalog();
    await query(`update services set active=true where slug='fb-follow'`);
    expect(list.length).toBe(25);
    expect(list.some(s => s.slug === 'fb-follow')).toBe(false);
  });
});
