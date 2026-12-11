// Toàn bộ giá dưới đây là GIÁ MẪU, dùng khi chưa có cấu hình từ trang admin (assets/config.js).
// kind "ads": khách nhập ngân sách quảng cáo, cộng phí quản lý (fee = % ngân sách, minFee = phí tối thiểu).
// kind "unit": đơn giá x số lượng.
const BRAND = {
  name: 'LanTỏa', tagline: 'Dịch vụ mạng xã hội giá rẻ', logo: '', color: '#0e6b57',
  heroTitle: 'Dịch vụ mạng xã hội giá rẻ, người xem là người thật',
  heroLead: 'Chúng tôi chạy quảng cáo chính thức và làm nội dung cho shop, nhà sáng tạo và đại lý. Bạn thấy rõ tiền nào trả cho nền tảng, tiền nào là phí dịch vụ.',
  phone: '[số điện thoại]', zalo: '[Zalo]', email: '[email]', address: '', hours: '', facebook: '', tiktok: '', youtube: ''
};
const PAYMENT = { bank: '', account: '', holder: '', prefix: 'LT', minTopup: 50000 };
const PLATFORMS = [
  ['facebook', 'Facebook'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'], ['instagram', 'Instagram'],
  ['shop', 'Shopee & Lazada'], ['telegram', 'Telegram'], ['x', 'X (Twitter)'], ['google', 'Google & Website']
];
const ads = (id, p, name, desc) => ({ id, p, name, desc, kind: 'ads', fee: 15, minFee: 150000, min: 500000 });
const unit = (id, p, name, desc, price, per) => ({ id, p, name, desc, kind: 'unit', price, per, min: 1 });
const SERVICES = [
  ads('fb-follow', 'facebook', 'Quảng cáo tăng người theo dõi trang', 'Hiển thị trang của bạn tới đúng nhóm khách qua Meta Ads.'),
  ads('fb-engage', 'facebook', 'Quảng cáo tương tác bài viết', 'Đưa bài viết tới người có khả năng thích, bình luận, chia sẻ.'),
  ads('fb-video', 'facebook', 'Quảng cáo lượt xem video', 'Phân phối video và Reels qua Meta Ads.'),
  ads('fb-msg', 'facebook', 'Quảng cáo nhận tin nhắn', 'Khách bấm quảng cáo để nhắn tin hỏi hàng.'),
  unit('fb-care', 'facebook', 'Chăm sóc fanpage', '12 bài mỗi tháng, gồm nội dung và hình.', 2500000, 'tháng'),
  ads('tt-view', 'tiktok', 'Quảng cáo lượt xem TikTok', 'Đẩy video qua TikTok Ads.'),
  ads('tt-follow', 'tiktok', 'Quảng cáo tăng follow TikTok', 'Tiếp cận người xem phù hợp để họ tự theo dõi.'),
  unit('tt-video', 'tiktok', 'Dựng video ngắn', 'Kịch bản, dựng và phụ đề cho video dưới 60 giây.', 350000, 'video'),
  unit('tt-koc', 'tiktok', 'Đặt KOC review', 'Video có gắn nhãn quảng cáo. Giá chưa gồm sản phẩm mẫu.', 800000, 'video'),
  unit('tt-live', 'tiktok', 'Hỗ trợ kỹ thuật livestream', 'Cài đặt cảnh, âm thanh và trực kỹ thuật.', 600000, 'buổi'),
  ads('yt-ads', 'youtube', 'Quảng cáo video YouTube', 'Chạy video qua Google Ads.'),
  unit('yt-edit', 'youtube', 'Dựng video YouTube', 'Cắt dựng video tới 10 phút.', 900000, 'video'),
  unit('yt-thumb', 'youtube', 'Thiết kế ảnh thumbnail', 'Ảnh đại diện video, sửa 2 lần.', 120000, 'ảnh'),
  unit('yt-seo', 'youtube', 'Tối ưu kênh', 'Tiêu đề, mô tả, danh sách phát và từ khóa.', 1500000, 'kênh'),
  ads('ig-ads', 'instagram', 'Quảng cáo Instagram', 'Tăng người xem và theo dõi qua Meta Ads.'),
  unit('ig-design', 'instagram', 'Bộ ảnh đăng bài', '9 ảnh đồng bộ nhận diện.', 900000, 'bộ'),
  ads('sp-ads', 'shop', 'Quảng cáo trong sàn', 'Thiết lập và theo dõi quảng cáo Shopee, Lazada.'),
  unit('sp-opt', 'shop', 'Tối ưu gian hàng', 'Tên, mô tả, danh mục cho tối đa 30 sản phẩm.', 1200000, 'gian hàng'),
  unit('sp-photo', 'shop', 'Chỉnh ảnh sản phẩm', 'Tách nền, chỉnh màu, đúng kích thước sàn.', 30000, 'ảnh'),
  unit('tg-care', 'telegram', 'Quản trị cộng đồng', 'Đăng bài, trả lời và lọc tin rác.', 2000000, 'tháng'),
  ads('tg-ads', 'telegram', 'Quảng cáo Telegram', 'Thiết lập chiến dịch Telegram Ads.'),
  ads('x-ads', 'x', 'Quảng cáo trên X', 'Tăng người xem bài đăng qua X Ads.'),
  unit('x-content', 'x', 'Viết nội dung', '20 bài ngắn theo chủ đề của bạn.', 1000000, 'gói'),
  ads('gg-ads', 'google', 'Quảng cáo Google Tìm kiếm', 'Xuất hiện khi khách tìm sản phẩm của bạn.'),
  unit('gg-profile', 'google', 'Tối ưu hồ sơ doanh nghiệp', 'Thông tin, ảnh và danh mục trên Google Maps.', 700000, 'địa điểm'),
  unit('gg-seo', 'google', 'SEO website', 'Rà soát kỹ thuật và nội dung hằng tháng.', 3500000, 'tháng')
];
const LEVELS = [
  { id: 'member', name: 'Thành viên', off: 0, rule: 'Mặc định khi đăng ký' },
  { id: 'ctv', name: 'Cộng tác viên', off: 5, rule: 'Tổng chi từ 5.000.000 ₫' },
  { id: 'agency', name: 'Đại lý', off: 10, rule: 'Tổng chi từ 30.000.000 ₫' }
];

// ---- Cấu hình từ trang admin ----
const DRAFT_KEY = 'lantoa.config';
const LOGO_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const DEFAULTS = JSON.parse(JSON.stringify({ brand: BRAND, payment: PAYMENT, platforms: PLATFORMS, services: SERVICES }));

// Chỉ nhận đúng kiểu dữ liệu đã biết; phần sai thì giữ mặc định.
function cleanConfig(raw) {
  const out = JSON.parse(JSON.stringify(DEFAULTS));
  if (!raw || typeof raw !== 'object') return out;
  const str = (v, max = 300) => typeof v === 'string' ? v.slice(0, max) : null;
  const int = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  for (const k of Object.keys(out.brand)) {
    const v = str(raw.brand?.[k], k === 'logo' ? 1500000 : 300);
    if (v === null) continue;
    if (k === 'logo' && v && !LOGO_RE.test(v)) continue;
    if (k === 'color' && !/^#[0-9a-f]{6}$/i.test(v)) continue;
    if (['facebook', 'tiktok', 'youtube'].includes(k) && v && !/^https?:\/\//i.test(v)) continue;
    if (k === 'name' && !v.trim()) continue;
    out.brand[k] = v;
  }
  for (const k of ['bank', 'account', 'holder', 'prefix']) { const v = str(raw.payment?.[k], 80); if (v !== null) out.payment[k] = v; }
  if (int(raw.payment?.minTopup, 1000, 1e9)) out.payment.minTopup = raw.payment.minTopup;
  const id = v => typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v);
  const platforms = Array.isArray(raw.platforms) ? raw.platforms.filter(p => Array.isArray(p) && id(p[0]) && str(p[1], 60)).map(p => [p[0], p[1].slice(0, 60)]) : [];
  if (platforms.length) out.platforms = platforms;
  const known = new Set(out.platforms.map(p => p[0])), seen = new Set();
  const services = (Array.isArray(raw.services) ? raw.services : out.services).filter(x => {
    if (!x || !id(x.id) || seen.has(x.id) || !known.has(x.p) || !str(x.name, 120)) return false;
    const ok = x.kind === 'ads' ? x.fee >= 0 && x.fee <= 100 && int(x.minFee, 0, 1e9) && int(x.min, 1, 1e9)
      : x.kind === 'unit' && int(x.price, 1, 1e9) && !!str(x.per, 30);
    if (ok) seen.add(x.id);
    return ok;
  }).map(x => ({ id: x.id, p: x.p, name: x.name.slice(0, 120), desc: str(x.desc) || '', kind: x.kind, off: x.off === true,
    ...(x.kind === 'ads' ? { fee: Number(x.fee), minFee: x.minFee, min: x.min } : { price: x.price, per: x.per.slice(0, 30), min: 1 }) }));
  if (services.some(x => !x.off)) out.services = services;
  return out;
}
function readDraft() { try { return JSON.parse(localStorage.getItem(DRAFT_KEY)); } catch { return null; } }

// Bản nháp trên trình duyệt này > assets/config.js đã xuất bản > mặc định.
(function applyConfig() {
  const c = cleanConfig(readDraft() || window.SITE_CONFIG);
  Object.assign(BRAND, c.brand); Object.assign(PAYMENT, c.payment);
  PLATFORMS.splice(0, PLATFORMS.length, ...c.platforms);
  SERVICES.splice(0, SERVICES.length, ...c.services);
})();
