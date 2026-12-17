'use client';
import Script from 'next/script';
import { startTransition, useActionState, useEffect, type ReactNode } from 'react';
import type { FormState } from '@/lib/form';

export function ActionForm({ action, submit, children, turnstile, className = 'panel narrow', id }:
  { action: (s: FormState, f: FormData) => Promise<FormState>; submit: string; children?: ReactNode; turnstile?: string; className?: string; id?: string }) {
  const [state, run, pending] = useActionState(action, {});
  // Mã Turnstile chỉ dùng một lần: có lỗi thì lấy mã mới.
  useEffect(() => { if (state.error) (window as { turnstile?: { reset(): void } }).turnstile?.reset(); }, [state]);
  return (
    // Tự gọi action để React không xóa trắng ô nhập khi báo lỗi.
    <form id={id} action={run} className={className} onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => run(data)); }}>
      {children}
      {turnstile && <><Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" /><div className="cf-turnstile" data-sitekey={turnstile} /></>}
      <div className="row"><button className="btn" disabled={pending}>{pending ? 'Đang xử lý' : submit}</button></div>
      <p className="err" role="alert">{state.error}</p>
      {state.ok && <p className="okmsg" role="status">{state.ok}</p>}
      {state.qr && <svg viewBox={`0 0 ${state.qr.size} ${state.qr.size}`} width={220} height={220} role="img" aria-label="Mã QR xác thực hai lớp" shapeRendering="crispEdges" style={{ background: '#fff', display: 'block', margin: '12px 0' }}><path d={state.qr.path} fill="#000" /></svg>}
      {state.data && Object.entries(state.data).map(([k, v]) => <p key={k}>{k}: <code style={{ wordBreak: 'break-all' }}>{v}</code></p>)}
    </form>
  );
}
export function Field({ name, label, type = 'text', ...rest }: { name: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <><label htmlFor={name}>{label}</label><input id={name} name={name} type={type} {...rest} /></>;
}
