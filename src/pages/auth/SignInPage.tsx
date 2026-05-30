import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { AnimatedInput } from '@/components/ui/AnimatedInput';
import { GlassmorphicCard } from '@/components/ui/GlassmorphicCard';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { Eye, EyeOff, Scissors, Mail, Lock, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { useTranslation } from '@/hooks/useTranslation';
import { useLanguage } from '@/contexts/LanguageContext';
import LanguageSwitcher from '@/components/LanguageSwitcher';

const signInSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const SignInPage = () => {
  const { login, isAuthenticated, role, userProfile, signInWithGoogle, isLoading } = useAuth();
  const navigate = useNavigate();
  const t = useTranslation();
  const { isRTL } = useLanguage();
  const emailInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  useEffect(() => {
    if (!isAuthenticated || isLoading) return;
    if (role === null) return;
    const dashboardPath =
      role === 'admin' ? '/admin' : role === 'tailor' ? '/tailor' : '/dashboard';
    navigate(dashboardPath, { replace: true });
  }, [isAuthenticated, isLoading, role, navigate]);

  // Focus email input when Sign In page is shown (e.g. after language selection)
  useEffect(() => {
    if (isLoading) return;
    const timer = setTimeout(() => emailInputRef.current?.focus(), 300);
    return () => clearTimeout(timer);
  }, [isLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    // Validate form data
    const result = signInSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: { email?: string; password?: string } = {};
      result.error.errors.forEach((err) => {
        if (err.path[0] === 'email') fieldErrors.email = err.message;
        if (err.path[0] === 'password') fieldErrors.password = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setIsSubmitting(true);

    const { data, error } = await login(formData.email, formData.password);

    if (error) {
      toast.error(error);
      setIsSubmitting(false);
      return;
    }

    if (data?.user) {
      const fullName = userProfile?.fullName || data.user.fullName || '';
      const username = userProfile?.username || data.user.username || '';
      toast.success(`${t('welcomeBack')}, ${fullName || username || 'User'}!`);
      
      // Redirect will happen automatically via useEffect when isAuthenticated changes
    }

    setIsSubmitting(false);
  };

  const handleGoogleSignIn = async () => {
    try {
      setIsGoogleSigningIn(true);
      const { error } = await signInWithGoogle();
      if (error) {
        console.error('Google sign-in error:', error);
        const errorMessage = typeof error === 'string' ? error : ((error as { message?: string })?.message || JSON.stringify(error));
        toast.error(`Google sign-in failed: ${errorMessage}`);
        setIsGoogleSigningIn(false);
      } else {
        // OAuth redirect will happen automatically
        toast.info('Redirecting to Google...');
      }
    } catch (error: any) {
      console.error('Google sign-in exception:', error);
      const errorMessage = error?.message || (typeof error === 'string' ? error : 'Unknown error');
      toast.error(`Google sign-in failed: ${errorMessage}`);
      setIsGoogleSigningIn(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!formData.email) {
      toast.error(t('enterEmailFirst'));
      return;
    }

    const { resetPassword } = await import('@/contexts/AuthContext').then((m) => {
      return {
        resetPassword: async (email: string) => {
          const { supabase } = await import('@/integrations/supabase/client');
          const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}/auth?mode=reset`,
          });
          return { error: error?.message || null };
        },
      };
    });

    const { error } = await resetPassword(formData.email);

    if (error) toast.error(error);
    else {
      toast.success('Password reset email sent! Check your inbox.');
      setShowForgotPassword(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[#8B1538] p-4 overflow-hidden">
      <AnimatedBackground />

      <GlassmorphicCard className="w-full max-w-md p-8 relative z-10">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-white">{t('welcomeBack')}</h1>
          <p className="text-white/80 mt-2">{t('signInSubtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="relative">
            <AnimatedInput
              ref={emailInputRef}
              label={t('email')}
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              error={errors.email}
              autoComplete="email"
              dir={isRTL ? 'ltr' : undefined}
            />
            <Mail className="absolute right-4 top-4 w-4 h-4 text-muted-foreground" />
          </div>

          <div className="relative">
            <AnimatedInput
              label={t('password')}
              type={showPassword ? 'text' : 'password'}
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              error={errors.password}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-4 top-4 text-muted-foreground hover:text-foreground transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleForgotPassword}
              className="text-sm text-[#D4A017] hover:text-[#E6B31E] transition-colors"
            >
              {t('forgotPassword')}
            </button>
          </div>

          <Button type="submit" className="w-full h-12 text-base font-medium" disabled={isSubmitting}>
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                {t('signingIn')}
              </span>
            ) : (
              <span className="flex items-center gap-2">
                {t('signIn')}
                <ArrowRight className="w-4 h-4" />
              </span>
            )}
          </Button>
        </form>

        {/* Google Sign-In Button */}
        <div className="mt-6">
          <Button
            type="button"
            variant="outline"
            className="w-full h-12 flex items-center justify-center gap-3 border-white/20 hover:bg-white/10"
            onClick={handleGoogleSignIn}
            disabled={isSubmitting || isGoogleSigningIn}
          >
            {isGoogleSigningIn ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Redirecting to Google...</span>
              </>
            ) : (
              <>
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <span>{t('signInWithGoogle')}</span>
              </>
            )}
          </Button>
        </div>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-white/20" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-3 text-white/70">{t('newToStitchMate')}</span>
          </div>
        </div>

        <div className="space-y-3">
          <Link to="/signup">
            <Button variant="outline" className="w-full h-11">
              {t('createAnAccount')}
            </Button>
          </Link>

          <Link to="/tailor-intro">
            <Button variant="ghost" className="w-full h-11 text-muted-foreground">
              <Scissors className="w-4 h-4 mr-2" />
              {t('signInAsTailor')}
            </Button>
          </Link>
        </div>

        <div className="text-center mt-6 space-y-3">
          <div className="flex justify-center">
            <LanguageSwitcher variant="pill" />
          </div>
          <Link to="/" className="text-sm text-white/70 hover:text-white transition-colors block">
            {t('backToHome')}
          </Link>
        </div>
      </GlassmorphicCard>
    </div>
  );
};

export default SignInPage;