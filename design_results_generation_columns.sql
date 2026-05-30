-- Optional migration: studio generated dress persistence
-- Run in Supabase SQL Editor if you want DB-backed preview URLs

ALTER TABLE public.design_feasibility_results
  ADD COLUMN IF NOT EXISTS generated_preview_url text,
  ADD COLUMN IF NOT EXISTS refined_prompt text,
  ADD COLUMN IF NOT EXISTS design_attributes text;
