'use client';
import { useState } from 'react';
import { makeQr, qrPath, QR_MAX_LENGTH, type Qr } from './qr';

const MARGIN = 4;

export function QrMaker() {
  const [text, setText] = useState('');
  const [qr, setQr] = useState<Qr | null>(null);
  const [error, setError] = useState('');

  function make() {
    setError('');
    try { setQr(makeQr(text.trim())); }
    catch (e) { setQr(null); setError((e as Error).message === 'empty' ? 'Nhập nội dung trước khi tạo mã.' : 'Nội dung quá dài, hãy rút ngắn.'); }
  }
  function save() {
    if (!qr) return;
    const cell = 10, n = qr.size + MARGIN * 2;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = n * cell;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = '#000';
    for (let r = 0; r < qr.size; r++) for (let c = 0; c < qr.size; c++)
      if (qr.isDark(r, c)) ctx.fillRect((c + MARGIN) * cell, (r + MARGIN) * cell, cell, cell);
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png'); a.download = 'ma-qr.png'; a.click();
  }
  const n = qr ? qr.size + MARGIN * 2 : 0;
  return <>
    <label htmlFor="qr-text">Đường dẫn hoặc nội dung</label>
    <input id="qr-text" maxLength={QR_MAX_LENGTH} placeholder="https://" value={text}
      onChange={e => { setText(e.target.value); setQr(null); }} onKeyDown={e => { if (e.key === 'Enter') make(); }} />
    <div className="row">
      <button type="button" className="btn" onClick={make}>Tạo mã</button>
      {qr && <button type="button" className="btn ghost" onClick={save}>Tải ảnh PNG</button>}
    </div>
    <p className="err" role="alert">{error}</p>
    {qr && <svg id="qr" viewBox={`0 0 ${n} ${n}`} width={220} height={220} role="img" aria-label={'Mã QR cho: ' + text} shapeRendering="crispEdges">
      <rect width={n} height={n} fill="#fff" /><path d={qrPath(qr, MARGIN)} fill="#000" />
    </svg>}
  </>;
}

const CHARS = '★ ☆ ✦ ✧ ♥ ♡ ❤ ✔ ✘ ➤ ► ● ○ ◆ ◇ ■ □ ♪ ♫ ☀ ☁ ☎ ✉ ✿ ❀ ☘ ⚡ ✨ 🔥 🎁 🎉 📌 💬 🛒 👉 ✅'.split(' ');

export function CharPicker() {
  const [status, setStatus] = useState('');
  async function copy(ch: string) {
    try { await navigator.clipboard.writeText(ch); setStatus('Đã sao chép ' + ch); }
    catch { setStatus('Không sao chép được. Hãy bôi đen ký tự ' + ch + ' và nhấn Ctrl+C.'); }
  }
  return <>
    <p className="muted">Bấm một ký tự để sao chép.</p>
    <div className="chars">{CHARS.map(ch => <button key={ch} type="button" aria-label={'Sao chép ' + ch} onClick={() => copy(ch)}>{ch}</button>)}</div>
    <p role="status">{status}</p>
  </>;
}
