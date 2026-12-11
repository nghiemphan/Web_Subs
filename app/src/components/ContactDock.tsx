import type { Site } from '@/lib/admin';

// Nút liên hệ nổi ở góc màn hình (Zalo, Messenger, Telegram, gọi điện). Chỉ hiện kênh đã cài đặt.
export function ContactDock({ site }: { site: Site }) {
  const tel = site.phone.replace(/[^\d+]/g, '');
  const items = [
    site.zalo && { href: site.zalo, label: 'Chat Zalo', short: 'Zalo', cls: 'zalo' },
    site.messenger && { href: site.messenger, label: 'Chat Messenger', short: 'Mess', cls: 'mess' },
    site.telegram && { href: site.telegram, label: 'Chat Telegram', short: 'Tele', cls: 'tele' },
    tel && { href: 'tel:' + tel, label: 'Gọi ' + site.phone, short: 'Gọi', cls: 'call' },
  ].filter(Boolean) as { href: string; label: string; short: string; cls: string }[];
  if (!items.length) return null;
  return <nav className="dock" aria-label="Liên hệ nhanh">
    {items.map(i => <a key={i.cls} className={'dock-' + i.cls} href={i.href} target={i.href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" aria-label={i.label} title={i.label}>{i.short}</a>)}
  </nav>;
}
