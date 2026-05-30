import React, { useState, useEffect } from 'react';
import { useSearchParams, useLocation } from 'react-router-dom';
import { User, Camera, Mail, Phone, MapPin, Heart, Package, Star, Edit2, Save, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatedCard, AnimatedCardContent, AnimatedCardHeader, AnimatedCardTitle } from '@/components/ui/AnimatedCard';
import { AnimatedInput } from '@/components/ui/AnimatedInput';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from '@/hooks/useTranslation';
import { getUserProfileTryOns, type ProfileTryOnItem } from '@/lib/userProfileTryOnStorage';

const UserProfile: React.FC = () => {
  const { user, profile } = useAuth();
  const t = useTranslation();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const [isEditing, setIsEditing] = useState(() => searchParams.get('edit') === '1');
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [savedTryOns, setSavedTryOns] = useState<ProfileTryOnItem[]>([]);
  const [loadingTryOns, setLoadingTryOns] = useState(true);
  const [formData, setFormData] = useState({
    name: profile?.full_name || user?.email || '',
    email: user?.email || '',
    phone: '+92 300 1234567',
    address: 'Lahore, Punjab, Pakistan'
  });

  useEffect(() => {
    if (!user?.id) {
      setSavedTryOns([]);
      setLoadingTryOns(false);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoadingTryOns(true);
      try {
        const items = await getUserProfileTryOns(user.id);
        if (!cancelled) setSavedTryOns(items);
      } finally {
        if (!cancelled) setLoadingTryOns(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    if (searchParams.get('edit') === '1') {
      setIsEditing(true);
    }
  }, [searchParams]);

  useEffect(() => {
    const hash = location.hash.replace('#', '');
    if (!hash) return;
    const timer = window.setTimeout(() => {
      document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [location.hash, location.pathname]);

  const formatTryOnDate = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

  const pastOrders = [
    { id: 'ORD-001', item: 'Silk Kameez', tailor: 'Master Ali Tailors', date: '10 Dec 2024', status: 'Delivered', rating: 5 },
    { id: 'ORD-002', item: 'Formal Suit', tailor: 'Royal Stitch House', date: '5 Dec 2024', status: 'Delivered', rating: 4 },
  ];

  const reviewsSubmitted = [
    { id: 1, tailor: 'Master Ali Tailors', rating: 5, comment: 'Excellent work! Perfect stitching and on-time delivery.', date: '12 Dec 2024' },
    { id: 2, tailor: 'Royal Stitch House', rating: 4, comment: 'Good quality, minor delay but worth it.', date: '8 Dec 2024' },
  ];

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => setProfileImage(ev.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    setIsEditing(false);
  };

  return (
    <div className="relative min-h-screen bg-[#8B1538] overflow-hidden">
      <AnimatedBackground />

      <div className="space-y-8 relative z-10 p-6 md:p-12">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-extrabold mb-2 flex items-center gap-3 text-white">
            <User className="w-8 h-8 text-[#FFD700]" />
            {t('myProfile')}
          </h1>
          <p className="text-white font-semibold">{t('manageYourAccountAndViewYourHistory')}</p>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Profile Card */}
          <AnimatedCard
            id="account-settings"
            variant="glass"
            hoverEffect="glow"
            className="lg:col-span-1 scroll-mt-24"
          >
            <AnimatedCardContent className="pt-8 text-center">
              {/* Avatar */}
              <div className="relative inline-block mb-4">
                <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-[#FFD700]/40 mx-auto">
                  {profileImage ? (
                    <img src={profileImage} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#8B1538]/20 to-[#D4A017]/20 flex items-center justify-center">
                      <User className="w-16 h-16 text-[#FFD700]" />
                    </div>
                  )}
                </div>
                <label className="absolute bottom-0 right-0 w-10 h-10 rounded-full bg-gradient-to-r from-[#D4A017] to-[#FFD700] text-black flex items-center justify-center cursor-pointer hover:scale-110 transition-transform shadow-lg animate-bounce-soft">
                  <Camera className="w-5 h-5" />
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
              </div>

              {isEditing ? (
                <div className="space-y-4 text-left">
                  <AnimatedInput
                    label={t('fullName')}
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="font-medium text-[#A31D45]"
                  />
                  <AnimatedInput
                    label={t('email')}
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="font-medium text-[#A31D45]"
                  />
                  <AnimatedInput
                    label={t('phone')}
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="font-medium text-[#A31D45]"
                  />
                  <AnimatedInput
                    label={t('address')}
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="font-medium text-[#A31D45]"
                  />
                  <div className="flex gap-2 pt-2">
                    <Button variant="hero" onClick={handleSave} className="flex-1 bg-gradient-to-r from-[#D4A017] to-[#FFD700] text-black font-bold">
                      <Save className="w-4 h-4 mr-2" />
                      {t('save')}
                    </Button>
                    <Button variant="outline" onClick={() => setIsEditing(false)} className="border-black text-black hover:bg-black/10 font-bold">
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <h2 className="text-xl font-extrabold mb-1 text-[#8B1538]">{formData.name}</h2>
          
                  
                  <div className="space-y-3 text-left">
                    <div className="flex items-center gap-3 p-3 bg-white/20 rounded-xl border border-black/10">
                      <Mail className="w-5 h-5 text-[#FFD700]" />
                      <span className="font-medium text-[#A31D45]">{formData.email}</span>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-white/20 rounded-xl border border-black/10">
                      <Phone className="w-5 h-5 text-[#FFD700]" />
                      <span className="font-medium text-[#A31D45]">{formData.phone}</span>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-white/20 rounded-xl border border-black/10">
                      <MapPin className="w-5 h-5 text-[#FFD700]" />
                      <span className="font-medium text-[#A31D45]">{formData.address}</span>
                    </div>
                  </div>

                  <Button variant="outline" onClick={() => setIsEditing(true)} className="w-full mt-4 border-black text-[#8B1538] hover:bg-black/10 font-bold">
                    <Edit2 className="w-4 h-4 mr-2" />
                    {t('editProfile')}
                  </Button>
                </>
              )}
            </AnimatedCardContent>
          </AnimatedCard>

          {/* Right Column */}
          <div className="lg:col-span-2 space-y-8">
            {/* Saved Designs */}
            <AnimatedCard id="saved-designs" variant="glass" className="scroll-mt-24">
              <AnimatedCardHeader>
                <AnimatedCardTitle className="flex items-center gap-2 text-[#A31D45] font-extrabold">
                  <Heart className="w-5 h-5 text-[#FFD700]" />
                  {t('savedDesigns')}
                </AnimatedCardTitle>
              </AnimatedCardHeader>
              <AnimatedCardContent>
                {loadingTryOns ? (
                  <p className="text-base font-medium text-[#A31D45]/70">Loading saved try-ons…</p>
                ) : savedTryOns.length === 0 ? (
                  <p className="text-base font-medium text-[#A31D45]/70">
                    No saved try-on images yet. Generate a try-on and tap &quot;Save to Profile&quot;.
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-3 gap-4">
                    {savedTryOns.map((design, index) => (
                      <div
                        key={design.id}
                        className={`group relative rounded-xl overflow-hidden cursor-pointer hover-bounce animate-fade-scale stagger-${index + 1} border-2 border-white/20`}
                      >
                        <img
                          src={design.tryon_output}
                          alt="Saved virtual try-on"
                          className="w-full h-40 object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                        <div className="absolute bottom-2 left-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <p className="text-sm font-bold text-white">Virtual Try-On</p>
                          <p className="text-xs font-bold text-[#FFD700]">{formatTryOnDate(design.created_at)}</p>
                        </div>
                        <button className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Heart className="w-4 h-4 text-[#FFD700] fill-[#FFD700]" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </AnimatedCardContent>
            </AnimatedCard>

            {/* Past Orders */}
            <AnimatedCard variant="glass">
              <AnimatedCardHeader>
                <AnimatedCardTitle className="flex items-center gap-2 text-[#A31D45] font-extrabold">
                  <Package className="w-5 h-5 text-[#FFD700]" />
                  {t('pastOrders')}
                </AnimatedCardTitle>
              </AnimatedCardHeader>
              <AnimatedCardContent>
                <div className="space-y-3">
                  {pastOrders.map((order) => (
                    <div key={order.id} className="flex items-center justify-between p-4 bg-white/20 rounded-xl hover:bg-white/30 transition-colors border border-black/10">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-black/10 flex items-center justify-center">
                          <Package className="w-6 h-6 text-[#FFD700]" />
                        </div>
                        <div>
                          <p className="font-bold text-white">{order.item}</p>
                          <p className="font-medium text-[#A31D45]">{order.tailor} • {order.date}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="inline-block px-3 py-1 rounded-full text-xs font-bold text-[#FFD700] bg-black/20">
                          {order.status}
                        </span>
                        <div className="flex items-center gap-1 mt-1 justify-end">
                          {[...Array(5)].map((_, i) => (
                            <Star key={i} className={`w-3 h-3 ${i < order.rating ? 'text-[#FFD700] fill-[#FFD700]' : 'text-[#8B1538]/70'}`} />
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </AnimatedCardContent>
            </AnimatedCard>

            {/* Reviews Submitted */}
            <AnimatedCard variant="glass">
              <AnimatedCardHeader>
                <AnimatedCardTitle className="flex items-center gap-2 text-[#A31D45] font-extrabold">
                  <Star className="w-5 h-5 text-[#FFD700]" />
                  {t('reviewsSubmitted')}
                </AnimatedCardTitle>
              </AnimatedCardHeader>
              <AnimatedCardContent>
                <div className="space-y-4">
                  {reviewsSubmitted.map((review) => (
                    <div key={review.id} className="p-4 bg-white/20 rounded-xl border border-black/10">
                      <div className="flex items-center justify-between mb-2">
                        <p className="font-bold text-white">{review.tailor}</p>
                        <div className="flex items-center gap-1">
                          {[...Array(5)].map((_, i) => (
                            <Star key={i} className={`w-4 h-4 ${i < review.rating ? 'text-[#FFD700] fill-[#FFD700]' : 'text-[#8B1538]/70'}`} />
                          ))}
                        </div>
                      </div>
                      <p className="font-medium text-[#A31D45]">{review.comment}</p>
                      <p className="text-xs font-bold text-[#FFD700] mt-2">{review.date}</p>
                    </div>
                  ))}
                </div>
              </AnimatedCardContent>
            </AnimatedCard>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserProfile;
