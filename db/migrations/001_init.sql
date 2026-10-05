-- ============================================================================
-- Sntino Cleaners — PostgreSQL Database Schema
-- Compatible with local PostgreSQL and cloud-hosted PostgreSQL instances.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Sequences
CREATE SEQUENCE IF NOT EXISTS order_no_seq;

-- Auto-generated human-friendly order numbers: SNT-<YYYY>-<0001>
CREATE OR REPLACE FUNCTION gen_order_no()
RETURNS TEXT
LANGUAGE sql
VOLATILE
AS $$
  SELECT 'SNT-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('order_no_seq')::text, 4, '0')
$$;

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  new.updated_at := now();
  RETURN new;
END;
$$;

-- ---------------------------------------------------------------------------
-- 1. Users Table (Core authentication with bcrypt password hashes)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS users_touch_updated_at ON users;
CREATE TRIGGER users_touch_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ---------------------------------------------------------------------------
-- 2. Services Catalog Table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  base_price NUMERIC(10, 2) NOT NULL CHECK (base_price >= 0),
  unit TEXT NOT NULL DEFAULT 'item',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS services_touch_updated_at ON services;
CREATE TRIGGER services_touch_updated_at
  BEFORE UPDATE ON services
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Customers Profile Table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL, -- Stored as normalized digits
  email TEXT,
  address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS customers_phone_idx ON customers (phone);
CREATE INDEX IF NOT EXISTS customers_email_idx ON customers (email);

DROP TRIGGER IF EXISTS customers_touch_updated_at ON customers;
CREATE TRIGGER customers_touch_updated_at
  BEFORE UPDATE ON customers
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Orders Table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_no TEXT NOT NULL UNIQUE DEFAULT gen_order_no(),
  customer_id UUID NOT NULL REFERENCES customers(id),
  status TEXT NOT NULL DEFAULT 'received'
    CHECK (status IN ('received', 'cleaning', 'ready', 'delivered', 'cancelled')),
  pickup_date DATE NOT NULL,
  pickup_time_window TEXT NOT NULL,
  special_instructions TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS orders_created_at_desc_idx ON orders (created_at DESC);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders (status);
CREATE INDEX IF NOT EXISTS orders_customer_idx ON orders (customer_id);

DROP TRIGGER IF EXISTS orders_touch_updated_at ON orders;
CREATE TRIGGER orders_touch_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Order Items Table (Snapshot unit price at booking time)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES services(id),
  garment_label TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items (order_id);

-- ---------------------------------------------------------------------------
-- 6. Order Status History Timeline
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL
    CHECK (status IN ('received', 'cleaning', 'ready', 'delivered', 'cancelled')),
  note TEXT,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS order_status_history_order_idx ON order_status_history (order_id);

-- ---------------------------------------------------------------------------
-- 7. Search Indexes (Trigram Indexing for Fast Partial Searches)
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS orders_order_no_trgm_idx ON orders USING gin (order_no gin_trgm_ops);
CREATE INDEX IF NOT EXISTS customers_full_name_trgm_idx ON customers USING gin (full_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS customers_phone_trgm_idx ON customers USING gin (phone gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- 8. Seed Initial Services Data
-- ---------------------------------------------------------------------------
INSERT INTO services (name, description, base_price, unit, is_active)
VALUES
  ('Wash & Fold (per lb)',   'Machine wash, dry and neatly folded laundry.',                       1.75,  'lb',    true),
  ('Shirt Laundering',       'Laundered and pressed dress shirt on a hanger.',                     3.25,  'shirt', true),
  ('Suit (2-piece)',         'Dry cleaned and pressed with spot treatment.',                      14.00, 'suit',  true),
  ('Dress / Gown',           'Gentle dry cleaning for delicate dresses and gowns.',                16.00, 'item',  true),
  ('Comforter / Duvet',      'Large-capacity cleaning for bedding.',                               22.00, 'item',  true),
  ('Coat / Jacket',          'Dry cleaning for coats, blazers and jackets.',                       13.50, 'item',  true),
  ('Pants / Trousers',       'Pressed trousers or casual pants.',                                   7.00,  'pair',  true),
  ('Alterations',            'Hemming, tailoring and repairs (quote at drop-off).',                10.00, 'item',  true)
ON CONFLICT (name) DO NOTHING;
