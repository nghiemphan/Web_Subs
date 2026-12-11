'use server';
import { revalidatePath } from 'next/cache';
import * as admin from '@/lib/admin';
import { addNote, addOrderFile, advanceMany, assignOrder, cancelOrder, overrideStatus, partialRefund, removeOrderFile, setStatus, type Status } from '@/lib/orders';
import { run, text, type FormState } from '@/lib/form';
import { requireUser } from '@/lib/web';
import type { Session } from '@/lib/auth';

// Quyền được kiểm tra trong từng hàm ở src/lib, không dựa vào việc ẩn nút.
async function act(fn: (who: Session) => Promise<string>): Promise<FormState> {
  const who = await requireUser();
  return run(async () => { const ok = await fn(who); revalidatePath('/', 'layout'); return { ok }; });
}
const num = (f: FormData, k: string) => text(f, k).trim() === '' ? NaN : Number(text(f, k));

export async function orderAction(_: FormState, f: FormData) {
  return act(async who => {
    const id = text(f, 'id'), op = text(f, 'op'), note = text(f, 'note');
    if (op === 'cancel') await cancelOrder(who, id, note);
    else if (op === 'refund') await partialRefund(who, id, num(f, 'amount'), note);
    else if (op === 'override') await overrideStatus(who, id, text(f, 'to') as Status, note);
    else await setStatus(who, id, op as Status, note);
    return 'Đã cập nhật đơn.';
  });
}
export async function saveService(_: FormState, f: FormData) {
  return act(async who => {
    await admin.saveService(who, {
      slug: text(f, 'slug').trim(), platform: text(f, 'platform'), name: text(f, 'name'), description: text(f, 'description'),
      kind: text(f, 'kind') as 'ads' | 'unit', feePercent: num(f, 'feePercent'), minFee: num(f, 'minFee'), minBudget: num(f, 'minBudget'),
      unitPrice: num(f, 'unitPrice'), unitName: text(f, 'unitName'), active: f.get('active') === 'on'
    });
    return 'Đã lưu dịch vụ.';
  });
}
export async function deleteService(_: FormState, f: FormData) {
  return act(async who => await admin.deleteService(who, text(f, 'slug')) === 'deleted' ? 'Đã xóa.' : 'Dịch vụ đã có đơn nên chỉ được ẩn.');
}
export async function userStatus(_: FormState, f: FormData) {
  return act(async who => { await admin.setUserStatus(who, text(f, 'id'), text(f, 'status') as 'active' | 'locked'); return 'Đã cập nhật.'; });
}
export async function adjustWallet(_: FormState, f: FormData) {
  return act(async who => { await admin.adjustWallet(who, text(f, 'id'), num(f, 'amount'), text(f, 'note')); return 'Đã điều chỉnh ví.'; });
}
export async function creditTransaction(_: FormState, f: FormData) {
  return act(async who => { await admin.creditTransaction(who, text(f, 'id'), text(f, 'email')); return 'Đã cộng tiền.'; });
}
export async function savePayment(_: FormState, f: FormData) {
  return act(async who => {
    await admin.savePayment(who, { bank: text(f, 'bank'), accountNumber: text(f, 'accountNumber'), accountName: text(f, 'accountName'), prefix: text(f, 'prefix'), minTopup: num(f, 'minTopup') }, text(f, 'password'), text(f, 'code'));
    return 'Đã đổi tài khoản nhận tiền.';
  });
}
export async function saveSite(_: FormState, f: FormData) {
  return act(async who => { await admin.saveSite(who, Object.fromEntries(f) as unknown as admin.Site); return 'Đã lưu.'; });
}
export async function uploadOrderFile(_: FormState, f: FormData) {
  return act(async who => {
    const { readUpload } = await import('@/lib/files');
    await addOrderFile(who, text(f, 'id'), await readUpload(f.get('file')), text(f, 'note'));
    return 'Đã đính kèm tệp.';
  });
}
export async function deleteOrderFile(_: FormState, f: FormData) {
  return act(async who => { await removeOrderFile(who, text(f, 'id'), text(f, 'fileId')); return 'Đã gỡ tệp.'; });
}
export async function assignAction(_: FormState, f: FormData) {
  return act(async who => { await assignOrder(who, text(f, 'id'), text(f, 'staff') || null); return 'Đã cập nhật người phụ trách.'; });
}
export async function noteAction(_: FormState, f: FormData) {
  return act(async who => { await addNote(who, text(f, 'id'), text(f, 'body')); return 'Đã thêm ghi chú.'; });
}
export async function uploadImage(_: FormState, f: FormData) {
  return act(async who => {
    const { readUpload, IMAGE_TYPES } = await import('@/lib/files');
    await admin.saveImage(who, text(f, 'kind') as admin.ImageKind, await readUpload(f.get('file'), IMAGE_TYPES));
    return 'Đã lưu ảnh.';
  });
}
export async function removeImage(_: FormState, f: FormData) {
  return act(async who => { await admin.removeImage(who, text(f, 'kind') as admin.ImageKind); return 'Đã gỡ ảnh.'; });
}
export async function advanceSelected(_: FormState, f: FormData) {
  return act(async who => {
    const { done, failed } = await advanceMany(who, f.getAll('ids').map(String), text(f, 'note'));
    return [done.length ? `Đã chuyển ${done.length} đơn: ${done.join(', ')}.` : '', failed.length ? `Không chuyển được ${failed.length} đơn: ${failed.map(x => `${x.code} (${x.reason})`).join('; ')}.` : ''].filter(Boolean).join(' ');
  });
}
