import Link from 'next/link';
import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { query } from '@/lib/db';
import { money } from '@/lib/pricing';
import { activeAccount, qrUrl } from '@/lib/topup';
import { requireUser } from '@/lib/web';
import { topup } from '../actions';

export default async function Topup({ searchParams }: { searchParams: Promise<{ ma?: string }> }) {
  const user = await requireUser();
  const { ma } = await searchParams;
  const account = await activeAccount();
  const [{ balance }] = await query<{ balance: number }>('select balance from wallets where user_id=$1', [user.id]);
  const [current] = ma ? await query<{ code: string; amount: number; status: string }>('select code, amount, status from topups where code=$1 and user_id=$2', [ma, user.id]) : [];
  return <Page title="Nạp tiền">
    <p className="lead">Số dư: <strong>{money(balance)}</strong></p>
    {!account ? <p className="notice">Chức năng nạp tiền đang tạm ngưng.</p> : <div className="two">
      <ActionForm action={topup} submit="Tạo mã chuyển khoản">
        <Field name="amount" label={`Số tiền (tối thiểu ${money(account.minTopup)})`} type="number" min={account.minTopup} step={1000} required />
      </ActionForm>
      {current && <div className="panel">
        {current.status === 'paid' ? <p className="okmsg">Đã nhận tiền cho mã {current.code}.</p> : <>
          <h2>Chuyển khoản</h2>
          <img className="qr" src={qrUrl(account, current.amount, current.code)} alt="Mã QR chuyển khoản" />
          <p>{account.bank}, số <strong>{account.accountNumber}</strong>, {account.accountName}</p>
          <p>Số tiền <strong>{money(current.amount)}</strong></p>
          <p>Nội dung <strong>{current.code}</strong> (ghi đúng để được cộng tự động)</p>
          <p className="row"><Link className="btn ghost small" href={'/nap-tien?ma=' + current.code}>Kiểm tra lại</Link></p>
        </>}
      </div>}
    </div>}
  </Page>;
}
