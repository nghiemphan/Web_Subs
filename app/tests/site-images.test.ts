import { describe, it, expect, afterAll } from 'vitest';
import { close, query } from '@/lib/db';
import * as admin from '@/lib/admin';
import { readFile } from '@/lib/orders';
import { makeUser } from './helpers';
afterAll(async () => { await query(`delete from site_settings where key='images'`); await close(); });

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const png = { name: 'logo.png', data: PNG, mime: 'image/png' };

describe('ảnh giao diện', () => {
  it('quản trị tải logo, thay, gỡ; ai cũng xem được ảnh công khai', async () => {
    const a = await makeUser(0, 'admin');
    await admin.saveImage(a, 'logo', png);
    const first = (await admin.getImages()).logo!;
    expect((await readFile(null, first))?.mime).toBe('image/png');
    await admin.saveImage(a, 'banner', png);
    await admin.saveImage(a, 'logo', png);
    const imgs = await admin.getImages();
    expect(imgs.logo).not.toBe(first);
    expect(imgs.banner).toBeDefined();
    await admin.removeImage(a, 'logo');
    expect(await admin.getImages()).toEqual({ banner: imgs.banner });
    expect((await query(`select 1 from audit_logs where action like 'site.image%'`)).length).toBeGreaterThanOrEqual(4);
  });
  it('từ chối người không phải quản trị, loại ảnh lạ, tệp không phải ảnh, ảnh quá 2 MB', async () => {
    const a = await makeUser(0, 'admin'), s = await makeUser(0, 'staff');
    await expect(admin.saveImage(s, 'logo', png)).rejects.toThrow();
    await expect(admin.saveImage(a, 'evil' as admin.ImageKind, png)).rejects.toThrow('Loại ảnh');
    await expect(admin.saveImage(a, 'logo', { name: 'a.pdf', data: Buffer.from('%PDF-'), mime: 'application/pdf' })).rejects.toThrow('PNG');
    await expect(admin.saveImage(a, 'logo', { ...png, data: Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]) })).rejects.toThrow('2 MB');
  });
});
