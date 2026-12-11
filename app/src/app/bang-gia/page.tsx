import Link from 'next/link';
import { Page } from '@/components/Page';
import { catalog, levelRule, levels, platformsOf } from '@/lib/catalog';
import { query } from '@/lib/db';
import { priceLabel } from '@/lib/pricing';
import { currentUser } from '@/lib/web';

type Params = { 'nen-tang'?: string; 'cap'?: string };

export default async function Prices({ searchParams }: { searchParams: Promise<Params> }) {
  const [params, services, tiers, user] = await Promise.all([searchParams, catalog(), levels(), currentUser().catch(() => null)]);
  const platforms = platformsOf(services);
  const platform = platforms.some(p => p.slug === params['nen-tang']) ? params['nen-tang']! : '';
  const mine = user && (await query<{ id: string }>('select level_id id from users where id=$1', [user.id]))[0]?.id;
  const tier = tiers.find(l => l.id === params.cap) ?? tiers.find(l => l.id === mine) ?? tiers[0];
  const off = tier?.discountPercent ?? 0;
  const href = (p: string, c: string) => {
    const q = new URLSearchParams();
    if (p) q.set('nen-tang', p);
    if (c && c !== (mine ?? tiers[0]?.id)) q.set('cap', c);
    const s = q.toString();
    return '/bang-gia' + (s ? '?' + s : '');
  };
  const shown = services.filter(s => !platform || s.platform === platform);

  return (
    <Page title="Bảng giá">
      <p className="notice">Ngân sách quảng cáo trả cho nền tảng và không được giảm; ưu đãi cấp bậc chỉ áp dụng cho phí dịch vụ.</p>
      {tiers.length > 1 && <>
        <p><strong>Xem giá theo cấp bậc</strong>{mine && <span className="muted"> (cấp của bạn: {tiers.find(l => l.id === mine)?.name})</span>}</p>
        <nav className="chips" aria-label="Cấp bậc">
          {tiers.map(l => <Link key={l.id} href={href(platform, l.id)} aria-current={l.id === tier?.id ? 'true' : undefined}>{l.name}{l.discountPercent ? ` (−${l.discountPercent}%)` : ''}</Link>)}
        </nav>
      </>}
      <nav className="chips" aria-label="Lọc theo nền tảng">
        <Link href={href('', tier?.id ?? '')} aria-current={!platform ? 'true' : undefined}>Tất cả</Link>
        {platforms.map(p => <Link key={p.slug} href={href(p.slug, tier?.id ?? '')} aria-current={p.slug === platform ? 'true' : undefined}>{p.name}</Link>)}
      </nav>
      <div className="scroll"><table className="stack"><thead><tr><th>Dịch vụ</th><th>Nền tảng</th><th>Giá{off ? ` (cấp ${tier!.name})` : ''}</th><th></th></tr></thead><tbody>
        {shown.map(s => <tr key={s.id}>
          <td><strong><Link href={'/dich-vu/' + s.slug}>{s.name}</Link></strong><div className="muted">{s.description}</div></td>
          <td>{s.platformName}</td>
          <td>{priceLabel(s, off)}</td>
          <td><Link className="btn small" href={'/dat-don?dv=' + s.slug}>Đặt</Link></td>
        </tr>)}
        {!shown.length && <tr><td colSpan={4} className="muted">Chưa có dịch vụ nào.</td></tr>}
      </tbody></table></div>

      <h2 style={{ marginTop: 40 }}>Cấp bậc khách hàng</h2>
      <div className="scroll"><table><thead><tr><th>Cấp bậc</th><th>Điều kiện</th><th>Giảm phí dịch vụ</th></tr></thead><tbody>
        {tiers.map(l => <tr key={l.id}><td>{l.name}</td><td>{levelRule(l)}</td><td>{l.discountPercent}%</td></tr>)}
      </tbody></table></div>
    </Page>
  );
}
