import { ActionForm, Field } from '@/components/ActionForm';
import { NEXT, OVERRIDE_STATUSES, STATUS_LABEL, type Status } from '@/lib/orders';
import type { Session } from '@/lib/auth';
import { orderAction } from '@/app/admin/actions';

const NEXT_LABEL: Partial<Record<Status, string>> = { pending: 'Duyệt kế hoạch', confirmed: 'Bắt đầu chạy', running: 'Hoàn thành' };
const Hidden = ({ id, op }: { id: string; op: string }) => <><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value={op} /></>;

// Đổi trạng thái trên trang đơn: bước tiếp theo, hủy, hoàn một phần, và (quản trị) đặt trạng thái bất kỳ.
export function StatusControls({ user, id, status, total }: { user: Session; id: string; status: Status; total: number }) {
  const next = NEXT[status];
  const canCancel = status === 'pending' || status === 'confirmed';
  const admin = user.role === 'admin';
  const others = OVERRIDE_STATUSES.filter(s => s !== status);
  if (!next && !canCancel && !(admin && OVERRIDE_STATUSES.includes(status))) return <p className="muted">Đơn đã kết thúc, không đổi trạng thái được nữa.</p>;
  return <div className="status-controls">
    {next && <ActionForm key={'n' + status} action={orderAction} submit={NEXT_LABEL[status]!} className="">
      <Hidden id={id} op={next} />
      <Field name="note" label={`Chuyển sang "${STATUS_LABEL[next]}". Ghi chú cho khách (không bắt buộc)`} maxLength={500} placeholder="Ví dụ: Facebook đã duyệt quảng cáo" />
    </ActionForm>}
    {canCancel && <details><summary>Hủy đơn và hoàn đủ tiền</summary>
      <ActionForm key={'c' + status} action={orderAction} submit="Hủy và hoàn tiền" className="">
        <Hidden id={id} op="cancel" /><Field name="note" label="Lý do (khách sẽ thấy)" maxLength={500} />
      </ActionForm></details>}
    {status === 'running' && admin && <details><summary>Dừng đơn và hoàn một phần</summary>
      <ActionForm key={'r' + status} action={orderAction} submit="Hoàn tiền" className="">
        <Hidden id={id} op="refund" />
        <Field name="amount" label="Số tiền hoàn" type="number" min={1} max={total} required /><Field name="note" label="Lý do (khách sẽ thấy)" required maxLength={500} />
      </ActionForm></details>}
    {admin && OVERRIDE_STATUSES.includes(status) && <details><summary>Đặt trạng thái khác (quản trị)</summary>
      <p className="muted">Dùng khi bấm nhầm hoặc cần lùi bước. Không hoàn tiền; muốn hoàn tiền hãy dùng nút Hủy hoặc Hoàn một phần. Lý do được ghi vào nhật ký và gửi cho khách.</p>
      <ActionForm key={'o' + status} action={orderAction} submit="Đổi trạng thái" className="">
        <Hidden id={id} op="override" />
        <label htmlFor={'to-' + id}>Trạng thái mới</label>
        <select id={'to-' + id} name="to" required defaultValue={others[0]}>{others.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
        <Field name="note" label="Lý do (bắt buộc)" required minLength={5} maxLength={500} />
      </ActionForm></details>}
  </div>;
}
