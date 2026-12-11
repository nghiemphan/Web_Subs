import { UserError } from '@/lib/errors';
import { handleTransaction, verifySignature } from '@/lib/topup';

export async function POST(req: Request) {
  try {
    if (Number(req.headers.get('content-length') || 0) > 20000) throw new UserError('Quá lớn.', 413);
    const body = await req.text();
    if (body.length > 20000) throw new UserError('Quá lớn.', 413);
    verifySignature({ body, timestamp: req.headers.get('x-sepay-timestamp') || '', signature: req.headers.get('x-sepay-signature') || '' });
    let event;
    try { event = JSON.parse(body); } catch { throw new UserError('Dữ liệu giao dịch không hợp lệ.'); }
    await handleTransaction(event);
    return Response.json({ success: true });
  } catch (e) {
    const status = e instanceof UserError ? e.status : 500;
    if (status === 500) console.error(e);
    return Response.json({ success: false }, { status });
  }
}
