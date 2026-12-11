import { describe, it, expect, afterAll } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { close } from '@/lib/db';
import { closeRedis, redis } from '@/lib/redis';
import * as orders from '@/lib/orders';
import { FAQ, homeStats } from '@/lib/home';
import { DEFAULT_SITE } from '@/lib/admin';
import { ContactDock } from '@/components/ContactDock';
import sitemap from '@/app/sitemap';
import robots from '@/app/robots';
import { makeUser } from './helpers';
afterAll(async () => { await close(); await closeRedis(); });

describe('trang chủ', () => {
  it('số liệu chỉ đếm đơn đã hoàn thành và được lưu đệm', async () => {
    await redis().del('cache:home-stats:v1');
    const before = await homeStats();
    const staff = await makeUser(0, 'staff'), c = await makeUser(5_000_000);
    const o = await orders.createOrder(c.id, { service: 'fb-follow', amount: 1_000_000, targetUrl: 'https://facebook.com/x', note: '', idempotencyKey: crypto.randomUUID() });
    for (const to of ['confirmed', 'running', 'completed'] as const) await orders.setStatus(staff, o.id, to);
    expect(await homeStats()).toEqual(before); // còn trong bộ đệm
    await redis().del('cache:home-stats:v1');
    const after = await homeStats();
    expect(after.completed).toBe(before.completed + 1);
    expect(after.customers).toBe(before.customers + 1);
    expect(after.platforms).toBeGreaterThan(0);
  });
  it('câu hỏi thường gặp không có câu trùng', () => {
    expect(new Set(FAQ.map(f => f[0])).size).toBe(FAQ.length);
  });
});

describe('nút liên hệ nổi', () => {
  it('chỉ hiện kênh đã cài; không cài gì thì không hiện', () => {
    expect(renderToStaticMarkup(ContactDock({ site: DEFAULT_SITE }) ?? <></>)).toBe('');
    const html = renderToStaticMarkup(ContactDock({ site: { ...DEFAULT_SITE, zalo: 'https://zalo.me/1', telegram: 'https://t.me/x', phone: '0900 000 000' } })!);
    expect(html).toContain('href="https://zalo.me/1"');
    expect(html).toContain('href="https://t.me/x"');
    expect(html).toContain('href="tel:0900000000"');
    expect(html).not.toContain('Messenger');
  });
});

describe('SEO', () => {
  it('sơ đồ trang có trang từng dịch vụ; robots chặn khu vực riêng', async () => {
    const urls = (await sitemap()).map(u => u.url);
    expect(urls.some(u => u.endsWith('/dich-vu/fb-follow'))).toBe(true);
    expect(urls.some(u => u.includes('/admin'))).toBe(false);
    const r = robots();
    expect(r.sitemap).toMatch(/\/sitemap\.xml$/);
    expect((r.rules as { disallow: string[] }).disallow).toEqual(expect.arrayContaining(['/admin', '/api/', '/don-hang']));
  });
});
