import Link from 'next/link';
import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { API_LEVEL, listKeys } from '@/lib/api';
import { query } from '@/lib/db';
import { appUrl } from '@/lib/mail';
import { requireUser } from '@/lib/web';
import { createApiKey, revokeApiKey } from '../../actions';

const time = (d: Date | null) => d ? d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : 'chưa dùng';

export default async function ApiKeys() {
  const user = await requireUser();
  const [{ level }] = await query<{ level: string }>('select level_id level from users where id=$1', [user.id]);
  if (user.role !== 'customer' || level !== API_LEVEL) return <Page title="API cho đại lý">
    <p>API dành cho khách cấp <strong>Đại lý</strong>. Xem điều kiện ở <Link href="/bang-gia">bảng giá</Link> hoặc <Link href="/ho-tro">liên hệ hỗ trợ</Link>.</p>
  </Page>;
  const keys = await listKeys(user.id);
  const base = appUrl('/api/v1');
  return <Page title="API cho đại lý">
    <div className="two">
      <div>
        <h2>Khóa đang dùng</h2>
        {!keys.length && <p className="muted">Chưa có khóa.</p>}
        {keys.map(k => <article className="order" key={k.id}><header><h3>{k.name}</h3><code>{k.prefix}…</code></header>
          <p className="muted">Tạo {time(k.createdAt)}, dùng lần cuối {time(k.lastUsedAt)}</p>
          <ActionForm action={revokeApiKey} submit="Thu hồi" className=""><input type="hidden" name="id" value={k.id} /></ActionForm>
        </article>)}
      </div>
      <ActionForm action={createApiKey} submit="Tạo khóa mới">
        <h2>Tạo khóa</h2>
        <Field name="name" label="Tên gợi nhớ (ví dụ: web bán lẻ)" maxLength={60} />
      </ActionForm>
    </div>
    <h2 style={{ marginTop: 32 }}>Cách dùng</h2>
    <p>Gửi khóa trong header <code>Authorization: Bearer lt_…</code>. Tối đa 60 yêu cầu mỗi phút cho mỗi khóa. Tiền tính theo VND, trừ vào ví của bạn với ưu đãi cấp Đại lý.</p>
    <div className="scroll"><table><thead><tr><th>Yêu cầu</th><th>Ý nghĩa</th></tr></thead><tbody>
      <tr><td><code>GET {base}/services</code></td><td>Danh sách dịch vụ và giá của bạn</td></tr>
      <tr><td><code>GET {base}/balance</code></td><td>Số dư ví</td></tr>
      <tr><td><code>POST {base}/orders</code></td><td>Đặt đơn. JSON: <code>service</code>, <code>amount</code>, <code>url</code>, <code>note</code>, <code>idempotency_key</code> (UUID; gửi lại cùng giá trị khi thử lại sẽ không tạo đơn trùng)</td></tr>
      <tr><td><code>GET {base}/orders?status=running&amp;page=1</code></td><td>Danh sách đơn, 20 đơn mỗi trang</td></tr>
      <tr><td><code>GET {base}/orders/DH1001</code></td><td>Chi tiết, tiến độ và báo cáo của một đơn</td></tr>
    </tbody></table></div>
    <pre className="code">{`curl -X POST ${base}/orders \\
  -H "Authorization: Bearer lt_..." -H "Content-Type: application/json" \\
  -d '{"service":"fb-follow","amount":1000000,"url":"https://facebook.com/shop","idempotency_key":"6f1c..."}'`}</pre>
    <p className="muted">Lỗi trả về dạng <code>{'{"error": "..."}'}</code> với mã HTTP 400, 401, 403, 404, 413 hoặc 429.</p>
  </Page>;
}
