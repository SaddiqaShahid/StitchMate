-- ═══════════════════════════════════════════════════════════════════════
--  StitchMate — Order Marketplace Schema
--  Run in Supabase Dashboard → SQL Editor
-- ═══════════════════════════════════════════════════════════════════════

-- ── 1. Orders ────────────────────────────────────────────────────────────────
create table if not exists public.orders (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid references auth.users(id) not null,
  fabric_batch_id        text,
  design_result_id       uuid,
  selected_design_names  text,
  design_description     text,
  neckline               text,
  tryon_image_data       text,           -- base64 of virtual try-on result
  fabric_summary         text,
  order_notes            text,
  delivery_preference    text default 'normal', -- 'urgent' | 'normal' | 'flexible'
  preferred_delivery_date date,
  status                 text default 'posted_for_bidding',
  -- status values:
  --   posted_for_bidding → bidding → accepted → confirmed → in_progress → completed | cancelled
  accepted_bid_id        uuid,
  created_at             timestamptz default now(),
  updated_at             timestamptz default now()
);

alter table public.orders disable row level security;

-- ── 2. Order Bids ─────────────────────────────────────────────────────────────
create table if not exists public.order_bids (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid references public.orders(id) on delete cascade not null,
  tailor_id         uuid references auth.users(id) not null,
  tailor_name       text,
  tailor_shop_name  text,
  amount            numeric not null,
  estimated_days    integer not null,
  message           text,
  status            text default 'pending',
  -- status values: pending | customer_countered | accepted | rejected
  counter_amount    numeric,          -- customer's counter-offer amount
  counter_message   text,             -- customer's counter-offer message
  created_at        timestamptz default now(),
  updated_at        timestamptz default now()
);

alter table public.order_bids disable row level security;

-- ── 3. Confirmed Orders ───────────────────────────────────────────────────────
create table if not exists public.confirmed_orders (
  id                      uuid primary key default gen_random_uuid(),
  order_id                uuid references public.orders(id) not null,
  bid_id                  uuid references public.order_bids(id) not null,
  user_id                 uuid references auth.users(id) not null,
  tailor_id               uuid references auth.users(id) not null,
  tailor_name             text,
  tailor_shop_name        text,
  final_amount            numeric not null,
  selected_design_names   text,
  design_description      text,
  neckline                text,
  fabric_batch_id         text,
  fabric_summary          text,
  -- Measurements
  chest                   numeric,
  waist                   numeric,
  hips                    numeric,
  garment_length          numeric,
  shoulder                numeric,
  sleeves                 text,
  measurement_neckline    text,
  measurement_notes       text,
  -- Logistics
  logistics_type          text,      -- 'home_pickup' | 'self_drop' | 'tailor_delivery'
  delivery_address        text,
  -- Payment
  payment_method          text,      -- 'card' | 'jazzcash' | 'easypaisa'
  payment_status          text default 'pending',
  -- Progress
  status                  text default 'pending',
  -- status values: pending | in_progress | completed | delivered
  preferred_delivery_date date,
  estimated_delivery_date date,
  created_at              timestamptz default now(),
  updated_at              timestamptz default now()
);

alter table public.confirmed_orders disable row level security;
