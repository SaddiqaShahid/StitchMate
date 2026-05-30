import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { AnimatedInput } from '@/components/ui/AnimatedInput';
import { GlassmorphicCard } from '@/components/ui/GlassmorphicCard';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { Label } from '@/components/ui/label';
import {
  Store,
  MapPin,
  Briefcase,
  Image,
  Video,
  ArrowRight,
  Check,
  User,
  Building2,
  Sparkles,
  X,
  Phone,
} from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { useTranslation } from '@/hooks/useTranslation';
import { useLanguage } from '@/contexts/LanguageContext';

// ── Constants ──────────────────────────────────────────────────────────────────

const SPECIALIZATION_OPTIONS = [
  'Ladies Dresses',
  'Gents Suits',
  'Bridal Wear',
  'Shalwar Kameez',
  'Formal Wear',
  'Casual Wear',
  'Children Clothes',
  'Embroidery',
  'Alterations',
  'Traditional Wear',
];

// ── Validation ────────────────────────────────────────────────────────────────

const shopSchema = z.object({
  tailorName: z.string().trim().min(2, 'Tailor name must be at least 2 characters'),
  shopName: z.string().trim().min(2, 'Shop name must be at least 2 characters'),
  shopAddress: z.string().trim().min(5, 'Please provide a shop address'),
  city: z.string().trim().min(2, 'City is required'),
  phone: z.string().trim().min(10, 'Please enter a valid phone number'),
  yearsExperience: z
    .number()
    .min(0, 'Experience cannot be negative')
    .max(50, 'Please enter a realistic value'),
  specializations: z.array(z.string()).min(1, 'Select at least one specialization'),
});

type FormData = {
  tailorName: string;
  shopName: string;
  shopAddress: string;
  city: string;
  phone: string;
  yearsExperience: number;
  specializations: string[];
};

// ── Module-level helpers ──────────────────────────────────────────────────────

function getRegData() {
  try {
    const raw = sessionStorage.getItem('tailor_registration');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function uploadFile(file: File, path: string): Promise<string | null> {
  try {
    const { data, error } = await supabase.storage
      .from('tailor-uploads')
      .upload(path, file, { upsert: true });
    if (error) return null;
    const { data: urlData } = supabase.storage.from('tailor-uploads').getPublicUrl(data.path);
    return urlData.publicUrl ?? null;
  } catch {
    return null;
  }
}

async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_res, rej) => setTimeout(() => rej(new Error('timeout')), ms)),
  ]);
}

async function assignTailorRole(userId: string) {
  const { error: rpcErr } = await supabase.rpc('assign_tailor_role', { _user_id: userId });
  if (rpcErr) {
    await supabase.from('user_roles').upsert(
      { user_id: userId, role: 'tailor' as const },
      { onConflict: 'user_id,role' }
    );
  }
}

function redirectToDashboard() {
  localStorage.removeItem('stitchmate_access_token');
  localStorage.removeItem('stitchmate_refresh_token');
  window.location.href = '/tailor';
}

// ── Component ─────────────────────────────────────────────────────────────────

const TailorShopSetupPage = () => {
  const navigate = useNavigate();
  const t = useTranslation();
  const { isRTL } = useLanguage();
  const regData = getRegData();

  const [formData, setFormData] = useState<FormData>({
    tailorName: regData?.fullName || '',
    shopName: '',
    shopAddress: '',
    city: '',
    phone: regData?.phone || '',
    yearsExperience: 0,
    specializations: [],
  });
  const [shopLogo, setShopLogo] = useState<File | null>(null);
  const [sampleWork, setSampleWork] = useState<File[]>([]);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});

  // ── Session guard ─────────────────────────────────────────────────────────
  // We arrive here right after OTP verification. In PKCE flow, the Supabase
  // client stores the session internally after verifyOtp(), but getSession()
  // may need a brief moment to reflect it. We retry up to 3 times with a
  // 500 ms gap before giving up.
  useEffect(() => {
    const ensureSession = async () => {
      let session = null;

      for (let attempt = 1; attempt <= 3; attempt++) {
        console.log(`[ShopSetup] getSession attempt ${attempt}…`);
        const { data: sd } = await supabase.auth.getSession();
        session = sd.session;

        if (!session) {
          const { data: rd } = await supabase.auth.refreshSession();
          session = rd.session;
        }

        if (session?.user) break;
        if (attempt < 3) await new Promise((r) => setTimeout(r, 500));
      }

      console.log('[ShopSetup] session:', session?.user?.id ?? 'none');

      if (!session?.user) {
        toast.error(t('errorSession'));
        navigate('/tailor-register');
        return;
      }

      setSessionChecked(true);
    };

    ensureSession();
  }, []);

  // ── Field helpers ─────────────────────────────────────────────────────────────
  const set = <K extends keyof FormData>(field: K, val: FormData[K]) => {
    setFormData((p) => ({ ...p, [field]: val }));
    setErrors((p) => ({ ...p, [field]: undefined }));
  };

  const toggleSpec = (spec: string) => {
    setFormData((p) => ({
      ...p,
      specializations: p.specializations.includes(spec)
        ? p.specializations.filter((s) => s !== spec)
        : [...p.specializations, spec],
    }));
    setErrors((p) => ({ ...p, specializations: undefined }));
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error('Logo must be under 5 MB'); return; }
    setShopLogo(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const handleSampleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((f) => f.size <= 20 * 1024 * 1024);
    setSampleWork((prev) => [...prev, ...files].slice(0, 5));
  };

  // ── Submit ────────────────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsed = shopSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Partial<Record<keyof FormData, string>> = {};
      parsed.error.errors.forEach((err) => {
        const f = err.path[0] as keyof FormData;
        if (!fieldErrors[f]) fieldErrors[f] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setIsSubmitting(true);

    try {
      // ── 1. Get session ───────────────────────────────────────────────────────
      let { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        const { data: r } = await supabase.auth.refreshSession();
        session = r.session;
      }
      if (!session?.user) {
        toast.error(t('errorSession'));
        navigate('/tailor-register');
        return;
      }

      const userId = session.user.id;

      // ── 2. Check existing approved record (idempotent retry) ─────────────────
      const { data: existing } = await supabase
        .from('tailor_applications')
        .select('id')
        .eq('user_id', userId)
        .eq('status', 'approved')
        .maybeSingle();

      if (existing) {
        // Already onboarded — just assign role and redirect
        await assignTailorRole(userId);
        sessionStorage.removeItem('tailor_registration');
        toast.success('Profile already complete. Redirecting...');
        redirectToDashboard();
        return;
      }

      // ── 3. Upload files (optional — skip gracefully if bucket missing) ────────
      let shopLogoUrl: string | null = null;
      const sampleUrls: string[] = [];

      try {
        if (shopLogo) {
          const ext = shopLogo.name.split('.').pop() || 'jpg';
          shopLogoUrl = await withTimeout(
            uploadFile(shopLogo, `logos/${userId}/logo.${ext}`),
            6000
          );
        }
        for (let i = 0; i < sampleWork.length; i++) {
          const f = sampleWork[i];
          const ext = f.name.split('.').pop() || 'jpg';
          const url = await withTimeout(
            uploadFile(f, `samples/${userId}/sample_${i}.${ext}`),
            6000
          );
          if (url) sampleUrls.push(url);
        }
      } catch {
        // File uploads are optional — continue without them
      }

      // ── 4. Insert tailor_applications record ──────────────────────────────────
      // Try full schema (migration applied), then fall back to original schema
      const baseInsert = {
        user_id: userId,
        shop_name: formData.shopName,
        shop_address: formData.shopAddress,
        phone: formData.phone,
        years_experience: formData.yearsExperience,
        specializations: formData.specializations,
        status: 'approved' as const,
      };

      const fullInsert = {
        ...baseInsert,
        tailor_name: formData.tailorName,
        city: formData.city,
        shop_logo_url: shopLogoUrl,
        sample_work_urls: sampleUrls.length > 0 ? sampleUrls : null,
        cnic_number: getRegData()?.cnic || null,
      };

      let { error: insertErr } = await supabase.from('tailor_applications').insert(fullInsert as any);

      if (insertErr) {
        const isColumnError =
          insertErr.code === '42703' ||
          insertErr.message.includes('column') ||
          insertErr.message.includes('does not exist');

        if (isColumnError) {
          // Migration not yet applied — use original schema only
          const { error: fallbackErr } = await supabase
            .from('tailor_applications')
            .insert(baseInsert);
          insertErr = fallbackErr;
        }
      }

      if (insertErr) {
        console.error('DB insert error:', insertErr);
        toast.error(insertErr.message || 'Could not save shop details. Please try again.');
        setIsSubmitting(false);
        return;
      }

      // ── 5. Update profile ─────────────────────────────────────────────────────
      await supabase
        .from('profiles')
        .update({
          full_name: formData.tailorName || getRegData()?.fullName || '',
          phone: formData.phone,
        })
        .eq('user_id', userId);

      // ── 6. Assign tailor role ─────────────────────────────────────────────────
      await assignTailorRole(userId);

      // ── 7. Clean up and redirect ─────────────────────────────────────────────
      sessionStorage.removeItem('tailor_registration');
      toast.success(t('shopSavedSuccess'));
      redirectToDashboard();
    } catch (err: any) {
      console.error('Shop setup error:', err);
      toast.error(err?.message || 'An unexpected error occurred');
      setIsSubmitting(false);
    }
  };

  // ── Loading state ─────────────────────────────────────────────────────────────
  if (!sessionChecked) {
    return (
      <div className="relative min-h-screen flex items-center justify-center bg-[#8B1538]">
        <AnimatedBackground />
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#D4A017] relative z-10" />
      </div>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div className="relative min-h-screen bg-[#8B1538] p-4 overflow-hidden">
      <AnimatedBackground />

      <div className="relative z-10 max-w-2xl mx-auto py-8">
        <GlassmorphicCard className="p-8">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-400/10 rounded-2xl mb-4 border border-blue-400/20">
              <Store className="w-8 h-8 text-blue-400" />
            </div>
            <h1 className="text-2xl font-bold text-white">{t('setupYourShop')}</h1>
            <p className="text-white/70 mt-1 text-sm">{t('shopSetupSubtitle')}</p>
            <div className="flex gap-2 mt-4 justify-center">
              {[1, 2, 3].map((s) => (
                <div key={s} className="h-1.5 w-16 rounded-full bg-[#D4A017]" />
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Tailor Name */}
            <div className="relative">
              <AnimatedInput
                label={t('tailorNameLabel')}
                type="text"
                value={formData.tailorName}
                onChange={(e) => set('tailorName', e.target.value)}
                error={errors.tailorName}
              />
              <User className="absolute right-4 top-4 w-4 h-4 text-muted-foreground pointer-events-none" />
            </div>

            {/* Shop Name */}
            <div className="relative">
              <AnimatedInput
                label={t('shopName')}
                type="text"
                value={formData.shopName}
                onChange={(e) => set('shopName', e.target.value)}
                error={errors.shopName}
              />
              <Building2 className="absolute right-4 top-4 w-4 h-4 text-muted-foreground pointer-events-none" />
            </div>

            {/* Shop Address */}
            <div className="relative">
              <AnimatedInput
                label={t('shopAddress')}
                type="text"
                value={formData.shopAddress}
                onChange={(e) => set('shopAddress', e.target.value)}
                error={errors.shopAddress}
              />
              <MapPin className="absolute right-4 top-4 w-4 h-4 text-muted-foreground pointer-events-none" />
            </div>

            {/* City */}
            <div className="relative">
              <AnimatedInput
                label={t('city')}
                type="text"
                value={formData.city}
                onChange={(e) => set('city', e.target.value)}
                error={errors.city}
              />
              <MapPin className="absolute right-4 top-4 w-4 h-4 text-muted-foreground pointer-events-none" />
            </div>

            {/* Phone */}
            <div className="relative">
              <AnimatedInput
                label={t('phone')}
                type="tel"
                value={formData.phone}
                onChange={(e) => set('phone', e.target.value)}
                error={errors.phone}
              />
              <Phone className="absolute right-4 top-4 w-4 h-4 text-muted-foreground pointer-events-none" />
            </div>

            {/* Years of Experience */}
            <div className="relative">
              <AnimatedInput
                label={t('yearsExperience')}
                type="number"
                min="0"
                max="50"
                value={formData.yearsExperience.toString()}
                onChange={(e) => set('yearsExperience', parseInt(e.target.value) || 0)}
                error={errors.yearsExperience}
              />
              <Briefcase className="absolute right-4 top-4 w-4 h-4 text-muted-foreground pointer-events-none" />
            </div>

            {/* Specializations */}
            <div className="space-y-2">
              <Label className="text-sm text-white/80 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#D4A017]" />
                {t('specializations')}
                <span className="text-white/40 font-normal">({t('selectAllThatApply')})</span>
              </Label>
              <div className="flex flex-wrap gap-2">
                {SPECIALIZATION_OPTIONS.map((spec) => {
                  const selected = formData.specializations.includes(spec);
                  return (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => toggleSpec(spec)}
                      className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-all ${
                        selected
                          ? 'bg-[#D4A017] border-[#D4A017] text-black'
                          : 'bg-white/5 border-white/20 text-white/70 hover:border-[#D4A017]/50'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3 inline mr-1" />}
                      {spec}
                    </button>
                  );
                })}
              </div>
              {errors.specializations && (
                <p className="text-xs text-red-400">{errors.specializations}</p>
              )}
            </div>

            {/* Shop Logo Upload */}
            <div className="space-y-2">
              <Label className="text-sm text-white/80 flex items-center gap-1.5">
                <Image className="w-4 h-4 text-[#D4A017]" />
                {t('shopLogo')}
                <span className="text-white/40 font-normal">(optional, max 5 MB)</span>
              </Label>
              <div className="flex items-center gap-4">
                {logoPreview && (
                  <img
                    src={logoPreview}
                    alt="Logo preview"
                    className="w-16 h-16 rounded-xl object-cover border border-white/20 flex-shrink-0"
                  />
                )}
                <label className="flex-1 cursor-pointer">
                  <div className="border-2 border-dashed border-white/20 rounded-xl p-4 text-center hover:border-[#D4A017]/50 transition-colors">
                    <p className="text-sm text-white/60">
                      {shopLogo ? shopLogo.name : t('clickToUpload') + ' (PNG, JPG, WEBP)'}
                    </p>
                  </div>
                  <input type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
                </label>
              </div>
            </div>

            {/* Sample Work Upload */}
            <div className="space-y-2">
              <Label className="text-sm text-white/80 flex items-center gap-1.5">
                <Video className="w-4 h-4 text-[#D4A017]" />
                {t('sampleWork')}
                <span className="text-white/40 font-normal">({t('optional')}, up to 5)</span>
              </Label>

              {sampleWork.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {sampleWork.map((f, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-3 py-2"
                    >
                      {f.type.startsWith('video') ? (
                        <Video className="w-4 h-4 text-purple-400" />
                      ) : (
                        <Image className="w-4 h-4 text-blue-400" />
                      )}
                      <span className="text-xs text-white/70 max-w-[110px] truncate">{f.name}</span>
                      <button
                        type="button"
                        onClick={() => setSampleWork((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-white/40 hover:text-red-400 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {sampleWork.length < 5 && (
                <label className="cursor-pointer">
                  <div className="border-2 border-dashed border-white/20 rounded-xl p-4 text-center hover:border-[#D4A017]/50 transition-colors">
                    <p className="text-sm text-white/60">{t('sampleWorkHint')}</p>
                    <p className="text-xs text-white/40 mt-1">
                      {5 - sampleWork.length} slot{5 - sampleWork.length !== 1 ? 's' : ''} remaining
                    </p>
                  </div>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    className="hidden"
                    onChange={handleSampleChange}
                  />
                </label>
              )}
            </div>

            {/* Submit */}
            <Button
              type="submit"
              className="w-full h-12 text-base font-semibold mt-2"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin block" />
                  {t('savingShop')}
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Check className="w-4 h-4" />
                  {t('saveAndContinue')}
                  <ArrowRight className="w-4 h-4" />
                </span>
              )}
            </Button>
          </form>

          <div className="text-center mt-5">
            <Link
              to="/tailor-otp"
              className="text-sm text-white/50 hover:text-white/80 transition-colors"
            >
              {t('back')}
            </Link>
          </div>
        </GlassmorphicCard>
      </div>
    </div>
  );
};

export default TailorShopSetupPage;
