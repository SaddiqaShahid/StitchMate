-- Add new fields to tailor_applications for enhanced onboarding flow
ALTER TABLE public.tailor_applications
  ADD COLUMN IF NOT EXISTS tailor_name TEXT,
  ADD COLUMN IF NOT EXISTS cnic_number TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS shop_logo_url TEXT,
  ADD COLUMN IF NOT EXISTS sample_work_urls TEXT[];

-- Function to directly assign tailor role after self-onboarding
CREATE OR REPLACE FUNCTION public.assign_tailor_role(_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.user_roles WHERE user_id = _user_id AND role = 'user';
  INSERT INTO public.user_roles (user_id, role) VALUES (_user_id, 'tailor')
  ON CONFLICT (user_id, role) DO NOTHING;
END;
$$;

-- Trigger: auto-assign tailor role when application is inserted with status='approved'
CREATE OR REPLACE FUNCTION public.on_tailor_application_approved()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'approved' THEN
    DELETE FROM public.user_roles WHERE user_id = NEW.user_id AND role = 'user';
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.user_id, 'tailor')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_tailor_application_approved ON public.tailor_applications;
CREATE TRIGGER trigger_tailor_application_approved
  AFTER INSERT OR UPDATE ON public.tailor_applications
  FOR EACH ROW
  WHEN (NEW.status = 'approved')
  EXECUTE FUNCTION public.on_tailor_application_approved();
