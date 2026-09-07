-- ============================================================================
-- Sntino Cleaners — seed the services price list.
-- Kept in sync with the fallback list in src/lib/site.ts so the live site and
-- the pre-database preview look the same. Idempotent.
-- ============================================================================

insert into public.services (name, description, base_price, unit, is_active)
values
  ('Wash & Fold (per lb)',   'Machine wash, dry and neatly folded laundry.',                       1.75,  'lb',    true),
  ('Shirt Laundering',       'Laundered and pressed dress shirt on a hanger.',                     3.25,  'shirt', true),
  ('Suit (2-piece)',         'Dry cleaned and pressed with spot treatment.',                      14.00, 'suit',  true),
  ('Dress / Gown',           'Gentle dry cleaning for delicate dresses and gowns.',                16.00, 'item',  true),
  ('Comforter / Duvet',      'Large-capacity cleaning for bedding.',                               22.00, 'item',  true),
  ('Coat / Jacket',          'Dry cleaning for coats, blazers and jackets.',                       13.50, 'item',  true),
  ('Pants / Trousers',       'Pressed trousers or casual pants.',                                   7.00,  'pair',  true),
  ('Alterations',            'Hemming, tailoring and repairs (quote at drop-off).',                10.00, 'item',  true)
on conflict (name) do nothing;
