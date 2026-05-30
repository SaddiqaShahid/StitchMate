import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { AnimatedInput } from '@/components/ui/AnimatedInput';
import { GlassmorphicCard } from '@/components/ui/GlassmorphicCard';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import {
  Eye,
  EyeOff,
  Scissors,
  Mail,
  User,
  ArrowRight,
  Phone,
  CreditCard,
  Lock,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { useTranslation } from '@/hooks/useTranslation';
import { useLanguage } from '@/contexts/LanguageContext';

const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Name too long'),
    phone: z
      .string()
      .trim()
      .min(10, 'Please enter a valid phone number')
      .max(15, 'Phone number too long')
      .regex(/^[0-9+\-\s()]+$/, 'Invalid phone number format'),
    email: z.string().trim().email('Please enter a valid email address'),
    cnic: z
      .string()
      .trim()
      .regex(/^\d{5}-\d{7}-\d{1}$/, 'CNIC format must be XXXXX-XXXXXXX-X'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  });

type FormData = {
  fullName: string;
  phone: string;
  email: string;
  cnic: string;
  password: string;
  confirmPassword: string;
};

const TailorRegisterPage = () => {
  const navigate = useNavigate();
  const t = useTranslation();
  const { isRTL } = useLanguage();

  const [formData, setFormData] = useState<FormData>({
    fullName: '',
    phone: '',
    email: '',
    cnic: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});

  const updateField = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleCnicChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    let formatted = digits;
    if (digits.length > 5) formatted = `${digits.slice(0, 5)}-${digits.slice(5)}`;
    if (digits.length > 12)
      formatted = `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12, 13)}`;
    updateField('cnic', formatted);
  };

  const passwordChecks = [
    { label: t('passwordMinLength'), ok: formData.password.length >= 8 },
    { label: t('passwordContainsUppercase'), ok: /[A-Z]/.test(formData.password) },
    { label: t('passwordContainsNumber'), ok: /[0-9]/.test(formData.password) },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = registerSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Partial<Record<keyof FormData, string>> = {};
      result.error.errors.forEach((err) => {
        const field = err.path[0] as keyof FormData;
        if (!fieldErrors[field]) fieldErrors[field] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setIsSubmitting(true);

    try {
      // ✅ signInWithOtp — yahi OTP email bhejta hai reliably
      const { error } = await supabase.auth.signInWithOtp({
        email: formData.email.trim(),
        options: {
          shouldCreateUser: true,
          data: {
            full_name: formData.fullName.trim(),
            phone: formData.phone.trim(),
            role: 'tailor',
          },
        },
      });

      if (error) {
        if (error.message.includes('rate limit')) {
          toast.error('Too many attempts. Please wait a few minutes and try again.');
        } else if (
          error.message.includes('not authorized') ||
          error.message.includes('Email address not authorized')
        ) {
          toast.error(
            'This email is not authorized. In Supabase free tier, add your email to the "Invited Users" list under Authentication → Users, OR enable Custom SMTP.'
          );
        } else {
          toast.error(error.message || 'Failed to send OTP. Please try again.');
        }
        setIsSubmitting(false);
        return;
      }

      // ✅ Save all data to sessionStorage — OTP page will use this
      sessionStorage.setItem(
        'tailor_registration',
        JSON.stringify({
          email: formData.email.trim(),
          fullName: formData.fullName.trim(),
          phone: formData.phone.trim(),
          cnic: formData.cnic.trim(),
          password: formData.password,
        })
      );

      toast.success('OTP sent! Check your email inbox (and spam folder).');
      navigate('/tailor-otp');
    } catch (err: any) {
      toast.error(err?.message || 'An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[#8B1538] p-4 overflow-hidden">
      <AnimatedBackground />

      <GlassmorphicCard className="w-full max-w-lg p-8 relative z-10">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-[#D4A017]/10 rounded-2xl mb-4 relative border border-[#D4A017]/20">
            <Scissors className="w-8 h-8 text-[#D4A017]" />
            <Sparkles className="w-4 h-4 text-[#D4A017] absolute -top-1 -right-1 animate-pulse" />
          </div>
          <h1 className="text-2xl font-bold text-white">{t('tailorRegisterTitle')}</h1>
          <p className="text-white/70 mt-1 text-sm">{t('tailorRegisterSubtitle')}</p>

          <div className="flex gap-2 mt-4 justify-center">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-1.5 rounded-full transition-all ${
                  s === 1 ? 'w-16 bg-[#D4A017]' : 'w-8 bg-white/20'
                }`}
              />
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <AnimatedInput
              label={t('fullName')}
              type="text"
              value={formData.fullName}
              onChange={(e) => updateField('fullName', e.target.value)}
              error={errors.fullName}
            />
            <User className="absolute right-4 top-4 w-4 h-4 text-muted-foreground pointer-events-none" />
          </div>

          <div className="relative">
            <AnimatedInput
              label={t('phone')}
              type="tel"
              value={formData.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              error={errors.phone}
            />
            <Phone className="absolute right-4 top-4 w-4 h-4 text-muted-foreground pointer-events-none" />
          </div>

          <div className="relative">
            <AnimatedInput
              label={t('email')}
              type="email"
              value={formData.email}
              onChange={(e) => updateField('email', e.target.value)}
              error={errors.email}
              dir={isRTL ? 'ltr' : undefined}
            />
            <Mail className="absolute right-4 top-4 w-4 h-4 text-muted-foreground pointer-events-none" />
          </div>

          <div className="relative">
            <AnimatedInput
              label={`${t('cnic')} (${t('cnicFormat')})`}
              type="text"
              inputMode="numeric"
              value={formData.cnic}
              onChange={(e) => handleCnicChange(e.target.value)}
              error={errors.cnic}
              maxLength={15}
            />
            <CreditCard className="absolute right-4 top-4 w-4 h-4 text-muted-foreground pointer-events-none" />
          </div>

          <div className="relative">
            <AnimatedInput
              label={t('password')}
              type={showPassword ? 'text' : 'password'}
              value={formData.password}
              onChange={(e) => updateField('password', e.target.value)}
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

          {formData.password && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 px-1">
              {passwordChecks.map((check) => (
                <span
                  key={check.label}
                  className={`flex items-center gap-1.5 text-xs transition-colors ${
                    check.ok ? 'text-emerald-400' : 'text-white/40'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      check.ok ? 'bg-emerald-400' : 'bg-white/30'
                    }`}
                  />
                  {check.label}
                </span>
              ))}
            </div>
          )}

          <div className="relative">
            <AnimatedInput
              label={t('confirmPassword')}
              type={showConfirmPassword ? 'text' : 'password'}
              value={formData.confirmPassword}
              onChange={(e) => updateField('confirmPassword', e.target.value)}
              error={errors.confirmPassword}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-4 top-4 text-muted-foreground hover:text-foreground transition-colors"
            >
              {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <Button
            type="submit"
            className="w-full h-12 text-base font-semibold mt-2"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                {t('registeringAccount')}
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Lock className="w-4 h-4" />
                {t('tailorRegisterTitle')}
                <ArrowRight className="w-4 h-4" />
              </span>
            )}
          </Button>
        </form>

        <div className="text-center mt-5 space-y-2">
          <p className="text-sm text-white/60">
            {t('alreadyTailorAccount')}{' '}
            <Link to="/auth" className="text-[#D4A017] hover:text-[#E6B31E] transition-colors">
              {t('signIn')}
            </Link>
          </p>
          <Link
            to="/tailor-intro"
            className="text-sm text-white/50 hover:text-white/80 transition-colors block"
          >
            {t('backToHome')}
          </Link>
        </div>
      </GlassmorphicCard>
    </div>
  );
};

export default TailorRegisterPage;