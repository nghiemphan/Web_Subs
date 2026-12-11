create table levels (
  id text primary key,
  name text not null,
  discount_percent int not null check (discount_percent between 0 and 100),
  min_total_spent bigint not null default 0 check (min_total_spent >= 0)
);
insert into levels values ('member','Thành viên',0,0), ('ctv','Cộng tác viên',5,5000000), ('agency','Đại lý',10,30000000);

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  password_hash text,
  name text not null default '',
  role text not null default 'customer' check (role in ('customer','staff','admin')),
  level_id text not null default 'member' references levels(id),
  status text not null default 'active' check (status in ('active','locked','deleted')),
  email_verified_at timestamptz,
  totp_secret text,
  totp_enabled boolean not null default false,
  totp_last_step bigint not null default 0,
  created_at timestamptz not null default now()
);
create unique index users_email_unique on users (lower(email));

create table oauth_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id),
  provider text not null,
  provider_uid text not null,
  unique (provider, provider_uid)
);

create table platforms (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  sort_order int not null default 0
);

create table services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  platform_id uuid not null references platforms(id),
  name text not null,
  description text not null default '',
  kind text not null check (kind in ('ads','unit')),
  fee_percent numeric(5,2) check (fee_percent between 0 and 100),
  min_fee bigint check (min_fee >= 0),
  min_budget bigint check (min_budget > 0),
  unit_price bigint check (unit_price > 0),
  unit_name text,
  active boolean not null default true,
  sort_order int not null default 0,
  check ((kind = 'ads' and fee_percent is not null and min_fee is not null and min_budget is not null)
      or (kind = 'unit' and unit_price is not null and unit_name is not null))
);
create index on services (platform_id, active);

create table wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references users(id),
  balance bigint not null default 0 check (balance >= 0)
);

create table ledger_entries (
  id bigint generated always as identity primary key,
  wallet_id uuid not null references wallets(id),
  amount bigint not null check (amount <> 0),
  balance_after bigint not null check (balance_after >= 0),
  kind text not null check (kind in ('topup','order','refund','adjust')),
  ref_id uuid not null,
  note text,
  created_at timestamptz not null default now(),
  unique (kind, ref_id)
);
create index on ledger_entries (wallet_id, created_at);

create table payment_accounts (
  id uuid primary key default gen_random_uuid(),
  bank text not null,
  account_number text not null check (account_number ~ '^[0-9]{6,20}$'),
  account_name text not null,
  transfer_prefix text not null default 'LT' check (transfer_prefix ~ '^[A-Z0-9]{2,8}$'),
  min_topup bigint not null default 50000 check (min_topup >= 1000),
  active boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index payment_accounts_one_active on payment_accounts (active) where active;

create table topups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id),
  code text not null unique,
  amount bigint not null check (amount > 0),
  status text not null default 'waiting' check (status in ('waiting','paid')),
  created_at timestamptz not null default now()
);
create index on topups (user_id, created_at);

create table bank_transactions (
  id uuid primary key default gen_random_uuid(),
  provider_id text not null unique,
  account_number text not null,
  amount bigint not null,
  content text not null default '',
  topup_id uuid references topups(id),
  credited boolean not null default false,
  raw jsonb not null,
  created_at timestamptz not null default now()
);
create index on bank_transactions (credited, created_at);

create sequence order_code_seq start 1001;
create table orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default 'DH' || nextval('order_code_seq'),
  user_id uuid not null references users(id),
  service_id uuid not null references services(id),
  idempotency_key uuid not null,
  quantity bigint not null check (quantity > 0),
  budget bigint not null default 0 check (budget >= 0),
  fee bigint not null check (fee >= 0),
  total bigint not null check (total = budget + fee and total > 0),
  price_snapshot jsonb not null,
  target_url text not null,
  note text not null default '',
  status text not null default 'pending' check (status in ('pending','confirmed','running','completed','cancelled','partially_refunded')),
  assigned_to uuid references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index on orders (user_id, created_at desc);
create index on orders (status, created_at);

create table order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id),
  actor_id uuid references users(id),
  from_status text,
  to_status text not null,
  refund_amount bigint not null default 0 check (refund_amount >= 0),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index on order_events (order_id, created_at);

create table order_files (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id),
  file_key text not null,
  uploaded_by uuid not null references users(id),
  created_at timestamptz not null default now()
);
create index on order_files (order_id);

create table tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id),
  order_id uuid references orders(id),
  subject text not null,
  status text not null default 'open' check (status in ('open','answered','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on tickets (status, updated_at);

create table ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references tickets(id),
  author_id uuid not null references users(id),
  body text not null,
  created_at timestamptz not null default now()
);
create index on ticket_messages (ticket_id);

create table audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references users(id),
  action text not null,
  target text not null default '',
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index on audit_logs (actor_id, created_at);

create table site_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references users(id),
  updated_at timestamptz not null default now()
);

create function append_only() returns trigger language plpgsql as $$
begin raise exception 'Bảng % chỉ được thêm, không sửa xóa', tg_table_name; end $$;
create trigger ledger_append_only before update or delete on ledger_entries for each row execute function append_only();
create trigger audit_append_only before update or delete on audit_logs for each row execute function append_only();
