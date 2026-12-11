import { readFile } from '@/lib/orders';
import { currentUser } from '@/lib/web';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const f = await readFile(await currentUser().catch(() => null), (await params).id);
  if (!f) return new Response('Không tìm thấy tệp.', { status: 404 });
  const etag = '"' + f.sha256 + '"';
  const headers: Record<string, string> = {
    'Content-Type': f.mime,
    'X-Content-Type-Options': 'nosniff',
    // Không cho tệp tải lên chạy mã nếu bị mở trực tiếp.
    'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    'ETag': etag,
    'Cache-Control': f.public ? 'public, max-age=300' : 'private, no-store',
    // Ảnh công khai hiển thị ngay; tệp của đơn luôn tải về.
    'Content-Disposition': (f.public && f.mime.startsWith('image/') ? 'inline' : 'attachment') + `; filename*=UTF-8''${encodeURIComponent(f.name)}`,
  };
  if (req.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
  return new Response(new Uint8Array(f.data), { headers });
}
