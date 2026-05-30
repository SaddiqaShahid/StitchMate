-- Allow authenticated users to call assign_tailor_role (for self-onboarding)
GRANT EXECUTE ON FUNCTION public.assign_tailor_role(UUID) TO authenticated;
