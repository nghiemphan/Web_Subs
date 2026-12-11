-- Khóa API cho đại lý (F19). Chỉ lưu mã băm; khóa đầy đủ chỉ hiện một lần lúc tạo.
create table api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id),
  name text not null,
  prefix text not null,
  key_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index on api_keys (user_id);
