import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { tailorAPI } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { AnimatedInput } from '@/components/ui/AnimatedInput';
import { GlassmorphicCard } from '@/components/ui/GlassmorphicCard';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { 
  Eye, EyeOff, Scissors, Mail, Lock, User, ArrowRight, 
  Sparkles, Store, MapPin, Briefcase, Phone, Check, Clock
} from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

const tailorApplySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
  shopName: z.string().trim().min(2, 'Shop name is required'),
  shopAddress: z.string().trim().min(10, 'Please provide a complete address'),
  phone: z.string().trim().min(10, 'Please enter a valid phone number'),
  yearsExperience: z.number().min(0, 'Experience must be 0 or more'),
  specializations: z.string().optional(),
  portfolioUrl: z.string().url().optional().or(z.literal('')),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

const TailorApplyPage = () => {
  const { signup, isAuthenticated, user, isLoading } = useAuth();
  const navigate = useNavigate();
  
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({ 
    name: '', 
    email: '', 
    password: '', 
    confirmPassword: '',
    shopName: '',
    shopAddress: '',
    phone: '',
    yearsExperience: 0,
    specializations: '',
    portfolioUrl: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [applicationSubmitted, setApplicationSubmitted] = useState(false);

  // Check if already applied
  useEffect(() => {
    const checkExistingApplication = async () => {
      if (isAuthenticated && user) {
        try {
          const status = await tailorAPI.getApplicationStatus();
          if (status.hasApplication) {
            setApplicationSubmitted(true);
          }
        } catch (error) {
          console.error('Error checking application status:', error);
        }
      }
    };
    
    if (!isLoading) {
      checkExistingApplication();
    }
  }, [isAuthenticated, user, isLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    if (step === 1) {
      // Validate step 1
      const partialResult = z.object({
        name: z.string().trim().min(2, 'Name must be at least 2 characters'),
        email: z.string().trim().email('Please enter a valid email address'),
        password: z.string().min(8, 'Password must be at least 8 characters'),
        confirmPassword: z.string(),
      }).refine((data) => data.password === data.confirmPassword, {
        message: "Passwords don't match",
        path: ["confirmPassword"],
      }).safeParse(formData);

      if (!partialResult.success) {
        const fieldErrors: Record<string, string> = {};
        partialResult.error.errors.forEach((err) => {
          const field = err.path[0] as string;
          fieldErrors[field] = err.message;
        });
        setErrors(fieldErrors);
        return;
      }

      setStep(2);
      return;
    }

    // Full validation
    const result = tailorApplySchema.safeParse({
      ...formData,
      yearsExperience: Number(formData.yearsExperience),
    });
    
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

    try {
      // Create account first if not already authenticated
      if (!isAuthenticated) {
        const { error: signupError } = await signup(formData.name, formData.email, formData.password);
        if (signupError) {
          toast.error(signupError);
          setIsSubmitting(false);
          return;
        }
        // Brief pause so the access_token stored by authAPI.signup is available
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      // At this point the token is stored in localStorage regardless of whether
      // the React state (isAuthenticated/user) has re-rendered — API calls will work.
      try {
        await tailorAPI.apply({
          fullName: formData.name,
          phoneNumber: formData.phone,
          location: formData.shopAddress,
          tailoringExperience: Number(formData.yearsExperience),
          skills: formData.specializations || undefined,
          portfolioImages: formData.portfolioUrl ? [formData.portfolioUrl] : undefined,
        });

        setApplicationSubmitted(true);
        toast.success('Application submitted! It will be reviewed within 1–2 business days.');
      } catch (apiError: any) {
        console.error('Application error:', apiError);
        let errorMessage = apiError.message || 'Failed to submit application';

        if (errorMessage.includes('already have') || errorMessage.includes('already submitted')) {
          errorMessage = 'You have already submitted an application. Please wait for admin review.';
        } else if (errorMessage.includes('Network') || errorMessage.includes('fetch')) {
          errorMessage = 'Network error. Please check your connection and try again.';
        } else if (errorMessage.includes('Authentication') || errorMessage.includes('Unauthorized')) {
          errorMessage = 'Authentication failed. Please sign in and try again.';
        }

        toast.error(errorMessage);
        setIsSubmitting(false);
      }
    } catch (err: any) {
      console.error('Submission error:', err);
      toast.error(err.message || 'An unexpected error occurred');
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="relative min-h-screen flex items-center justify-center bg-[#8B1538]">
        <AnimatedBackground />
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#D4A017] relative z-10"></div>
      </div>
    );
  }

  if (applicationSubmitted) {
    return (
      <div className="relative min-h-screen flex items-center justify-center bg-[#8B1538] p-4 overflow-hidden">
        <AnimatedBackground />

        <GlassmorphicCard className="w-full max-w-xl p-8 relative z-10">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-[#D4A017]/10 rounded-full mb-4">
              <Check className="w-10 h-10 text-[#D4A017]" />
            </div>
            <h1 className="text-3xl font-bold text-white mb-3">Application Submitted Successfully</h1>
            <p className="text-white/80 text-lg mb-2">
              Your application has been submitted and is under review by the admin.
            </p>
            <p className="text-sm text-white/70 mb-6">
              We typically review applications within 1-2 business days.
            </p>
          </div>

          <div className="bg-[#D4A017]/10 border border-[#D4A017]/20 rounded-lg p-6 mb-6">
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-[#D4A017] mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="font-semibold text-white mb-1">Demo Access Available</h3>
                <p className="text-sm text-white/80 mb-3">
                  While your application is being reviewed, you can explore the Tailor Dashboard in demo mode. Full features will be activated once approved by admin.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <Button
              className="w-full h-12 text-base font-semibold"
              onClick={() => navigate('/dashboard')}
            >
              Go to Dashboard
              <ArrowRight className="w-5 h-5 ml-2" />
            </Button>

            <Button
              variant="outline"
              className="w-full h-12"
              onClick={() => navigate('/')}
            >
              Back to Home
            </Button>
          </div>

          <div className="mt-6 pt-6 border-t border-white/20">
            <p className="text-xs text-center text-white/70">
              You will receive an email notification once your application has been reviewed.
            </p>
          </div>
        </GlassmorphicCard>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[#8B1538] p-4 overflow-hidden">
      <AnimatedBackground />
      
      <GlassmorphicCard className="w-full max-w-lg p-8 relative z-10">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-[#D4A017]/10 rounded-2xl mb-4 relative">
            <Scissors className="w-8 h-8 text-[#D4A017]" />
            <Sparkles className="w-4 h-4 text-[#D4A017] absolute -top-1 -right-1 animate-pulse" />
          </div>
          <h1 className="text-2xl font-bold text-white">Apply as a Tailor</h1>
          <p className="text-white/80 mt-2">Join our network of skilled tailors</p>
          
          {/* Progress indicator */}
          <div className="flex items-center justify-center gap-2 mt-4">
            <div className={`w-2 h-2 rounded-full transition-colors ${step >= 1 ? 'bg-[#D4A017]' : 'bg-white/30'}`} />
            <div className={`w-8 h-0.5 transition-colors ${step >= 2 ? 'bg-[#D4A017]' : 'bg-white/30'}`} />
            <div className={`w-2 h-2 rounded-full transition-colors ${step >= 2 ? 'bg-[#D4A017]' : 'bg-white/30'}`} />
          </div>
          <p className="text-xs text-white/70 mt-2">
            Step {step} of 2: {step === 1 ? 'Account Details' : 'Shop Information'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {step === 1 ? (
            <>
              <div className="relative">
                <AnimatedInput
                  label="Full Name"
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  error={errors.name}
                />
                <User className="absolute right-4 top-4 w-4 h-4 text-muted-foreground" />
              </div>

              <div className="relative">
                <AnimatedInput
                  label="Email Address"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  error={errors.email}
                />
                <Mail className="absolute right-4 top-4 w-4 h-4 text-muted-foreground" />
              </div>

              <div className="relative">
                <AnimatedInput
                  label="Password"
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

              <div className="relative">
                <AnimatedInput
                  label="Confirm Password"
                  type="password"
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  error={errors.confirmPassword}
                />
              </div>
            </>
          ) : (
            <>
              <div className="relative">
                <AnimatedInput
                  label="Shop Name"
                  type="text"
                  value={formData.shopName}
                  onChange={(e) => setFormData({ ...formData, shopName: e.target.value })}
                  error={errors.shopName}
                />
                <Store className="absolute right-4 top-4 w-4 h-4 text-muted-foreground" />
              </div>

              <div className="relative">
                <AnimatedInput
                  label="Shop Address"
                  type="text"
                  value={formData.shopAddress}
                  onChange={(e) => setFormData({ ...formData, shopAddress: e.target.value })}
                  error={errors.shopAddress}
                />
                <MapPin className="absolute right-4 top-4 w-4 h-4 text-muted-foreground" />
              </div>

              <div className="relative">
                <AnimatedInput
                  label="Phone Number"
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  error={errors.phone}
                />
                <Phone className="absolute right-4 top-4 w-4 h-4 text-muted-foreground" />
              </div>

              <div className="relative">
                <AnimatedInput
                  label="Years of Experience"
                  type="number"
                  min="0"
                  value={formData.yearsExperience.toString()}
                  onChange={(e) => setFormData({ ...formData, yearsExperience: parseInt(e.target.value) || 0 })}
                  error={errors.yearsExperience}
                />
                <Briefcase className="absolute right-4 top-4 w-4 h-4 text-muted-foreground" />
              </div>

              <div className="space-y-2">
                <Label className="text-sm text-white/80">Specializations (comma separated)</Label>
                <Textarea
                  placeholder="e.g., Wedding dresses, Suits, Traditional wear"
                  value={formData.specializations}
                  onChange={(e) => setFormData({ ...formData, specializations: e.target.value })}
                  className="resize-none"
                />
              </div>

              <div className="relative">
                <AnimatedInput
                  label="Portfolio URL (optional)"
                  type="url"
                  value={formData.portfolioUrl}
                  onChange={(e) => setFormData({ ...formData, portfolioUrl: e.target.value })}
                  error={errors.portfolioUrl}
                />
              </div>
            </>
          )}

          <div className="flex gap-3 mt-6">
            {step === 2 && (
              <Button
                type="button"
                variant="outline"
                className="flex-1 h-12"
                onClick={() => setStep(1)}
              >
                Back
              </Button>
            )}
            <Button
              type="submit"
              className="flex-1 h-12 text-base font-medium"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                  Submitting...
                </span>
              ) : step === 1 ? (
                <span className="flex items-center gap-2">
                  Continue
                  <ArrowRight className="w-4 h-4" />
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  Submit Application
                  <Check className="w-4 h-4" />
                </span>
              )}
            </Button>
          </div>
        </form>

        {/* Sign in link */}
        <div className="text-center mt-6 space-y-2">
          <p className="text-sm text-white/70">
            Already have an account?{' '}
            <Link to="/auth" className="text-[#D4A017] hover:text-[#E6B31E] transition-colors">
              Sign In
            </Link>
          </p>
          <Link to="/" className="text-sm text-white/70 hover:text-white transition-colors block">
            ← Back to Home
          </Link>
        </div>
      </GlassmorphicCard>
    </div>
  );
};

export default TailorApplyPage;
