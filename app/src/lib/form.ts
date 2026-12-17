import { unstable_rethrow } from 'next/navigation';
import { UserError } from './errors';
export type FormState = { error?: string; ok?: string; data?: Record<string, string>; qr?: { size: number; path: string } };

// Chỉ hiện thông báo của UserError; lỗi khác ghi log và báo chung.
export async function run(fn: () => Promise<FormState | void>): Promise<FormState> {
  try { return (await fn()) || {}; }
  catch (e) {
    unstable_rethrow(e);
    if (e instanceof UserError) return { error: e.message };
    console.error(e);
    return { error: 'Hệ thống đang bận. Hãy thử lại sau ít phút.' };
  }
}
export const text = (f: FormData, k: string) => String(f.get(k) ?? '');
