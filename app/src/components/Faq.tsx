import { FAQ } from '@/lib/home';
export function Faq({ items = FAQ }: { items?: [string, string][] }) {
  return <div className="faq">{items.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>;
}
