-- Laundry POS cloud copy (Supabase). Run once in the project's SQL editor; it is safe to run again.
-- The counter tablet uploads into these tables; the owner's monitoring app reads them.
-- Column names match the tablet's SQLite columns. Money is integer centavos, times are epoch
-- milliseconds (Asia/Manila is applied when showing them). Amount paid is summed from payments.
-- There are no foreign keys on purpose: rows arrive table by table, and a read-only copy should
-- never refuse a row because its parent is still on the way.
-- src/services/cloudUpload.ts lists the same columns; a test checks the two agree.

create table if not exists public.cloud_members (
  user_id uuid primary key references auth.users (id) on delete cascade
);
-- 'uploader' is the counter tablet (reads and writes), 'viewer' the owner's monitoring app (reads
-- only). Rows from before roles existed are the tablet, so the column arrives as 'uploader';
-- accounts added later are read-only unless their role is given. Running this again changes no
-- one's role.
alter table public.cloud_members
  add column if not exists role text not null default 'uploader' check (role in ('uploader', 'viewer'));
alter table public.cloud_members alter column role set default 'viewer';

-- Whether the signed-in account may read the shop's data, and whether it may change it. Security
-- definer so the policies below can read cloud_members without being given access to it themselves.
create or replace function public.is_shop_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cloud_members where user_id = auth.uid());
$$;

create or replace function public.is_shop_uploader() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cloud_members where user_id = auth.uid() and role = 'uploader');
$$;

create table if not exists public.users (
  id text primary key,
  username text not null,
  role text not null,
  active boolean not null,
  created_at bigint not null
);

create table if not exists public.customers (
  id text primary key,
  name text not null,
  phone text not null,
  address text not null,
  notes text not null,
  loyalty_loads bigint not null,
  created_at bigint not null,
  archived_at bigint
);

create table if not exists public.inventory_items (
  id text primary key,
  name text not null,
  current_stock bigint not null,
  low_stock_threshold bigint not null,
  unit text not null,
  auto_consume boolean not null,
  is_add_on boolean not null,
  add_on_price bigint not null,
  archived_at bigint
);

create table if not exists public.orders (
  id text primary key,
  customer_id text not null,
  service text not null,
  placed_at bigint not null,
  weight_kg double precision not null,
  load_count bigint not null,
  promo_applied boolean not null,
  price_per_load bigint not null,
  total bigint not null,
  status text not null,
  initial_payment_method text not null,
  created_by_user_id text,
  created_by_name text not null,
  voided_at bigint,
  voided_by_name text,
  void_reason text,
  legacy_note text,
  prepaid_top_up_minutes bigint,
  prepaid_top_up_loads bigint not null
);
create index if not exists orders_placed_at on public.orders (placed_at);

create table if not exists public.order_items (
  id bigint primary key,
  order_id text not null,
  inventory_item_id text,
  name text not null,
  quantity bigint not null,
  unit_price bigint not null
);
create index if not exists order_items_order on public.order_items (order_id);

create table if not exists public.payments (
  id bigint primary key,
  order_id text not null,
  amount bigint not null,
  channel text not null,
  gcash_reference text,
  cash_received bigint,
  received_at bigint not null,
  received_by_name text not null
);
create index if not exists payments_received_at on public.payments (received_at);
create index if not exists payments_order on public.payments (order_id);

create table if not exists public.expenses (
  id text primary key,
  name text not null,
  category text not null,
  cost bigint not null,
  incurred_at bigint not null,
  recorded_by_name text
);

-- Shop settings only (prices, statuses, switches); the value is JSON text.
create table if not exists public.settings (
  key text primary key,
  value text not null
);

create table if not exists public.machines (
  id bigint primary key,
  name text not null,
  type text not null,
  hardware_channel bigint not null,
  enabled boolean not null,
  sort_order bigint not null,
  pulse_count bigint not null,
  pulse_on_ms bigint not null,
  pulse_off_ms bigint not null,
  assigned_order_id text,
  assigned_at bigint,
  assigned_by_name text,
  run_minutes bigint not null,
  assigned_cycle_id bigint,
  run_order_id text,
  run_ends_at bigint,
  signal_since bigint,
  awaiting_start_at bigint,
  run_log_id bigint
);

create table if not exists public.machine_cycles (
  id bigint primary key,
  machine_id bigint not null,
  name text not null,
  pulses bigint not null,
  minutes bigint not null,
  enabled boolean not null,
  sort_order bigint not null
);

create table if not exists public.dryer_top_ups (
  id bigint primary key,
  machine_id bigint not null,
  name text not null,
  minutes bigint not null,
  pulses bigint not null,
  price bigint not null,
  enabled boolean not null,
  sort_order bigint not null
);

-- The machine log: every start, override, test, top-up and run without an order.
create table if not exists public.machine_unlocks (
  id bigint primary key,
  at bigint not null,
  machine_id bigint,
  machine_name text not null,
  machine_type text not null,
  hardware_channel bigint not null,
  order_id text,
  employee_user_id text,
  employee_name text not null,
  kind text not null,
  override_reason text,
  override_note text,
  result text not null,
  resolved_at bigint,
  charge bigint,
  cycle text,
  run_started_at bigint,
  run_ended_at bigint,
  checked_at bigint,
  checked_by_name text
);
create index if not exists machine_unlocks_at on public.machine_unlocks (at);

-- Row Level Security: accounts listed in cloud_members can read; only uploaders can write. The
-- anon key in the apps is public, so without these policies anyone could read the shop's data.
alter table public.cloud_members enable row level security;
drop policy if exists "members see themselves" on public.cloud_members;
create policy "members see themselves" on public.cloud_members
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.cloud_members from anon, authenticated;
grant select on public.cloud_members to authenticated;

do $$
declare
  shop_table text;
begin
  foreach shop_table in array array[
    'users', 'customers', 'inventory_items', 'orders', 'order_items', 'payments', 'expenses',
    'settings', 'machines', 'machine_cycles', 'dryer_top_ups', 'machine_unlocks'
  ] loop
    execute format('alter table public.%I enable row level security', shop_table);
    -- The policy from before roles let every member write; policies add up, so it must go.
    execute format('drop policy if exists "shop members" on public.%I', shop_table);
    execute format('drop policy if exists "members read" on public.%I', shop_table);
    execute format(
      'create policy "members read" on public.%I for select to authenticated '
      'using ((select public.is_shop_member()))',
      shop_table
    );
    execute format('drop policy if exists "uploader inserts" on public.%I', shop_table);
    execute format(
      'create policy "uploader inserts" on public.%I for insert to authenticated '
      'with check ((select public.is_shop_uploader()))',
      shop_table
    );
    execute format('drop policy if exists "uploader updates" on public.%I', shop_table);
    execute format(
      'create policy "uploader updates" on public.%I for update to authenticated '
      'using ((select public.is_shop_uploader())) with check ((select public.is_shop_uploader()))',
      shop_table
    );
    execute format('drop policy if exists "uploader deletes" on public.%I', shop_table);
    execute format(
      'create policy "uploader deletes" on public.%I for delete to authenticated '
      'using ((select public.is_shop_uploader()))',
      shop_table
    );
    execute format('revoke all on public.%I from anon', shop_table);
    execute format('grant select, insert, update, delete on public.%I to authenticated', shop_table);
  end loop;
end $$;

revoke all on function public.is_shop_member() from public, anon;
grant execute on function public.is_shop_member() to authenticated;
revoke all on function public.is_shop_uploader() from public, anon;
grant execute on function public.is_shop_uploader() to authenticated;

-- What each order still owes, for the monitoring app's unpaid list (PostgREST returns at most
-- 1000 rows a request, so summing payments in the app would need every payment). Security
-- invoker: the reader's own access to orders and payments applies.
create or replace view public.order_balances with (security_invoker = true) as
select
  o.id,
  o.customer_id,
  o.placed_at,
  o.service,
  o.load_count,
  o.status,
  o.total,
  o.voided_at,
  coalesce(p.paid, 0)::bigint as paid,
  greatest(o.total - coalesce(p.paid, 0), 0)::bigint as balance
from public.orders o
left join (
  select order_id, sum(amount) as paid from public.payments group by order_id
) p on p.order_id = o.id;
revoke all on public.order_balances from anon;
grant select on public.order_balances to authenticated;

-- Live updates for the monitoring app: Supabase Realtime sends a change event for these tables,
-- which the app takes only as a cue to read again. Realtime applies each table's select policy
-- to insert and update events, so only cloud_members receive them. Delete events skip RLS (they
-- carry just the deleted row's primary key), which is why the users and settings tables stay out.
do $$
declare
  live_table text;
begin
  foreach live_table in array array[
    'customers', 'orders', 'payments', 'expenses', 'machines', 'machine_unlocks'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = live_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', live_table);
    end if;
  end loop;
end $$;
