import type { MetadataRoute } from 'next';
import { appUrl } from '@/lib/mail';

export const dynamic = 'force-dynamic';
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/tai-khoan', '/don-hang', '/nap-tien', '/ho-tro', '/dat-don', '/xac-minh', '/dat-lai-mat-khau'] },
    sitemap: appUrl('/sitemap.xml'),
  };
}
