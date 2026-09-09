-- ============================================================================
-- Sntino Cleaners — admin order search in the database
--
-- Replaces the application-side dashboard window. Previously the admin
-- dashboard fetched the most recent ~1,000 orders and filtered/counted them in
-- JavaScript, which meant:
--   * orders past the window were invisible to name/phone search,
--   * stat-card counts were counts *of the window*, not of the table,
--   * an extra whole-table order_no lookup had to be merged back in by hand.
--
-- These two functions do the work in SQL instead, so search, counts and
-- pagination are exact at any table size.
--
-- SECURITY: both are SECURITY INVOKER (the default) — they run as the caller,
-- so the admin-only RLS policies from 0001_init.sql still apply. A signed-in
-- non-admin (or anon) calling these gets zero rows rather than data. Do NOT
-- change them to SECURITY DEFINER without adding an is_admin() guard.
--
-- Run this in the Supabase SQL editor (or `supabase db push`) once.
-- ============================================================================

-- Trigram indexes make the `ilike '%term%'` searches below index-assisted
-- rather than sequential scans.
create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

-- The dashboard's default ordering (newest first) and its pagination.
create index if not exists orders_created_at_desc_idx
  on public.orders (created_at desc);

-- Substring search targets.
create index if not exists orders_order_no_trgm_idx
  on public.orders using gin (order_no gin_trgm_ops);

create index if not exists customers_full_name_trgm_idx
  on public.customers using gin (full_name gin_trgm_ops);

create index if not exists customers_phone_trgm_idx
  on public.customers using gin (phone gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Escapes LIKE/ILIKE metacharacters so a search term containing % or _ is
-- matched literally instead of acting as a wildcard.
create or replace function public.like_escape(term text)
returns text
language sql
immutable
parallel safe
as $$
  select replace(replace(replace(coalesce(term, ''), '\', '\\'), '%', '\%'), '_', '\_')
$$;

-- ---------------------------------------------------------------------------
-- admin_search_orders — one page of matching orders, plus the exact total
-- ---------------------------------------------------------------------------
-- p_q      : free-text search over order no / customer name / phone.
--            Phone matches on digits only, so a formatted query still hits
--            rows stored in normalized (digits-only) form.
-- p_status : a single status, or NULL / 'all' for no status filter.
-- p_limit  / p_offset : page window.
--
-- `total_count` is the count of ALL matching rows (before limit/offset),
-- repeated on each row via a window function — so the caller gets the row page
-- and the pagination total in a single round trip.
-- ---------------------------------------------------------------------------
create or replace function public.admin_search_orders(
  p_q      text default null,
  p_status text default null,
  p_limit  integer default 25,
  p_offset integer default 0
)
returns table (
  id                   uuid,
  order_no             text,
  customer_id          uuid,
  status               text,
  pickup_date          date,
  pickup_time_window   text,
  special_instructions text,
  created_at           timestamptz,
  updated_at           timestamptz,
  customer_full_name   text,
  customer_phone       text,
  customer_email       text,
  customer_address     text,
  item_count           bigint,
  total_count          bigint
)
language sql
stable
as $$
  with params as (
    select
      nullif(btrim(coalesce(p_q, '')), '')                          as term,
      regexp_replace(coalesce(p_q, ''), '\D', '', 'g')              as digits,
      nullif(p_status, 'all')                                       as status_filter
  ),
  matched as (
    select
      o.id, o.order_no, o.customer_id, o.status, o.pickup_date,
      o.pickup_time_window, o.special_instructions, o.created_at, o.updated_at,
      c.full_name, c.phone, c.email, c.address
    from public.orders o
    join public.customers c on c.id = o.customer_id
    cross join params p
    where (p.status_filter is null or o.status = p.status_filter)
      and (
        p.term is null
        or o.order_no  ilike '%' || public.like_escape(p.term) || '%'
        or c.full_name ilike '%' || public.like_escape(p.term) || '%'
        or (length(p.digits) >= 3 and c.phone like '%' || public.like_escape(p.digits) || '%')
      )
  )
  select
    m.id, m.order_no, m.customer_id, m.status, m.pickup_date,
    m.pickup_time_window, m.special_instructions, m.created_at, m.updated_at,
    m.full_name, m.phone, m.email, m.address,
    coalesce(
      (select sum(oi.quantity) from public.order_items oi where oi.order_id = m.id),
      0
    )::bigint as item_count,
    count(*) over ()::bigint as total_count
  from matched m
  order by m.created_at desc
  limit  greatest(coalesce(p_limit, 25), 1)
  offset greatest(coalesce(p_offset, 0), 0)
$$;

-- ---------------------------------------------------------------------------
-- admin_order_stats — stat-card counts over the search-narrowed set
-- ---------------------------------------------------------------------------
-- Applies p_q but deliberately NOT a status filter, so the cards stay stable
-- while a status chip narrows the table below them (matching the existing UI).
--
-- p_tz is the business timezone used to decide what "today" means; the caller
-- passes it from site config so the count doesn't silently follow the database
-- server's timezone.
-- ---------------------------------------------------------------------------
create or replace function public.admin_order_stats(
  p_q  text default null,
  p_tz text default 'UTC'
)
returns table (
  received  bigint,
  cleaning  bigint,
  ready     bigint,
  delivered bigint,
  cancelled bigint,
  new_today bigint,
  total     bigint
)
language sql
stable
as $$
  with params as (
    select
      nullif(btrim(coalesce(p_q, '')), '')             as term,
      regexp_replace(coalesce(p_q, ''), '\D', '', 'g') as digits,
      coalesce(nullif(btrim(p_tz), ''), 'UTC')         as tz
  ),
  matched as (
    select o.status, o.created_at, p.tz
    from public.orders o
    join public.customers c on c.id = o.customer_id
    cross join params p
    where p.term is null
       or o.order_no  ilike '%' || public.like_escape(p.term) || '%'
       or c.full_name ilike '%' || public.like_escape(p.term) || '%'
       or (length(p.digits) >= 3 and c.phone like '%' || public.like_escape(p.digits) || '%')
  )
  select
    count(*) filter (where status = 'received')::bigint,
    count(*) filter (where status = 'cleaning')::bigint,
    count(*) filter (where status = 'ready')::bigint,
    count(*) filter (where status = 'delivered')::bigint,
    count(*) filter (where status = 'cancelled')::bigint,
    count(*) filter (
      where (created_at at time zone tz)::date = (now() at time zone tz)::date
    )::bigint,
    count(*)::bigint
  from matched
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
-- Anonymous visitors have no reason to call these. RLS would return them
-- nothing anyway, but revoking EXECUTE keeps the surface honest.

revoke execute on function public.admin_search_orders(text, text, integer, integer) from public, anon;
revoke execute on function public.admin_order_stats(text, text) from public, anon;

grant execute on function public.admin_search_orders(text, text, integer, integer) to authenticated, service_role;
grant execute on function public.admin_order_stats(text, text) to authenticated, service_role;
