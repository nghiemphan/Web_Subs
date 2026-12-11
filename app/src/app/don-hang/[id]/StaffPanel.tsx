import { ActionForm } from '@/components/ActionForm';
import { listStaff, staffInfo } from '@/lib/orders';
import type { Session } from '@/lib/auth';
import { assignAction, noteAction } from '../../admin/actions';

const time = (d: Date) => d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

// Phần chỉ nhân viên thấy trên trang đơn: người phụ trách và ghi chú nội bộ.
export async function StaffPanel({ user, orderId }: { user: Session; orderId: string }) {
  const [info, staff] = await Promise.all([staffInfo(user, orderId), user.role === 'admin' ? listStaff(user) : Promise.resolve([])]);
  return <section className="panel" style={{ marginTop: 24 }} aria-label="Nội bộ">
    <h2>Nội bộ <span className="muted" style={{ fontSize: '.9rem' }}>(khách không thấy)</span></h2>
    <p>Phụ trách: <strong>{info.assignee ?? 'chưa giao'}</strong></p>
    <div className="row">
      {user.role === 'admin'
        ? <ActionForm action={assignAction} submit="Giao đơn" className="row">
            <input type="hidden" name="id" value={orderId} />
            <label htmlFor="staff" className="sr-only">Giao cho</label>
            <select id="staff" name="staff" defaultValue={info.assignedTo ?? ''}><option value="">Chưa giao</option>{staff.map(s => <option key={s.id} value={s.id}>{s.email}</option>)}</select>
          </ActionForm>
        : info.assignedTo === user.id
          ? <ActionForm action={assignAction} submit="Trả lại đơn" className=""><input type="hidden" name="id" value={orderId} /><input type="hidden" name="staff" value="" /></ActionForm>
          : !info.assignedTo && <ActionForm action={assignAction} submit="Nhận đơn" className=""><input type="hidden" name="id" value={orderId} /><input type="hidden" name="staff" value={user.id} /></ActionForm>}
    </div>
    <h3 style={{ marginTop: 16 }}>Ghi chú</h3>
    {!info.notes.length && <p className="muted">Chưa có ghi chú.</p>}
    <ul style={{ listStyle: 'none' }}>{info.notes.map(n => <li key={n.id} style={{ marginBottom: 8 }}><span className="muted">{n.author}, {time(n.createdAt)}:</span> <span style={{ whiteSpace: 'pre-wrap' }}>{n.body}</span></li>)}</ul>
    <ActionForm action={noteAction} submit="Thêm ghi chú" className="">
      <input type="hidden" name="id" value={orderId} />
      <label htmlFor="note-body">Ghi chú mới</label><textarea id="note-body" name="body" rows={3} maxLength={2000} required />
    </ActionForm>
  </section>;
}
