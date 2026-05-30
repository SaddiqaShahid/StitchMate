-- ============================================================
-- StitchMate – Design Feasibility Results
-- Run ONCE in Supabase Dashboard → SQL Editor → New query
-- ============================================================

CREATE TABLE IF NOT EXISTS public.design_feasibility_results (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  fabric_batch_id text,
  feasible        boolean NOT NULL,
  reason          text NOT NULL,
  design_description text,
  selected_design_ids text,   -- JSON array stored as text
  selected_design_names text, -- human-readable, comma-separated
  neckline        text,
  meas_card_text  text,
  created_at      timestamptz DEFAULT now()
);

-- Index for fast per-user lookups
CREATE INDEX IF NOT EXISTS idx_dfr_user_id ON public.design_feasibility_results(user_id);

-- Disable RLS (consistent with Fabric table approach)
ALTER TABLE public.design_feasibility_results DISABLE ROW LEVEL SECURITY;
