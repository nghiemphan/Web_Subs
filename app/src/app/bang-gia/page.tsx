import Link from 'next/link';
import { Page } from '@/components/Page';
import { catalog } from '@/lib/catalog';
import { money } from '@/lib/pricing';

export default async function Prices() {
  const services = await catalog();
  return (
    <Page title="Bảng giá">
      <div className="scroll"><table className="stack"><thead><tr><th>Dịch vụ</th><th>Nền tảng</th><th>Giá</th><th></th></tr></thead><tbody>
        {services.map(s => <tr key={s.id}>
          <td><strong>{s.name}</strong><div className="muted">{s.description}</div></td>
          <td>{s.platformName}</td>
          <td>{s.kind === 'ads' ? `Ngân sách + phí ${s.feePercent}% (tối thiểu ${money(s.minFee!)})` : `${money(s.unitPrice!)} / ${s.unitName}`}</td>
          <td><Link className="btn small" href={'/dat-don?dv=' + s.slug}>Đặt</Link></td>
        </tr>)}
      </tbody></table></div>
    </Page>
  );
}
