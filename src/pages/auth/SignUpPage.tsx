import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { AnimatedInput } from '@/components/ui/AnimatedInput';
import { GlassmorphicCard } from '@/components/ui/GlassmorphicCard';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { Eye, EyeOff, Scissors, Mail, Lock, User, ArrowRight, Sparkles, Check } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { useTranslation } from '@/hooks/useTranslation';
import { useLanguage } from '@/contexts/LanguageContext';

const signUpSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name must be less than 100 characters'),
  email: z.string().trim().email('Please enter a valid email address').max(255, 'Email must be less than 255 characters'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

const SignUpPage = () => {
  const { signup, isAuthenticated, isLoading, role } = useAuth();
  const navigate = useNavigate();
  const t = useTranslation();
  const { isRTL } = useLanguage();
  
  const [formData, setFormData] = useState({ 
    name: '', 
    email: '', 
    password: '', 
    confirmPassword: '' 
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isAuthenticated || isLoading) return;
    if (role === null) return;
    const path = role === 'admin' ? '/admin' : role === 'tailor' ? '/tailor' : '/dashboard';
    navigate(path, { replace: true });
  }, [isAuthenticated, isLoading, role, navigate]);

  const passwordRequirements = [
    { label: t('passwordMinLength'), met: formData.password.length >= 8 },
    { label: t('passwordContainsNumber'), met: /\d/.test(formData.password) },
    { label: t('passwordContainsUppercase'), met: /[A-Z]/.test(formData.password) },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    // Validate form data
    const result = signUpSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        const field = err.path[0] as string;
        fieldErrors[field] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setIsSubmitting(true);
    
    const { error } = await signup(formData.name, formData.email, formData.password);
    
    if (error) {
      toast.error(error);
      setIsSubmitting(false);
    } else {
      toast.success('Account created successfully! Welcome to StitchMate!');
      // Redirect will happen automatically via useEffect when isAuthenticated changes
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[rgba(139,21,56,1)] p-4 overflow-hidden">
      <AnimatedBackground />
      
      <GlassmorphicCard className="w-full max-w-md p-8 relative z-10">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-white">{t('createYourAccount')}</h1>
          <p className="text-white/80 mt-2">{t('signUpSubtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <AnimatedInput
              label={t('fullName')}
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              error={errors.name}
            />
            <User className="absolute right-4 top-4 w-4 h-4 text-muted-foreground" />
          </div>

          <div className="relative">
            <AnimatedInput
              label={t('email')}
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              error={errors.email}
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

          {formData.password && (
            <div className="space-y-1.5 px-1">
              {passwordRequirements.map((req, index) => (
                <div
                  key={index}
                  className={`flex items-center gap-2 text-xs transition-colors ${
                    req.met ? 'text-[#D4A017]' : 'text-white/60'
                  }`}
                >
                  <Check className={`w-3 h-3 ${req.met ? 'opacity-100' : 'opacity-40'}`} />
                  {req.label}
                </div>
              ))}
            </div>
          )}

          <div className="relative">
            <AnimatedInput
              label={t('confirmPassword')}
              type={showConfirmPassword ? 'text' : 'password'}
              value={formData.confirmPassword}
              onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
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

          <Button type="submit" className="w-full h-12 text-base font-medium mt-6" disabled={isSubmitting}>
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                {t('creatingAccount')}
              </span>
            ) : (
              <span className="flex items-center gap-2">
                {t('createAccount')}
                <ArrowRight className="w-4 h-4" />
              </span>
            )}
          </Button>
        </form>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-white/20" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-3 text-white/70">{t('alreadyHaveAccount')}</span>
          </div>
        </div>

        <div className="space-y-3">
          <Link to="/auth">
            <Button variant="outline" className="w-full h-11">{t('signIn')}</Button>
          </Link>
          <Link to="/tailor-intro">
            <Button variant="ghost" className="w-full h-11 text-muted-foreground">
              <Scissors className="w-4 h-4 mr-2" />
              {t('signInAsTailor')}
            </Button>
          </Link>
        </div>

        <div className="text-center mt-6">
          <Link to="/" className="text-sm text-white/70 hover:text-white transition-colors">
            {t('backToHome')}
          </Link>
        </div>
      </GlassmorphicCard>
    </div>
  );
};

export default SignUpPage;
