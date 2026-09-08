-- ============================================================================
-- Sntino Cleaners — initial schema, RLS and helpers
--
-- Run this in the Supabase SQL editor (or `supabase db push`) exactly once,
-- then run 0002_seed_services.sql. See the README for full setup steps.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Sequences & functions used by column defaults (must exist before tables)
-- ---------------------------------------------------------------------------

create sequence if not exists public.order_no_seq;

-- Friendly public order numbers: SNT-<year>-<0001>
create or replace function public.gen_order_no()
returns text
language sql
volatile
as $$
  select 'SNT-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.order_no_seq')::text, 4, '0')
$$;

-- Keeps updated_at fresh on UPDATE.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.services (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  description text,
  base_price  numeric(10, 2) not null check (base_price >= 0),
  unit        text not null default 'item',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

drop trigger if exists services_touch_updated_at on public.services;
create trigger services_touch_updated_at
  before update on public.services
  for each row execute function public.touch_updated_at();

create table if not exists public.customers (
  id         uuid primary key default gen_random_uuid(),
  full_name  text not null,
  phone      text not null,            -- stored as digits (normalized in app)
  email      text,
  address    text,
  created_at timestamptz not null default now()
);

create index if not exists customers_phone_idx on public.customers (phone);

create table if not exists public.orders (
  id                    uuid primary key default gen_random_uuid(),
  order_no              text not null unique default public.gen_order_no(),
  customer_id           uuid not null references public.customers (id),
  status                text not null default 'received'
                        check (status in ('received', 'cleaning', 'ready', 'delivered', 'cancelled')),
  pickup_date           date not null,
  pickup_time_window    text not null,
  special_instructions  text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

drop trigger if exists orders_touch_updated_at on public.orders;
create trigger orders_touch_updated_at
  before update on public.orders
  for each row execute function public.touch_updated_at();

create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_customer_idx on public.orders (customer_id);

create table if not exists public.order_items (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders (id) on delete cascade,
  service_id   uuid not null references public.services (id),
  garment_label text not null,
  quantity     integer not null check (quantity > 0),
  unit_price   numeric(10, 2) not null,  -- price snapshot at booking time
  created_at   timestamptz not null default now()
);

create index if not exists order_items_order_idx on public.order_items (order_id);

create table if not exists public.order_status_history (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders (id) on delete cascade,
  status     text not null
             check (status in ('received', 'cleaning', 'ready', 'delivered', 'cancelled')),
  note       text,
  changed_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

create index if not exists order_status_history_order_idx
  on public.order_status_history (order_id);

-- Staff accounts (join to Supabase Auth users).
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  created_at timestamptz not null default now()
);

-- Returns true when the current auth user is a member of public.admins.
-- Defined after the admins table so SQL body validation passes at creation time.
-- SECURITY DEFINER so policy checks don't recurse into RLS on admins itself.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid())
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
-- Anonymous users get NO access to any table (all public flows go through the
-- server-side service-role client, which validates input in code). Logged-in
-- members of `admins` get full access. RLS predicates use is_admin() so there
-- is no recursive policy evaluation.
-- ---------------------------------------------------------------------------

alter table public.services            enable row level security;
alter table public.customers           enable row level security;
alter table public.orders              enable row level security;
alter table public.order_items         enable row level security;
alter table public.order_status_history enable row level security;
alter table public.admins              enable row level security;

drop policy if exists "Admins can manage services" on public.services;
create policy "Admins can manage services"
  on public.services for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can manage customers" on public.customers;
create policy "Admins can manage customers"
  on public.customers for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can manage orders" on public.orders;
create policy "Admins can manage orders"
  on public.orders for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can manage order items" on public.order_items;
create policy "Admins can manage order items"
  on public.order_items for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can manage history" on public.order_status_history;
create policy "Admins can manage history"
  on public.order_status_history for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can manage admins" on public.admins;
create policy "Admins can manage admins"
  on public.admins for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
