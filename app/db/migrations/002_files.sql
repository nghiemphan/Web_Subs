-- Tệp lưu ngay trong cơ sở dữ liệu: đủ cho báo cáo đơn và ảnh giao diện, không cần dịch vụ lưu trữ riêng.
create table files (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mime text not null,
  size int not null check (size > 0 and size <= 5242880),
  sha256 text not null,
  data bytea not null,
  public boolean not null default false,
  uploaded_by uuid references users(id),
  created_at timestamptz not null default now()
);
alter table order_files add column name text not null default '';
alter table order_files add column note text not null default '';
alter table order_files add column deleted_at timestamptz;
