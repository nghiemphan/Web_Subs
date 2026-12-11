import type { ReactNode } from 'react';
export function Page({ title, children }: { title: string; children: ReactNode }) {
  return <section><div className="wrap"><h1 style={{ marginBottom: 20 }}>{title}</h1>{children}</div></section>;
}
