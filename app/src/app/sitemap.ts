import type { MetadataRoute } from 'next';
import { catalog } from '@/lib/catalog';
import { appUrl } from '@/lib/mail';

export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const services = await catalog().catch(() => []);
  const pages = ['/', '/bang-gia', '/cong-cu', '/dang-ky', '/dieu-khoan', '/chinh-sach-bao-mat'];
  return [
    ...pages.map(p => ({ url: appUrl(p), changeFrequency: 'weekly' as const, priority: p === '/' ? 1 : 0.6 })),
    ...services.map(s => ({ url: appUrl('/dich-vu/' + s.slug), changeFrequency: 'weekly' as const, priority: 0.8 })),
  ];
}
