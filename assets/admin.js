// Trang quản trị bản mẫu: sửa một bản cấu hình, lưu nháp vào trình duyệt, xuất ra assets/config.js.
let config = cleanConfig(readDraft() || window.SITE_CONFIG);
let editing = null, logo = config.brand.logo;

const say = text => { $('#status').textContent = text; clearTimeout(say.t); say.t = setTimeout(() => $('#status').textContent = '', 3500); };
const btn = (text, onclick, label) => el('button', { type: 'button', className: 'btn ghost small', textContent: text, onclick, ariaLabel: label || text });
const platformLabel = id => config.platforms.find(p => p[0] === id)?.[1] || id;
const slug = (text, taken) => {
  const base = text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'muc';
  let id = base, n = 2;
  while (taken.includes(id)) id = base + '-' + n++;
  return id;
};

// Lưu cả bản nháp; trả về false nếu trình duyệt từ chối.
function save(next, message) {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(next)); }
  catch { say('Không lưu được: trình duyệt đang chặn hoặc đã hết chỗ lưu.'); return false; }
  config = next;
  say(message);
  header(); renderServices();
  return true;
}
const copy = () => JSON.parse(JSON.stringify(config));

function header() {
  Object.assign(BRAND, config.brand);
  $('#brand').replaceChildren(logoMark(), config.brand.name + ' quản trị');
  document.title = 'Quản trị | ' + config.brand.name;
  document.documentElement.style.setProperty('--accent', config.brand.color);
  document.documentElement.style.setProperty('--accent-dark', shade(config.brand.color, .69));
}

/* Dịch vụ */
const visibleCount = list => list.filter(s => !s.off).length;
const hasOrders = id => { try { return JSON.parse(localStorage.getItem('lantoa.orders') || '[]').some(o => o.service === id); } catch { return false; } };

function renderServices() {
  const filter = $('#filter').value, key = $('#search').value.trim().toLowerCase();
  $('#filter').replaceChildren(new Option('Tất cả', ''), ...config.platforms.map(([id, n]) => new Option(n, id)));
  $('#filter').value = config.platforms.some(p => p[0] === filter) ? filter : '';
  const list = config.services.filter(s => (!$('#filter').value || s.p === $('#filter').value) && s.name.toLowerCase().includes(key));
  $('#rows').replaceChildren(...(list.length ? list.map(s => el('tr', { className: s.off ? 'is-off' : '' },
    el('td', {}, el('strong', { textContent: s.name }), ...(s.off ? [' ', el('span', { className: 'badge off', textContent: 'Đang ẩn' })] : [])),
    el('td', { textContent: platformLabel(s.p) }),
    el('td', { textContent: s.kind === 'ads' ? `Phí ${s.fee}% (tối thiểu ${money(s.minFee)}), ngân sách từ ${money(s.min)}` : `${money(s.price)} / ${s.per}` }),
    el('td', {}, el('div', { className: 'actions' },
      btn('Sửa', () => openEditor(s.id), 'Sửa ' + s.name),
      btn(s.off ? 'Hiện' : 'Ẩn', () => toggle(s.id), (s.off ? 'Hiện ' : 'Ẩn ') + s.name),
      btn('Xóa', () => remove(s.id), 'Xóa ' + s.name))))) : [el('tr', {}, el('td', { colSpan: 4, textContent: 'Không có dịch vụ nào khớp.' }))]));

  $('#platforms').replaceChildren(...config.platforms.map(([id, name]) => el('tr', {},
    el('td', { textContent: name }),
    el('td', { className: 'muted', textContent: config.services.filter(s => s.p === id).length + ' dịch vụ' }),
    el('td', {}, el('div', { className: 'actions' }, btn('Đổi tên', () => renamePlatform(id), 'Đổi tên ' + name), btn('Xóa', () => removePlatform(id), 'Xóa nhóm ' + name))))));
}

function toggle(id) {
  const next = copy(), s = next.services.find(x => x.id === id);
  s.off = !s.off;
  if (!visibleCount(next.services)) return say('Phải còn ít nhất một dịch vụ đang hiện.');
  save(next, s.off ? 'Đã ẩn dịch vụ.' : 'Đã hiện dịch vụ.');
}

function remove(id) {
  const s = config.services.find(x => x.id === id);
  if (hasOrders(id)) {
    if (!s.off) toggle(id);
    return say('Dịch vụ đã có đơn nên không xóa, chỉ ẩn đi.');
  }
  const next = copy();
  next.services = next.services.filter(x => x.id !== id);
  if (!visibleCount(next.services)) return say('Phải còn ít nhất một dịch vụ đang hiện.');
  if (confirm('Xóa dịch vụ "' + s.name + '"?')) save(next, 'Đã xóa dịch vụ.');
}

const form = $('#service-form'), f = form.elements;
const showKind = () => form.querySelectorAll('[data-kind]').forEach(g => g.hidden = g.dataset.kind !== f.kind.value);
function openEditor(id) {
  editing = id;
  const s = config.services.find(x => x.id === id) || { p: $('#filter').value || config.platforms[0][0], name: '', desc: '', kind: 'ads', fee: 15, minFee: 150000, min: 500000, off: false };
  form.reset();
  f.p.replaceChildren(...config.platforms.map(([v, n]) => new Option(n, v)));
  f.p.value = s.p; f.title.value = s.name; f.desc.value = s.desc; f.kind.value = s.kind;
  f.fee.value = s.fee ?? 15; f.minFee.value = s.minFee ?? 150000; f.min.value = s.kind === 'ads' ? s.min : 500000;
  f.price.value = s.price ?? ''; f.per.value = s.per ?? ''; f.visible.checked = !s.off;
  $('#editor-title').textContent = id ? 'Sửa dịch vụ' : 'Thêm dịch vụ';
  $('.err', form).textContent = '';
  showKind(); $('#editor').showModal();
}
f.kind.onchange = showKind;
$('#cancel').onclick = () => $('#editor').close();
$('#add').onclick = () => openEditor(null);
$('#search').oninput = renderServices;
$('#filter').onchange = renderServices;

form.onsubmit = e => {
  e.preventDefault();
  const kind = f.kind.value, name = f.title.value.trim(), num = i => i.value === '' ? NaN : Number(i.value);
  const whole = (v, min) => Number.isInteger(v) && v >= min && v <= 1e9;
  const fail = (input, text) => { $('.err', form).textContent = text; input.focus(); };
  if (!name) return fail(f.title, 'Nhập tên dịch vụ.');
  const data = { p: f.p.value, name, desc: f.desc.value.trim(), kind, off: !f.visible.checked };
  if (kind === 'ads') {
    data.fee = num(f.fee); data.minFee = num(f.minFee); data.min = num(f.min);
    if (!(data.fee >= 0 && data.fee <= 100)) return fail(f.fee, 'Phí quản lý từ 0 đến 100%.');
    if (!whole(data.minFee, 0)) return fail(f.minFee, 'Phí tối thiểu là số nguyên từ 0.');
    if (!whole(data.min, 1)) return fail(f.min, 'Ngân sách tối thiểu là số nguyên lớn hơn 0.');
  } else {
    data.price = num(f.price); data.per = f.per.value.trim(); data.min = 1;
    if (!whole(data.price, 1)) return fail(f.price, 'Đơn giá là số nguyên lớn hơn 0.');
    if (!data.per) return fail(f.per, 'Nhập đơn vị tính.');
  }
  const next = copy(), id = editing || slug(name, next.services.map(s => s.id));
  const at = next.services.findIndex(s => s.id === id);
  if (at < 0) next.services.push({ id, ...data }); else next.services[at] = { id, ...data };
  if (!visibleCount(next.services)) return fail(f.visible, 'Phải còn ít nhất một dịch vụ đang hiện.');
  if (save(next, 'Đã lưu dịch vụ.')) $('#editor').close();
};

/* Nhóm nền tảng */
$('#platform-form').onsubmit = e => {
  e.preventDefault();
  const name = $('#new-platform').value.trim();
  if (!name) return say('Nhập tên nhóm.');
  const next = copy();
  next.platforms.push([slug(name, next.platforms.map(p => p[0])), name]);
  if (save(next, 'Đã thêm nhóm. Nhóm hiện trên trang khách khi có dịch vụ.')) e.target.reset();
};
function renamePlatform(id) {
  const name = prompt('Tên mới của nhóm:', platformLabel(id))?.trim();
  if (!name) return;
  const next = copy();
  next.platforms.find(p => p[0] === id)[1] = name.slice(0, 60);
  save(next, 'Đã đổi tên nhóm.');
}
function removePlatform(id) {
  if (config.services.some(s => s.p === id)) return say('Nhóm còn dịch vụ. Hãy xóa hoặc chuyển dịch vụ sang nhóm khác trước.');
  if (!confirm('Xóa nhóm "' + platformLabel(id) + '"?')) return;
  const next = copy();
  next.platforms = next.platforms.filter(p => p[0] !== id);
  save(next, 'Đã xóa nhóm.');
}

/* Thanh toán, giao diện, liên hệ */
const pay = $('#payment-form'), look = $('#brand-form'), contact = $('#contact-form');
const BRAND_FIELDS = ['name', 'tagline', 'color', 'heroTitle', 'heroLead'];
const CONTACT_FIELDS = ['phone', 'zalo', 'email', 'address', 'hours', 'facebook', 'tiktok', 'youtube'];
const field = (frm, k) => frm.querySelector(`[name="${k}"]`);

function fill() {
  for (const k of ['bank', 'account', 'holder', 'prefix', 'minTopup']) field(pay, k).value = config.payment[k];
  BRAND_FIELDS.forEach(k => field(look, k).value = config.brand[k]);
  CONTACT_FIELDS.forEach(k => field(contact, k).value = config.brand[k]);
  logo = config.brand.logo; $('#logo').value = '';
  payPreview(); brandPreview();
}
function payPreview() {
  const v = k => field(pay, k).value.trim();
  const rows = [['Ngân hàng', v('bank')], ['Số tài khoản', v('account')], ['Chủ tài khoản', v('holder')], ['Nội dung', v('prefix').toUpperCase() + ' 000123'], ['Nạp tối thiểu', money(Number(v('minTopup')) || 0)]];
  $('#pay-preview').replaceChildren(el('div', { className: 'sum' }, ...rows.map(([k, val]) => el('div', {}, el('span', { textContent: k }), el('strong', { textContent: val || 'Chưa nhập' })))));
}
function brandPreview() {
  const v = k => field(look, k).value;
  const mark = () => logo ? el('img', { src: logo, alt: 'Logo đang chọn', className: 'logo-img' }) : el('span', { className: 'muted', textContent: 'Logo mặc định' });
  $('#logo-preview').replaceChildren(mark());
  $('#brand-preview').replaceChildren(
    el('div', { className: 'logo' }, ...(logo ? [mark()] : []), v('name') || 'Tên app'),
    el('p', { className: 'muted', textContent: v('tagline') }),
    el('h3', { textContent: v('heroTitle') }),
    el('p', { textContent: v('heroLead') }),
    el('span', { className: 'btn small', textContent: 'Đặt đơn', style: `background:${v('color')};border-color:${v('color')}` }));
}
pay.oninput = payPreview;
look.oninput = brandPreview;

$('#logo').onchange = e => {
  const file = e.target.files[0], err = $('.err', look);
  err.textContent = '';
  if (!file) return;
  const reject = text => { err.textContent = text; e.target.value = ''; };
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return reject('Logo phải là PNG, JPG hoặc WebP.');
  if (file.size > 1024 * 1024) return reject('Logo phải nhỏ hơn 1 MB.');
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => { logo = reader.result; brandPreview(); };
    img.onerror = () => reject('Không đọc được ảnh này.');
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
};
$('#logo-remove').onclick = () => { logo = ''; $('#logo').value = ''; brandPreview(); };

// Chữ trắng trên màu chủ đạo phải đủ tương phản (4,5:1).
function contrastWithWhite(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return 1.05 / (.2126 * r + .7152 * g + .0722 * b + .05);
}

pay.onsubmit = e => {
  e.preventDefault();
  const v = k => field(pay, k).value.trim(), err = $('.err', pay);
  err.textContent = '';
  if (v('account') && !/^[0-9]{6,20}$/.test(v('account'))) return err.textContent = 'Số tài khoản gồm 6 đến 20 chữ số, không có dấu cách.';
  if (!/^[A-Za-z0-9]{2,8}$/.test(v('prefix'))) return err.textContent = 'Tiền tố gồm 2 đến 8 chữ không dấu hoặc số.';
  const min = Number(v('minTopup'));
  if (!Number.isInteger(min) || min < 1000 || min > 1e9) return err.textContent = 'Nạp tối thiểu từ 1.000 ₫.';
  const next = copy();
  next.payment = { bank: v('bank'), account: v('account'), holder: v('holder'), prefix: v('prefix').toUpperCase(), minTopup: min };
  if (next.payment.account !== config.payment.account && !confirm('Đổi số tài khoản nhận tiền thành "' + (next.payment.account || 'để trống') + '"? Hãy kiểm tra từng chữ số.')) return;
  save(next, 'Đã lưu thanh toán.');
};
look.onsubmit = e => {
  e.preventDefault();
  const err = $('.err', look);
  err.textContent = '';
  if (!field(look, 'name').value.trim()) return err.textContent = 'Nhập tên app.';
  if (contrastWithWhite(field(look, 'color').value) < 4.5) return err.textContent = 'Màu này quá nhạt, chữ trắng trên nút sẽ khó đọc. Hãy chọn màu đậm hơn.';
  const next = copy();
  BRAND_FIELDS.forEach(k => next.brand[k] = field(look, k).value.trim());
  next.brand.logo = logo;
  save(next, 'Đã lưu giao diện.');
};
contact.onsubmit = e => {
  e.preventDefault();
  const err = $('.err', contact), v = k => field(contact, k).value.trim();
  err.textContent = '';
  if (['facebook', 'tiktok', 'youtube'].some(k => v(k) && !/^https?:\/\/\S+\.\S+$/i.test(v(k)))) return err.textContent = 'Liên kết phải bắt đầu bằng http:// hoặc https://';
  const next = copy();
  CONTACT_FIELDS.forEach(k => next.brand[k] = v(k));
  save(next, 'Đã lưu liên hệ.');
};

/* Xuất, nhập, bỏ nháp */
$('#export').onclick = () => {
  const text = '// Chép file này đè lên assets/config.js\nwindow.SITE_CONFIG = ' + JSON.stringify(config, null, 2) + ';\n';
  const url = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
  el('a', { href: url, download: 'config.js' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('#import').onclick = () => $('#import-file').click();
$('#import-file').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    // Chỉ đọc phần JSON, không chạy file.
    const text = await file.text();
    const raw = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    if (!raw.brand || !Array.isArray(raw.services)) throw new Error();
    if (confirm('Thay toàn bộ cấu hình hiện tại bằng file này? Số tài khoản trong file: "' + (raw.payment?.account || 'trống') + '".') && save(cleanConfig(raw), 'Đã nhập cấu hình.')) fill();
  } catch { say('File không đúng định dạng cấu hình.'); }
};
$('#reset').onclick = () => {
  if (!confirm('Bỏ mọi thay đổi chưa xuất bản trên trình duyệt này?')) return;
  try { localStorage.removeItem(DRAFT_KEY); } catch {}
  config = cleanConfig(window.SITE_CONFIG);
  header(); renderServices(); fill(); say('Đã trở về cấu hình đang xuất bản.');
};

/* Tab */
function show(tab) {
  if (!$(`[data-panel="${tab}"]`)) tab = 'services';
  document.querySelectorAll('[data-panel]').forEach(p => p.hidden = p.dataset.panel !== tab);
  document.querySelectorAll('[data-tab]').forEach(b => b.ariaCurrent = b.dataset.tab === tab ? 'page' : null);
  history.replaceState(null, '', '#' + tab);
}
$('#tabs').onclick = e => { const t = e.target.dataset.tab; if (t) show(t); };

header(); renderServices(); fill(); show(location.hash.slice(1));
