import Link from 'next/link';
import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { allServices, platforms } from '@/lib/admin';
import { requirePage } from '@/lib/guard';
import { money } from '@/lib/pricing';
import { deleteService, saveService } from '../actions';

export default async function Services({ searchParams }: { searchParams: Promise<{ sua?: string }> }) {
  const user = await requirePage('admin');
  const { sua } = await searchParams;
  const [services, plats] = await Promise.all([allServices(user), platforms()]);
  const s = services.find(x => x.slug === sua);
  return <Page title="Dịch vụ và giá">
    <ActionForm key={s?.slug || 'new'} action={saveService} submit={s ? 'Lưu thay đổi' : 'Thêm dịch vụ'}>
      <h2>{s ? 'Sửa: ' + s.name : 'Thêm dịch vụ'}</h2>
      <Field name="slug" label="Mã (chữ thường, số, gạch ngang)" defaultValue={s?.slug} readOnly={!!s} required />
      <label htmlFor="platform">Nền tảng</label>
      <select id="platform" name="platform" defaultValue={s?.platform}>{plats.map(p => <option key={p.slug} value={p.slug}>{p.name}</option>)}</select>
      <Field name="name" label="Tên dịch vụ" defaultValue={s?.name} required />
      <Field name="description" label="Mô tả" defaultValue={s?.description} />
      <label htmlFor="kind">Cách tính giá</label>
      <select id="kind" name="kind" defaultValue={s?.kind || 'ads'}><option value="ads">Quảng cáo: ngân sách + phí</option><option value="unit">Giá theo đơn vị</option></select>
      <p className="muted" style={{ marginTop: 10 }}>Quảng cáo dùng ba ô đầu; giá theo đơn vị dùng hai ô sau.</p>
      <Field name="feePercent" label="Phí dịch vụ (%)" type="number" step="0.01" defaultValue={s?.feePercent ?? ''} />
      <Field name="minFee" label="Phí tối thiểu (₫)" type="number" defaultValue={s?.minFee ?? ''} />
      <Field name="minBudget" label="Ngân sách tối thiểu (₫)" type="number" defaultValue={s?.minBudget ?? ''} />
      <Field name="unitPrice" label="Giá một đơn vị (₫)" type="number" defaultValue={s?.unitPrice ?? ''} />
      <Field name="unitName" label="Tên đơn vị (bài, video, tháng)" defaultValue={s?.unitName ?? ''} />
      <label className="row"><input type="checkbox" name="active" defaultChecked={s ? s.active : true} style={{ width: 'auto' }} /> Đang bán</label>
      {s && <Link href="/admin/dich-vu">Thôi sửa</Link>}
    </ActionForm>
    <div className="scroll" style={{ marginTop: 24 }}><table className="stack"><thead><tr><th>Dịch vụ</th><th>Giá</th><th>Trạng thái</th><th></th></tr></thead><tbody>
      {services.map(x => <tr key={x.slug}>
        <td><strong>{x.name}</strong><div className="muted">{x.platformName}</div></td>
        <td>{x.kind === 'ads' ? `${x.feePercent}%, tối thiểu ${money(x.minFee!)}` : `${money(x.unitPrice!)} / ${x.unitName}`}</td>
        <td>{x.active ? 'Đang bán' : 'Đang ẩn'}</td>
        <td><Link className="btn ghost small" href={'/admin/dich-vu?sua=' + x.slug}>Sửa</Link>
          <details><summary>Xóa</summary><ActionForm action={deleteService} submit="Xác nhận xóa" className=""><input type="hidden" name="slug" value={x.slug} /></ActionForm></details></td>
      </tr>)}
    </tbody></table></div>
  </Page>;
}
