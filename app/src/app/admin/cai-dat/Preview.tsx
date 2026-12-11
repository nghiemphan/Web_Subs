'use client';
import { useEffect, useState } from 'react';

type P = { appName: string; slogan: string; color: string; hours: string; logo?: string };
const COLOR = /^#[0-9a-fA-F]{6}$/;

// Xem trước đầu trang và chân trang theo nội dung đang gõ trong form, trước khi bấm lưu.
export function Preview({ formId, initial }: { formId: string; initial: P }) {
  const [p, setP] = useState(initial);
  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    const read = () => {
      const d = new FormData(form);
      setP(cur => ({ ...cur, appName: String(d.get('appName') ?? ''), slogan: String(d.get('slogan') ?? ''), color: String(d.get('color') ?? ''), hours: String(d.get('hours') ?? '') }));
    };
    form.addEventListener('input', read);
    return () => form.removeEventListener('input', read);
  }, [formId]);
  const accent = COLOR.test(p.color) ? p.color : undefined;
  return <div className="panel preview" aria-label="Xem trước" style={accent ? { ['--accent' as string]: accent } : undefined}>
    <p className="muted" style={{ marginBottom: 8 }}>Xem trước</p>
    <div className="preview-bar">
      {p.logo ? <img className="logo-img" src={p.logo} alt="" /> : <strong>{p.appName || 'Tên ứng dụng'}</strong>}
      <span className="btn small">Đặt đơn</span>
    </div>
    <div className="preview-foot"><strong>{p.appName}</strong>, {p.slogan.charAt(0).toLowerCase() + p.slogan.slice(1)}.{p.hours && <><br />Giờ làm việc: {p.hours}</>}</div>
    {p.color && !accent && <p className="err">Màu phải có dạng #rrggbb.</p>}
  </div>;
}
