import React, { useState, useEffect } from 'react';
import {
  User, Camera, MapPin, Phone, Mail, Clock, Save, Star, Plus,
  Play, X, Image, Video, Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatedCard, AnimatedCardContent, AnimatedCardHeader, AnimatedCardTitle } from '@/components/ui/AnimatedCard';
import { AnimatedInput } from '@/components/ui/AnimatedInput';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { toast } from 'sonner';
import { useTranslation } from '@/hooks/useTranslation';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface PortfolioItem {
  id: number;
  type: 'image' | 'video';
  src: string;
  title: string;
  description: string;
}

interface ProfileData {
  shopName: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  experience: string;
  speciality: string;
  openingHours: string;
  bio: string;
}

const SPECIALITIES = [
  'Bridal Wear',
  'Traditional Pakistani',
  'Western Formal',
  'Kids Wear',
  'Alterations',
  'Embroidery',
];

const LOCAL_EXTRA_KEY = (uid: string) => `tailor_profile_extra_${uid}`;

const TailorProfile: React.FC = () => {
  const t = useTranslation();
  const { user } = useAuth();

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [activeTab, setActiveTab] = useState<'info' | 'portfolio'>('info');
  const [rating, setRating] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [applicationId, setApplicationId] = useState<string | null>(null);

  const [profile, setProfile] = useState<ProfileData>({
    shopName: '',
    ownerName: '',
    phone: '',
    email: '',
    address: '',
    experience: '',
    speciality: '',
    openingHours: '',
    bio: '',
  });

  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);

  // ── Load real profile data on mount ────────────────────────────────────────
  useEffect(() => {
    if (!user?.id) return;
    loadProfile();
  }, [user?.id]);

  const loadProfile = async () => {
    setIsLoading(true);
    try {
      const userId = user!.id as string;

      // Parallel fetches: profiles table + tailor_applications + auth user
      const [profileResult, appResult, authResult] = await Promise.all([
        supabase
          .from('profiles')
          .select('full_name, phone, avatar_url')
          .eq('user_id', userId)
          .maybeSingle(),
        supabase
          .from('tailor_applications')
          .select('id, shop_name, shop_address, years_experience, specializations, phone')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase.auth.getUser(),
      ]);

      const profileRow = profileResult.data;
      const appRow = appResult.data;
      const authUser = authResult.data?.user;

      // Fetch rating via the old tailor table (two-hop: auth_user → public.users → tailor)
      let avgRating = 0;
      let totalReviews = 0;
      const { data: publicUser } = await supabase
        .from('users')
        .select('id')
        .eq('auth_user_id', userId)
        .maybeSingle();

      if (publicUser?.id) {
        const { data: tailorRow } = await supabase
          .from('tailor')
          .select('id, rating')
          .eq('user_id', publicUser.id)
          .maybeSingle();

        if (tailorRow) {
          avgRating = (tailorRow.rating as number) ?? 0;
          const { count } = await supabase
            .from('Review')
            .select('id', { count: 'exact', head: true })
            .eq('tailor_id', tailorRow.id);
          totalReviews = count ?? 0;
        }
      }

      // Fields without DB columns are persisted in localStorage
      const localExtra = JSON.parse(
        localStorage.getItem(LOCAL_EXTRA_KEY(userId)) ?? '{}'
      ) as { openingHours?: string; bio?: string };

      if (appRow) setApplicationId(String(appRow.id));
      setRating(avgRating);
      setReviewCount(totalReviews);
      if (profileRow?.avatar_url) setProfileImage(profileRow.avatar_url);

      const specializations = appRow?.specializations;
      const specialityStr = Array.isArray(specializations)
        ? (specializations as string[]).join(', ')
        : typeof specializations === 'string'
          ? specializations
          : '';

      setProfile({
        shopName: appRow?.shop_name ?? '',
        ownerName: profileRow?.full_name ?? (authUser?.user_metadata?.full_name as string) ?? '',
        phone: appRow?.phone ?? profileRow?.phone ?? '',
        email: authUser?.email ?? '',
        address: appRow?.shop_address ?? '',
        experience: appRow?.years_experience != null ? String(appRow.years_experience) : '',
        speciality: specialityStr,
        openingHours: localExtra.openingHours ?? '',
        bio: localExtra.bio ?? '',
      });
    } catch (err) {
      console.error('Failed to load tailor profile:', err);
      toast.error('Failed to load profile data');
    } finally {
      setIsLoading(false);
    }
  };

  // ── Save handler ────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!user?.id) return;
    setIsSaving(true);
    try {
      const userId = user.id as string;

      // Upload avatar to storage if a new file was selected
      let avatarUrl: string | null = profileImage;
      if (pendingAvatarFile) {
        const ext = pendingAvatarFile.name.split('.').pop() ?? 'jpg';
        const path = `avatars/${userId}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from('tailor-uploads')
          .upload(path, pendingAvatarFile, { upsert: true });
        if (!uploadErr) {
          const { data: urlData } = supabase.storage
            .from('tailor-uploads')
            .getPublicUrl(path);
          avatarUrl = urlData.publicUrl;
          setProfileImage(avatarUrl);
        }
        setPendingAvatarFile(null);
      }

      const expNum = parseInt(profile.experience, 10) || 0;
      const specializationsArr = profile.speciality
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);

      // Update tailor_applications (shop info)
      if (applicationId) {
        const { error: appErr } = await supabase
          .from('tailor_applications')
          .update({
            shop_name: profile.shopName,
            shop_address: profile.address,
            years_experience: expNum,
            specializations: specializationsArr,
            phone: profile.phone,
            updated_at: new Date().toISOString(),
          })
          .eq('id', applicationId);

        if (appErr) throw appErr;
      }

      // Update profiles (personal info + avatar)
      const { error: profErr } = await supabase
        .from('profiles')
        .update({
          full_name: profile.ownerName,
          phone: profile.phone,
          avatar_url: avatarUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId);

      if (profErr) throw profErr;

      // Persist local-only fields (no DB column) to localStorage
      localStorage.setItem(
        LOCAL_EXTRA_KEY(userId),
        JSON.stringify({ openingHours: profile.openingHours, bio: profile.bio })
      );

      setIsEditing(false);
      toast.success(t('profileSavedSuccess'));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      console.error('Failed to save profile:', msg);
      toast.error('Failed to save profile changes');
    } finally {
      setIsSaving(false);
    }
  };

  // ── Portfolio handlers ──────────────────────────────────────────────────────
  const handleAddPortfolioItem = (type: 'image' | 'video') => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = type === 'image' ? 'image/*' : 'video/*';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        setPortfolio(prev => [
          ...prev,
          {
            id: Date.now(),
            type,
            src: ev.target?.result as string,
            title: file.name.split('.')[0],
            description: '',
          },
        ]);
        toast.success(t(type === 'image' ? 'imageAddedToPortfolio' : 'videoAddedToPortfolio'));
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const handleRemovePortfolioItem = (id: number) => {
    setPortfolio(prev => prev.filter(item => item.id !== id));
    toast.success(t('itemRemovedFromPortfolio'));
  };

  const toggleSpeciality = (spec: string) => {
    if (!isEditing) return;
    const current = profile.speciality.split(',').map(s => s.trim()).filter(Boolean);
    const updated = current.includes(spec)
      ? current.filter(s => s !== spec)
      : [...current, spec];
    setProfile({ ...profile, speciality: updated.join(', ') });
  };

  const filledStars = Math.min(5, Math.round(rating));

  // ── Loading skeleton ────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="relative min-h-screen bg-[#8B1538] flex items-center justify-center">
        <AnimatedBackground />
        <div className="relative z-10 flex flex-col items-center gap-3 text-white">
          <Loader2 className="w-10 h-10 animate-spin text-[#FFD700]" />
          <p className="font-semibold">Loading profile…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#8B1538] overflow-hidden">
      <AnimatedBackground />

      <div className="space-y-8 relative z-10 p-6 md:p-12">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-extrabold mb-2 flex items-center gap-3 text-white">
            <User className="w-8 h-8 text-[#FFD700]" />
            {t('tailorProfile')}
          </h1>
          <p className="text-white font-semibold">{t('manageYourShopInformation')}</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-border pb-2">
          {(['info', 'portfolio'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-6 py-2 rounded-t-xl font-medium transition-all ${
                activeTab === tab
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab === 'info' ? t('shopInfo') : t('portfolio')}
            </button>
          ))}
        </div>

        {/* ── Shop Info Tab ─────────────────────────────────────────────────── */}
        {activeTab === 'info' ? (
          <div className="grid lg:grid-cols-3 gap-8 animate-fade-in">

            {/* Left card — summary */}
            <AnimatedCard variant="bordered" className="lg:col-span-1">
              <AnimatedCardContent className="pt-6 text-center">
                {/* Avatar */}
                <div className="relative inline-block">
                  <div className="w-32 h-32 mx-auto rounded-full bg-gradient-to-br from-secondary to-mint flex items-center justify-center overflow-hidden">
                    {profileImage ? (
                      <img src={profileImage} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-16 h-16 text-secondary-foreground" />
                    )}
                  </div>
                  {isEditing && (
                    <label className="absolute bottom-0 right-0 w-10 h-10 bg-primary rounded-full flex items-center justify-center cursor-pointer shadow-lg hover:scale-110 transition-transform">
                      <Camera className="w-5 h-5 text-primary-foreground animate-wiggle" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setPendingAvatarFile(file);
                          const reader = new FileReader();
                          reader.onload = (ev) => setProfileImage(ev.target?.result as string);
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                  )}
                </div>

                <h2 className="text-xl font-bold mt-4">{profile.shopName || '—'}</h2>
                <p className="text-muted-foreground">{profile.ownerName || '—'}</p>

                {/* Star rating */}
                <div className="flex items-center justify-center gap-1 mt-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-5 h-5 ${star <= filledStars ? 'text-gold fill-gold' : 'text-muted'}`}
                    />
                  ))}
                  <span className="ml-2 text-sm font-medium">
                    {rating > 0
                      ? `${rating.toFixed(1)} (${reviewCount} review${reviewCount !== 1 ? 's' : ''})`
                      : 'No reviews yet'}
                  </span>
                </div>

                {/* Contact details */}
                <div className="mt-6 text-left space-y-3">
                  {profile.phone && (
                    <div className="flex items-center gap-3 text-sm">
                      <Phone className="w-4 h-4 text-primary flex-shrink-0" />
                      <span>{profile.phone}</span>
                    </div>
                  )}
                  {profile.email && (
                    <div className="flex items-center gap-3 text-sm">
                      <Mail className="w-4 h-4 text-primary flex-shrink-0" />
                      <span className="break-all">{profile.email}</span>
                    </div>
                  )}
                  {profile.address && (
                    <div className="flex items-center gap-3 text-sm">
                      <MapPin className="w-4 h-4 text-primary flex-shrink-0" />
                      <span>{profile.address}</span>
                    </div>
                  )}
                  {profile.openingHours && (
                    <div className="flex items-center gap-3 text-sm">
                      <Clock className="w-4 h-4 text-primary flex-shrink-0" />
                      <span>{profile.openingHours}</span>
                    </div>
                  )}
                </div>

                {profile.bio && (
                  <div className="mt-6 p-4 bg-muted/50 rounded-xl text-left">
                    <p className="text-sm text-muted-foreground">{profile.bio}</p>
                  </div>
                )}
              </AnimatedCardContent>
            </AnimatedCard>

            {/* Right card — edit form */}
            <AnimatedCard variant="bordered" className="lg:col-span-2">
              <AnimatedCardHeader className="flex flex-row items-center justify-between">
                <AnimatedCardTitle>Shop Information</AnimatedCardTitle>
                <Button
                  variant={isEditing ? 'default' : 'outline'}
                  size="sm"
                  disabled={isSaving}
                  onClick={() => (isEditing ? handleSave() : setIsEditing(true))}
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : isEditing ? (
                    <Save className="w-4 h-4 mr-2" />
                  ) : null}
                  {isSaving ? 'Saving…' : isEditing ? 'Save Changes' : 'Edit Profile'}
                </Button>
              </AnimatedCardHeader>

              <AnimatedCardContent className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <AnimatedInput
                    label="Shop Name"
                    value={profile.shopName}
                    onChange={(e) => setProfile({ ...profile, shopName: e.target.value })}
                    disabled={!isEditing}
                  />
                  <AnimatedInput
                    label="Owner Name"
                    value={profile.ownerName}
                    onChange={(e) => setProfile({ ...profile, ownerName: e.target.value })}
                    disabled={!isEditing}
                  />
                  <AnimatedInput
                    label="Phone Number"
                    value={profile.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    disabled={!isEditing}
                  />
                  {/* Email is immutable — comes from auth */}
                  <AnimatedInput
                    label="Email Address"
                    value={profile.email}
                    disabled
                  />
                </div>

                <AnimatedInput
                  label="Shop Address"
                  value={profile.address}
                  onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                  disabled={!isEditing}
                />

                <div className="grid sm:grid-cols-2 gap-4">
                  <AnimatedInput
                    label="Years of Experience"
                    value={profile.experience}
                    onChange={(e) => setProfile({ ...profile, experience: e.target.value })}
                    disabled={!isEditing}
                    type="number"
                    min="0"
                  />
                  <AnimatedInput
                    label="Opening Hours"
                    value={profile.openingHours}
                    onChange={(e) => setProfile({ ...profile, openingHours: e.target.value })}
                    disabled={!isEditing}
                    placeholder="e.g. 10:00 AM – 8:00 PM"
                  />
                </div>

                {/* Bio */}
                <div>
                  <label className="block text-sm font-medium mb-2">About Your Shop</label>
                  <textarea
                    value={profile.bio}
                    onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                    disabled={!isEditing}
                    className="w-full h-24 px-4 py-3 bg-card border-2 border-border rounded-xl focus:border-primary outline-none transition-colors disabled:opacity-60 resize-none"
                    placeholder="Tell customers about your expertise…"
                  />
                </div>

                {/* Specialities */}
                <div>
                  <p className="text-sm font-medium mb-3">Specialities</p>
                  <div className="flex flex-wrap gap-2">
                    {SPECIALITIES.map((spec) => (
                      <span
                        key={spec}
                        onClick={() => toggleSpeciality(spec)}
                        className={`
                          px-3 py-1.5 rounded-full text-sm transition-all select-none
                          ${isEditing ? 'cursor-pointer hover:scale-105' : 'cursor-default'}
                          ${profile.speciality.includes(spec)
                            ? 'bg-secondary text-secondary-foreground'
                            : 'bg-muted text-muted-foreground hover:bg-muted/80'}
                        `}
                      >
                        {spec}
                      </span>
                    ))}
                  </div>
                </div>
              </AnimatedCardContent>
            </AnimatedCard>
          </div>

        ) : (
          /* ── Portfolio Tab ────────────────────────────────────────────────── */
          <div className="animate-fade-in">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-white">Showcase Your Work</h2>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => handleAddPortfolioItem('image')}>
                  <Image className="w-4 h-4 mr-2" />
                  Add Photo
                </Button>
                <Button variant="outline" onClick={() => handleAddPortfolioItem('video')}>
                  <Video className="w-4 h-4 mr-2" />
                  Add Video
                </Button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {portfolio.map((item) => (
                <AnimatedCard key={item.id} variant="glass" hoverEffect="glow">
                  <AnimatedCardContent className="relative">
                    {item.type === 'image' ? (
                      <img
                        src={item.src}
                        alt={item.title}
                        className="w-full h-48 object-cover rounded-xl"
                      />
                    ) : (
                      <div className="w-full h-48 bg-black/20 flex items-center justify-center rounded-xl">
                        {item.src ? (
                          <video src={item.src} className="w-full h-full object-cover rounded-xl" />
                        ) : (
                          <Play className="w-12 h-12 text-[#FFD700]" />
                        )}
                      </div>
                    )}

                    <button
                      onClick={() => handleRemovePortfolioItem(item.id)}
                      className="absolute top-2 right-2 w-8 h-8 bg-red-600/80 rounded-full flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
                    >
                      <X className="w-4 h-4 text-white" />
                    </button>

                    <div className="absolute bottom-2 left-2 text-white drop-shadow">
                      <p className="font-bold text-sm">{item.title}</p>
                      <p className="text-xs opacity-80">{item.description}</p>
                    </div>
                  </AnimatedCardContent>
                </AnimatedCard>
              ))}

              {/* Add new card */}
              <AnimatedCard
                variant="glass"
                hoverEffect="glow"
                className="flex flex-col items-center justify-center cursor-pointer min-h-[12rem]"
                onClick={() => handleAddPortfolioItem('image')}
              >
                <Plus className="w-10 h-10 text-[#FFD700] mb-2" />
                <p className="text-white font-medium text-center">Add More Work</p>
              </AnimatedCard>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TailorProfile;
