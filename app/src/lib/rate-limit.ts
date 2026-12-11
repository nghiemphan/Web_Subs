import { redis } from './redis';
import { UserError } from './errors';

// Đếm theo cửa sổ cố định; INCR là nguyên tử nên yêu cầu song song không lọt.
export async function limit(key: string, max: number, windowSeconds: number) {
  const k = 'rl:' + key;
  const res = await redis().multi().incr(k).expire(k, windowSeconds, 'NX').exec();
  if (Number(res![0][1]) > max) throw new UserError('Bạn thử quá nhiều lần. Hãy đợi một lúc rồi thử lại.', 429);
}
export const reset = (key: string) => redis().del('rl:' + key);
