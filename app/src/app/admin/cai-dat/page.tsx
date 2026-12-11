import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { getImages, getSite, IMAGE_KINDS, type ImageKind } from '@/lib/admin';
import { requirePage } from '@/lib/guard';
import { activeAccount } from '@/lib/topup';
import { removeImage, savePayment, saveSite, uploadImage } from '../actions';
import { Preview } from './Preview';

const HINT: Record<ImageKind, string> = { logo: 'Cao khoảng 68 px, nền trong suốt', favicon: 'Ảnh vuông, 64×64 hoặc lớn hơn', banner: 'Ngang, khoảng 1200×700' };

export default async function Settings() {
  await requirePage('admin');
  const [site, images, pay] = await Promise.all([getSite(), getImages(), activeAccount()]);
  return <Page title="Cài đặt">
    <div className="two">
      <div>
        <ActionForm action={saveSite} submit="Lưu giao diện và liên hệ" id="site-form">
          <h2>Giao diện và liên hệ</h2>
          <Field name="appName" label="Tên ứng dụng" defaultValue={site.appName} required />
          <Field name="slogan" label="Câu giới thiệu" defaultValue={site.slogan} />
          <Field name="color" label="Màu chính (#rrggbb, để trống dùng mặc định)" defaultValue={site.color} />
          <Field name="hours" label="Giờ làm việc" defaultValue={site.hours} placeholder="8:00–21:00, thứ 2 đến thứ 7" />
          <Field name="phone" label="Điện thoại" defaultValue={site.phone} />
          <Field name="email" label="Email" type="email" defaultValue={site.email} />
          <Field name="zalo" label="Liên kết Zalo" defaultValue={site.zalo} />
          <Field name="facebook" label="Liên kết Facebook" defaultValue={site.facebook} />
          <Field name="messenger" label="Liên kết Messenger (nút chat nổi)" defaultValue={site.messenger} placeholder="https://m.me/tentrang" />
          <Field name="telegram" label="Liên kết Telegram (nút chat nổi)" defaultValue={site.telegram} placeholder="https://t.me/tenkenh" />
          <Field name="address" label="Địa chỉ" defaultValue={site.address} />
        </ActionForm>
        <Preview formId="site-form" initial={{ appName: site.appName, slogan: site.slogan, color: site.color, hours: site.hours, logo: images.logo && '/api/files/' + images.logo }} />
      </div>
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

    <h2 style={{ marginTop: 32 }}>Hình ảnh</h2>
    <div className="images">
      {(Object.keys(IMAGE_KINDS) as ImageKind[]).map(kind => <div className="panel" key={kind}>
        <h3>{IMAGE_KINDS[kind]}</h3>
        {images[kind] ? <img className={'thumb thumb-' + kind} src={'/api/files/' + images[kind]} alt={IMAGE_KINDS[kind]} /> : <p className="muted">Chưa có, đang dùng mặc định.</p>}
        <ActionForm action={uploadImage} submit={images[kind] ? 'Thay ảnh' : 'Tải ảnh lên'} className="">
          <input type="hidden" name="kind" value={kind} />
          <label htmlFor={'img-' + kind}>PNG, JPG hoặc WebP, tối đa 2 MB. {HINT[kind]}.</label>
          <input id={'img-' + kind} name="file" type="file" accept=".png,.jpg,.jpeg,.webp" required />
        </ActionForm>
        {images[kind] && <ActionForm action={removeImage} submit="Gỡ ảnh" className=""><input type="hidden" name="kind" value={kind} /></ActionForm>}
      </div>)}
    </div>
  </Page>;
}
