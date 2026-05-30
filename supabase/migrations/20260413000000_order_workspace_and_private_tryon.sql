-- Commercial ordering source tracking
alter table if exists public.orders
  add column if not exists order_source text check (order_source in ('AI_DESIGN', 'MANUAL'));

-- Private virtual try-on storage (isolated from commercial orders)
create table if not exists public.tryon_results_private (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  input_image text,
  tryon_output text not null,
  accessories_applied text[] default '{}',
  created_at timestamptz not null default now()
);

alter table public.tryon_results_private enable row level security;

create policy if not exists "Users can read own private try-on results"
  on public.tryon_results_private
  for select
  using (auth.uid() = user_id);

create policy if not exists "Users can insert own private try-on results"
  on public.tryon_results_private
  for insert
  with check (auth.uid() = user_id);
