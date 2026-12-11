import { describe, it, expect, afterAll } from 'vitest';
import { query, close } from '@/lib/db';
import { closeRedis } from '@/lib/redis';
import { catalog, clearCatalogCache, levelRule, levels, platformsOf } from '@/lib/catalog';
import { deleteService, saveService } from '@/lib/admin';
import { makeUser } from './helpers';
afterAll(async () => { await close(); await closeRedis(); });

describe('danh mục', () => {
  it('đọc từ cơ sở dữ liệu và bỏ dịch vụ đang ẩn', async () => {
    expect((await catalog()).length).toBe(26);
    await query(`update services set active=false where slug='fb-follow'`); await clearCatalogCache();
    const list = await catalog();
    await query(`update services set active=true where slug='fb-follow'`); await clearCatalogCache();
    expect(list.length).toBe(25);
    expect(list.some(s => s.slug === 'fb-follow')).toBe(false);
  });

  it('lưu đệm: sửa thẳng trong cơ sở dữ liệu chưa hiện ngay, xóa đệm thì hiện', async () => {
    await clearCatalogCache();
    const before = await catalog();
    await query(`update services set name='Tên tạm' where slug='fb-follow'`);
    expect((await catalog()).find(s => s.slug === 'fb-follow')!.name).toBe(before.find(s => s.slug === 'fb-follow')!.name);
    await clearCatalogCache();
    expect((await catalog()).find(s => s.slug === 'fb-follow')!.name).toBe('Tên tạm');
    await query(`update services set name=$1 where slug='fb-follow'`, [before.find(s => s.slug === 'fb-follow')!.name]); await clearCatalogCache();
  });

  it('quản trị lưu hoặc xóa dịch vụ thì bảng giá cập nhật ngay', async () => {
    const admin = await makeUser(0, 'admin');
    await catalog();
    await saveService(admin, { slug: 'test-cache', platform: 'facebook', name: 'Dịch vụ thử', description: '', kind: 'unit', unitPrice: 1000, unitName: 'lượt', active: true });
    expect((await catalog()).some(s => s.slug === 'test-cache')).toBe(true);
    await deleteService(admin, 'test-cache');
    expect((await catalog()).some(s => s.slug === 'test-cache')).toBe(false);
  });

  it('nền tảng theo thứ tự danh mục, không trùng', async () => {
    const list = platformsOf(await catalog());
    expect(new Set(list.map(p => p.slug)).size).toBe(list.length);
    expect(list.length).toBeGreaterThan(1);
  });

  it('cấp bậc xếp theo tổng chi', async () => {
    const l = await levels();
    expect(l.map(x => x.id)).toEqual(['member', 'ctv', 'agency']);
    expect(levelRule(l[0])).toBe('Mặc định khi đăng ký');
    expect(levelRule(l[1])).toContain('5.000.000');
  });
});
