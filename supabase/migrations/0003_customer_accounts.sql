-- ============================================================================
-- Sntino Cleaners — customer accounts
--
-- Links `public.customers` rows to Supabase Auth users so a logged-in customer
-- can see their own orders on an account dashboard. Existing guest rows keep
-- user_id NULL (harmless); a sign-up adopts them by phone/email match.
--
-- Run this in the Supabase SQL editor (or `supabase db push`) once.
-- ============================================================================

alter table public.customers
  add column if not exists user_id uuid references auth.users (id) on delete set null;

-- One customer row per auth user. Partial index so legacy guest rows (NULL)
-- are unaffected while still allowing multiple NULLs.
create unique index if not exists customers_user_id_idx
  on public.customers (user_id)
  where user_id is not null;
