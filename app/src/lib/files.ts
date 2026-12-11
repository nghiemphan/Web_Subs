import { createHash } from 'node:crypto';
import type { Tx } from './db';
import { UserError } from './errors';

export const MAX_FILE_BYTES = 5 * 1024 * 1024;

// Nhận diện loại tệp bằng vài byte đầu, không tin phần mở rộng hay loại trình duyệt gửi lên.
const SIGNATURES: { mime: string; ext: string[]; test: (b: Buffer) => boolean }[] = [
  { mime: 'application/pdf', ext: ['pdf'], test: b => b.subarray(0, 5).toString('latin1') === '%PDF-' },
  { mime: 'image/png', ext: ['png'], test: b => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: 'image/jpeg', ext: ['jpg', 'jpeg'], test: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/webp', ext: ['webp'], test: b => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
  { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ext: ['xlsx'], test: b => b[0] === 0x50 && b[1] === 0x4b },
  { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ext: ['docx'], test: b => b[0] === 0x50 && b[1] === 0x4b },
  { mime: 'text/csv', ext: ['csv'], test: b => isText(b) },
];
function isText(b: Buffer) {
  try { new TextDecoder('utf-8', { fatal: true }).decode(b.subarray(0, 4096)); } catch { return false; }
  return !b.subarray(0, 4096).includes(0);
}
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export function detect(name: string, data: Buffer, allowed?: string[]) {
  const ext = name.toLowerCase().split('.').pop() ?? '';
  const match = SIGNATURES.find(s => s.ext.includes(ext) && s.test(data));
  if (!match || (allowed && !allowed.includes(match.mime))) throw new UserError('Loại tệp không được nhận.');
  return match.mime;
}
// Tên tệp chỉ giữ ký tự an toàn để đặt vào header tải về.
export const safeName = (name: string) => name.normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim().slice(-120) || 'tep';

export async function readUpload(file: FormDataEntryValue | null, allowed?: string[]) {
  if (!file || typeof file === 'string' || file.size === 0) throw new UserError('Chọn tệp để tải lên.');
  if (file.size > MAX_FILE_BYTES) throw new UserError('Tệp tối đa 5 MB.');
  const data = Buffer.from(await file.arrayBuffer());
  return { name: safeName(file.name), data, mime: detect(file.name, data, allowed) };
}

export async function storeFile(q: Tx, f: { name: string; data: Buffer; mime: string; public?: boolean; uploadedBy: string }) {
  const sha = createHash('sha256').update(f.data).digest('hex');
  const [row] = await q<{ id: string }>('insert into files(name,mime,size,sha256,data,public,uploaded_by) values ($1,$2,$3,$4,$5,$6,$7) returning id',
    [f.name, f.mime, f.data.length, sha, f.data, !!f.public, f.uploadedBy]);
  return row.id;
}
