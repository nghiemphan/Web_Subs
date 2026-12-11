-- Ghi chú nội bộ chỉ nhân viên thấy (F12).
create table order_notes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id),
  author_id uuid not null references users(id),
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index on order_notes (order_id, created_at);
create index on orders (assigned_to, status);
