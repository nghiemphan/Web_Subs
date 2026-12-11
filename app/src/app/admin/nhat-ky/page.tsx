import Link from 'next/link';
import { Page } from '@/components/Page';
import { auditLog } from '@/lib/admin';
import { requirePage } from '@/lib/guard';

export default async function Audit({ searchParams }: { searchParams: Promise<{ trang?: string }> }) {
  const user = await requirePage('admin');
  const page = Number((await searchParams).trang) || 1;
  const rows = await auditLog(user, page);
  return <Page title="Nhật ký quản trị">
    <div className="scroll"><table className="stack"><thead><tr><th>Lúc</th><th>Người làm</th><th>Việc</th><th>Đối tượng</th></tr></thead><tbody>
      {rows.map(r => <tr key={r.id}><td>{r.createdAt.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</td><td>{r.email}</td><td>{r.action}</td><td>{r.target}</td></tr>)}
    </tbody></table></div>
    {rows.length === 30 && <Link href={'/admin/nhat-ky?trang=' + (page + 1)}>Trang sau</Link>}
  </Page>;
}
