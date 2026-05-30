import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { GlassmorphicCard } from '@/components/ui/GlassmorphicCard';
import { MailCheck, ArrowRight, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useTranslation } from '@/hooks/useTranslation';
import { useAuth } from '@/contexts/AuthContext';
import { setTokens } from '@/lib/api';

const OTP_LENGTH = 6;
const RESEND_COOLDOWN = 60;

/** Never let a hung Supabase call block the UI forever (common with updateUser right after OTP). */
function withTimeout<T>(pending: PromiseLike<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), ms);
    Promise.resolve(pending)
      .then((v) => {
        clearTimeout(t);
        resolve(v);
      })
      .catch(() => {
        clearTimeout(t);
        resolve(null);
      });
  });
}

function getRegData() {
  try {
    const raw = sessionStorage.getItem('tailor_registration');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const TailorOTPPage = () => {
  const navigate = useNavigate();
  const t = useTranslation();
  const { refreshUserFromSupabase } = useAuth();
  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [isVerifying, setIsVerifying] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const regData = getRegData();

  useEffect(() => {
    if (!regData?.email) {
      toast.error('Session expired. Please register again.');
      navigate('/tailor-register');
      return;
    }
    setTimeout(() => inputRefs.current[0]?.focus(), 150);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleInput = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...otp];
    next[index] = digit;
    setOtp(next);
    if (digit && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (otp[index]) {
        const next = [...otp];
        next[index] = '';
        setOtp(next);
      } else if (index > 0) {
        inputRefs.current[index - 1]?.focus();
      }
    }
    if (e.key === 'ArrowLeft' && index > 0) inputRefs.current[index - 1]?.focus();
    if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) inputRefs.current[index + 1]?.focus();
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!digits) return;
    const next = Array(OTP_LENGTH).fill('');
    digits.split('').forEach((ch, i) => {
      next[i] = ch;
    });
    setOtp(next);
    inputRefs.current[Math.min(digits.length, OTP_LENGTH - 1)]?.focus();
  };

  const handleVerify = async () => {
    const token = otp.join('');
    const data = getRegData();

    if (!data?.email) {
      toast.error('Session expired. Please register again.');
      return;
    }
    if (token.length !== OTP_LENGTH) {
      toast.error('Please enter all 6 digits');
      return;
    }

    setIsVerifying(true);
    let willRedirect = false;

    try {
      // Do not wrap verifyOtp in withTimeout: rejections become null and show a fake "timed out" message.
      let attempt = await supabase.auth.verifyOtp({
        email: data.email,
        token,
        type: 'email',
      });

      if (attempt.error) {
        attempt = await supabase.auth.verifyOtp({
          email: data.email,
          token,
          type: 'signup',
        });
      }

      if (attempt.error) {
        const msg = attempt.error.message?.toLowerCase() || '';
        if (msg.includes('expired')) {
          toast.error('OTP expired. Click "Resend OTP" to get a new one.');
        } else if (msg.includes('invalid') || msg.includes('not found')) {
          toast.error('Incorrect OTP. Please check your email and try again.');
        } else {
          toast.error(attempt.error.message || 'Verification failed.');
        }
        return;
      }

      const userId = attempt.data?.user?.id ?? attempt.data?.session?.user?.id;
      let accessToken = attempt.data?.session?.access_token;

      if (!accessToken) {
        const { data: sd } = await supabase.auth.getSession();
        accessToken = sd?.session?.access_token ?? undefined;
      }

      if (!userId || !accessToken) {
        toast.error('Could not start your session after verification. Please try again.');
        return;
      }

      const rpcOutcome = await withTimeout(
        supabase.rpc('assign_tailor_role', { _user_id: userId }),
        12000
      );
      if (!rpcOutcome) {
        console.warn('[TailorOTP] assign_tailor_role timed out');
      } else if (rpcOutcome.error) {
        console.warn('assign_tailor_role failed, trying upsert:', rpcOutcome.error);
        const upsert = await withTimeout(
          supabase
            .from('user_roles')
            .upsert({ user_id: userId, role: 'tailor' as const }, { onConflict: 'user_id,role' }),
          8000
        );
        if (upsert?.error) console.warn('user_roles upsert:', upsert.error);
      }

      if (data.cnic) {
        const prof = await withTimeout(
          supabase.from('tailor_profiles').upsert({
            id: userId,
            full_name: data.fullName,
            phone: data.phone,
            cnic_number: data.cnic,
            cnic_status: 'pending',
          }),
          10000
        );
        if (!prof) console.warn('[TailorOTP] tailor_profiles upsert timed out');
        else if (prof.error) console.warn('tailor_profiles upsert:', prof.error);
      }

      if (data.password) {
        const pw = await withTimeout(supabase.auth.updateUser({ password: data.password }), 15000);
        if (!pw) {
          console.warn('[TailorOTP] updateUser(password) timed out — continuing to shop setup');
          toast.message('Email verified', {
            description: 'Set your password from account settings if sign-in with password fails.',
          });
        } else if (pw.error) {
          toast.message('Email verified', {
            description: pw.error.message || 'You can set your password later in settings.',
          });
        }
      }

      if (accessToken) {
        setTokens(accessToken, attempt.data?.session?.refresh_token ?? '');
      }
      await refreshUserFromSupabase();

      sessionStorage.removeItem('tailor_registration');
      setIsVerified(true);
      toast.success('Email verified successfully! 🎉');
      willRedirect = true;
      navigate('/tailor-shop-setup', { replace: true });
    } catch (err: unknown) {
      console.error('TailorOTP verify exception:', err);
      toast.error(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      if (!willRedirect) setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    const data = getRegData();
    if (!data?.email || cooldown > 0) return;

    setIsResending(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: data.email,
        options: {
          shouldCreateUser: true,
          data: { full_name: data.fullName, phone: data.phone, role: 'tailor' },
        },
      });

      if (error) {
        toast.error(error.message || 'Failed to resend OTP');
      } else {
        toast.success('New OTP sent! Check your email.');
        setCooldown(RESEND_COOLDOWN);
        setOtp(Array(OTP_LENGTH).fill(''));
        setTimeout(() => inputRefs.current[0]?.focus(), 50);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to resend OTP');
    } finally {
      setIsResending(false);
    }
  };

  const maskedEmail = regData?.email
    ? regData.email.replace(
        /(.{2})(.*)(@.*)/,
        (_: string, a: string, b: string, c: string) => a + '*'.repeat(Math.max(b.length, 1)) + c
      )
    : '';

  const otpComplete = otp.every((d) => d !== '');

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[#8B1538] p-4 overflow-hidden">
      <GlassmorphicCard className="w-full max-w-md p-8 relative z-10">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-emerald-400/10 rounded-2xl mb-4 border border-emerald-400/20">
            <MailCheck className="w-8 h-8 text-emerald-400" />
          </div>
          <h1 className="text-2xl font-bold text-white">{t('verifyEmail')}</h1>
          <p className="text-white/70 mt-2 text-sm">{t('verifyEmailSubtitle')}</p>
          <p className="text-[#D4A017] font-semibold text-sm mt-1">{maskedEmail}</p>
          <p className="text-white/40 text-xs mt-1">Enter the 6-digit code from your email</p>
        </div>

        <div className="flex justify-center gap-2 sm:gap-3 mb-8" onPaste={handlePaste}>
          {otp.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              autoComplete="one-time-code"
              onChange={(e) => handleInput(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              disabled={isVerifying || isVerified}
              className={[
                'w-12 h-14 sm:w-14 sm:h-16 text-center text-xl sm:text-2xl font-bold',
                'rounded-xl border-2 bg-white/5 text-white outline-none transition-all',
                'disabled:opacity-50 disabled:cursor-not-allowed',
                digit ? 'border-[#D4A017] bg-[#D4A017]/10' : 'border-white/20',
                'focus:border-[#D4A017] focus:bg-[#D4A017]/5',
              ].join(' ')}
            />
          ))}
        </div>

        <Button
          onClick={handleVerify}
          className="w-full h-12 text-base font-semibold mb-4"
          disabled={isVerifying || !otpComplete || isVerified}
        >
          {isVerifying ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin block" />
              {t('verifying')}
            </span>
          ) : isVerified ? (
            <span>✅ Verified! Redirecting...</span>
          ) : (
            <span className="flex items-center gap-2">
              {t('verifyOtp')} <ArrowRight className="w-4 h-4" />
            </span>
          )}
        </Button>

        <div className="text-center mb-5">
          {cooldown > 0 ? (
            <p className="text-sm text-white/50">
              {t('resendIn')}{' '}
              <span className="text-[#D4A017] font-semibold tabular-nums">
                {cooldown}
                {t('seconds')}
              </span>
            </p>
          ) : (
            <button
              type="button"
              onClick={handleResend}
              disabled={isResending}
              className="text-sm text-[#D4A017] hover:text-[#E6B31E] transition-colors inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isResending ? 'animate-spin' : ''}`} />
              {isResending ? t('loading') : t('resendOtp')}
            </button>
          )}
        </div>

        <div className="text-center space-y-1">
          <p className="text-xs text-white/40">Check spam/junk folder if you don&apos;t see it.</p>
          <Link
            to="/tailor-register"
            className="text-sm text-white/50 hover:text-white/80 transition-colors block mt-2"
          >
            ← Use a different email
          </Link>
        </div>
      </GlassmorphicCard>
    </div>
  );
};

export default TailorOTPPage;
