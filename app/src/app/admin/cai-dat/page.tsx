import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { getSite } from '@/lib/admin';
import { requirePage } from '@/lib/guard';
import { activeAccount } from '@/lib/topup';
import { savePayment, saveSite } from '../actions';

export default async function Settings() {
  await requirePage('admin');
  const [site, pay] = await Promise.all([getSite(), activeAccount()]);
  return <Page title="Cài đặt">
    <div className="two">
      <ActionForm action={saveSite} submit="Lưu giao diện và liên hệ">
        <h2>Giao diện và liên hệ</h2>
        <Field name="appName" label="Tên ứng dụng" defaultValue={site.appName} required />
        <Field name="slogan" label="Câu giới thiệu" defaultValue={site.slogan} />
        <Field name="color" label="Màu chính (#rrggbb, để trống dùng mặc định)" defaultValue={site.color} />
        <Field name="phone" label="Điện thoại" defaultValue={site.phone} />
        <Field name="email" label="Email" type="email" defaultValue={site.email} />
        <Field name="zalo" label="Liên kết Zalo" defaultValue={site.zalo} />
        <Field name="facebook" label="Liên kết Facebook" defaultValue={site.facebook} />
        <Field name="address" label="Địa chỉ" defaultValue={site.address} />
      </ActionForm>
      <ActionForm action={savePayment} submit="Đổi tài khoản nhận tiền">
        <h2>Nhận thanh toán</h2>
        <Field name="bank" label="Ngân hàng" defaultValue={pay?.bank} required />
        <Field name="accountNumber" label="Số tài khoản" defaultValue={pay?.accountNumber} inputMode="numeric" required />
        <Field name="accountName" label="Tên chủ tài khoản" defaultValue={pay?.accountName} required />
        <Field name="prefix" label="Tiền tố mã chuyển khoản" defaultValue={pay?.prefix || 'LT'} required />
        <Field name="minTopup" label="Nạp tối thiểu (₫)" type="number" defaultValue={pay?.minTopup || 50000} required />
        <Field name="password" label="Mật khẩu của bạn" type="password" autoComplete="current-password" required />
        <Field name="code" label="Mã 6 số mới" inputMode="numeric" required />
      </ActionForm>
    </div>
  </Page>;
}
