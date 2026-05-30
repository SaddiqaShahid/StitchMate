import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { resolvePrimaryRole } from '@/lib/authRoles';

/**
 * OAuth callback — session + role-aware redirect (tailor / admin / user).
 */
const OAuthCallback = () => {
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;

    const handleAuthCallback = async () => {
      try {
        await new Promise((resolve) => setTimeout(resolve, 500));

        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError || !session?.user) {
          if (mounted) {
            navigate('/auth?error=oauth_failed', { replace: true });
          }
          return;
        }

        const { data: roleRows } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', session.user.id);
        const primary = resolvePrimaryRole((roleRows ?? []).map((r) => r.role as string));

        if (mounted) {
          const path =
            primary === 'admin' ? '/admin' : primary === 'tailor' ? '/tailor' : '/dashboard';
          navigate(path, { replace: true });
        }
      } catch (error) {
        console.error('OAuth callback error:', error);
        if (mounted) {
          navigate('/auth?error=oauth_failed', { replace: true });
        }
      }
    };

    handleAuthCallback();

    return () => {
      mounted = false;
    };
  }, [navigate]);

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[#8B1538]">
      <AnimatedBackground />
      <div className="relative z-10 text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#D4A017] mx-auto mb-4"></div>
        <p className="text-white">Completing sign-in...</p>
      </div>
    </div>
  );
};

export default OAuthCallback;
