const $ = (s, el = document) => el.querySelector(s);
const money = n => Math.round(n).toLocaleString('vi-VN') + ' ₫';
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const platformName = id => PLATFORMS.find(p => p[0] === id)[1];
const service = id => SERVICES.find(s => s.id === id);
const activeServices = () => SERVICES.filter(s => !s.off);
const activePlatforms = () => PLATFORMS.filter(([id]) => activeServices().some(s => s.p === id));
const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const logoMark = () => BRAND.logo
  ? el('img', { src: BRAND.logo, alt: '', className: 'logo-img' })
  : Object.assign(document.createElement('span'), { className: 'logo-mark', innerHTML: '<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="15.5" fill="none" style="stroke:var(--accent)" stroke-width="2"/><circle cx="17" cy="17" r="9.5" fill="none" style="stroke:var(--accent)" stroke-width="2.5"/><circle cx="17" cy="17" r="4" fill="#ffb627"/></svg>' });

// Ngân sách quảng cáo trả nguyên cho nền tảng; ưu đãi cấp bậc chỉ giảm phần phí dịch vụ.
function quote(s, amount, off = 0) {
  const base = s.kind === 'ads' ? amount : 0;
  const rawFee = s.kind === 'ads' ? Math.max(amount * s.fee / 100, s.minFee) : amount * s.price;
  const fee = Math.round(rawFee * (100 - off) / 100);
  return { budget: base, fee, total: base + fee };
}
function validAmount(s, v) {
  if (!Number.isInteger(v)) return 'Nhập một số nguyên.';
  if (s.kind === 'ads' && v < s.min) return 'Ngân sách tối thiểu là ' + money(s.min) + '.';
  if (s.kind === 'unit' && (v < 1 || v > 999)) return 'Số lượng từ 1 đến 999.';
  if (v > 1e9) return 'Với ngân sách trên 1 tỷ, hãy liên hệ để được báo giá.';
  return '';
}

// Bộ chọn nền tảng -> dịch vụ -> số tiền, dùng chung cho trang chủ và trang đặt đơn.
function picker(root, initial) {
  const p = $('[name=platform]', root), s = $('[name=service]', root), a = $('[name=amount]', root);
  activePlatforms().forEach(([id, name]) => p.add(new Option(name, id)));
  const current = () => service(s.value);
  const render = () => {
    const sv = current(), v = Number(a.value), err = validAmount(sv, v), q = quote(sv, err ? 0 : v);
    $('[data-desc]', root).textContent = sv.desc;
    $('[data-err=amount]', root).textContent = err;
    a.setAttribute('aria-invalid', !!err);
    $('[data-sum]', root).replaceChildren(...(err ? [el('p', { className: 'muted', textContent: 'Nhập số hợp lệ để xem giá.' })] : [
      ...(sv.kind === 'ads' ? [line('Ngân sách quảng cáo', money(q.budget)), line('Phí quản lý', money(q.fee))]
        : [line('Đơn giá', money(sv.price) + ' / ' + sv.per)]),
      line('Tạm tính', money(q.total), 'total')
    ]));
  };
  const line = (k, v, c = '') => el('div', { className: c }, el('span', { textContent: k }), el('span', { textContent: v }));
  const setService = () => {
    const sv = current();
    $('[data-amount-label]', root).textContent = sv.kind === 'ads' ? 'Ngân sách quảng cáo (₫)' : 'Số lượng (' + sv.per + ')';
    a.step = sv.kind === 'ads' ? 100000 : 1; a.min = sv.min;
    a.value = sv.kind === 'ads' ? 1000000 : 1; render();
  };
  const setPlatform = () => { s.replaceChildren(...activeServices().filter(x => x.p === p.value).map(x => new Option(x.name, x.id))); setService(); };
  p.onchange = setPlatform; s.onchange = setService; a.oninput = render;
  const start = activeServices().find(x => x.id === initial) || activeServices()[0];
  p.value = start.p; setPlatform(); s.value = start.id; setService();
}

const store = {
  read() { try { const v = JSON.parse(localStorage.getItem('lantoa.orders')); return Array.isArray(v) ? v.filter(o => service(o.service)) : []; } catch { return []; } },
  write(v) { try { localStorage.setItem('lantoa.orders', JSON.stringify(v)); return true; } catch { return false; } }
};

(function chrome() {
  document.documentElement.style.setProperty('--accent', BRAND.color);
  document.documentElement.style.setProperty('--accent-dark', shade(BRAND.color, .69));
  if (!$('#site-header')) return;
  document.title = document.title.replaceAll('LanTỏa', () => BRAND.name);
  if (BRAND.logo) $('link[rel=icon]').href = BRAND.logo;
  const here = location.pathname.split('/').pop() || 'index.html';
  const links = [['index.html', 'Trang chủ'], ['bang-gia.html', 'Bảng giá'], ['dat-don.html', 'Đặt đơn'], ['don-hang.html', 'Đơn hàng'], ['cong-cu.html', 'Công cụ miễn phí']];
  $('#site-header').replaceChildren(el('div', { className: 'wrap' },
    el('a', { className: 'logo', href: 'index.html' }, logoMark(), BRAND.name),
    el('nav', { ariaLabel: 'Chính' }, ...links.map(([h, t]) => el('a', { href: h, textContent: t, ariaCurrent: h === here ? 'page' : null })))));
  const contact = [['Điện thoại', BRAND.phone], ['Zalo', BRAND.zalo], ['Email', BRAND.email], ['Địa chỉ', BRAND.address], ['Giờ làm việc', BRAND.hours]].filter(x => x[1]);
  const social = [['Facebook', BRAND.facebook], ['TikTok', BRAND.tiktok], ['YouTube', BRAND.youtube]].filter(x => x[1]);
  $('#site-footer').replaceChildren(el('div', { className: 'wrap' },
    el('p', {}, el('strong', { textContent: BRAND.name }), ', ' + BRAND.tagline.toLowerCase() + '.'),
    el('p', { textContent: contact.map(([k, v]) => k + ': ' + v).join('. ') }),
    ...(social.length ? [el('p', {}, ...social.flatMap(([k, v]) => [el('a', { href: v, textContent: k, rel: 'noopener', target: '_blank' }), ' ']))] : []),
    el('p', { textContent: 'Bản dùng thử: giá là giá mẫu, đơn hàng chỉ lưu trên trình duyệt này.' })));
  if ($('[data-hero-title]')) { $('[data-hero-title]').textContent = BRAND.heroTitle; $('[data-hero-lead]').textContent = BRAND.heroLead; }
})();
