import React, { useEffect, useState, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import {
  Upload, Palette, Shirt, ShoppingBag, ArrowRight, Sparkles, Crown,
  Layers, PlayCircle, ChevronDown, Scissors, Star, TrendingUp, Clock,
  CheckCircle2, Zap, Users, Award, ChevronRight, Bell, Settings, MessageCircle, User, X,
  BarChart3, Package, Heart, Eye, Wand2, Lock, Gem
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from '@/hooks/useTranslation';
import { getUserOrderStats, getUserOrders, type Order } from '@/lib/ordersApi';
import { toast } from 'sonner';

/* ─────────────────────────────────────────────
   Floating orb / particle background layer
───────────────────────────────────────────── */
const FloatingOrbs: React.FC = () => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden">
    {[
      { w: 600, h: 600, top: '-10%', left: '-5%', from: '#D4A01733', to: '#8B153800', dur: '18s', delay: '0s' },
      { w: 400, h: 400, top: '40%',  left: '60%', from: '#A31D4544', to: '#D4A01700', dur: '22s', delay: '3s' },
      { w: 300, h: 300, top: '70%',  left: '10%', from: '#6B0F2D55', to: '#D4A01700', dur: '16s', delay: '6s' },
      { w: 250, h: 250, top: '15%',  left: '75%', from: '#D4A01722', to: '#A31D4500', dur: '20s', delay: '1s' },
    ].map((o, i) => (
      <div
        key={i}
        style={{
          position: 'absolute',
          width: o.w,
          height: o.h,
          top: o.top,
          left: o.left,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${o.from}, ${o.to})`,
          animation: `floatOrb ${o.dur} ease-in-out infinite alternate`,
          animationDelay: o.delay,
          filter: 'blur(40px)',
        }}
      />
    ))}
    <style>{`
      @keyframes floatOrb {
        0%   { transform: translateY(0px) scale(1); }
        100% { transform: translateY(-40px) scale(1.08); }
      }
      @keyframes shimmer {
        0%   { background-position: -400px 0; }
        100% { background-position: 400px 0; }
      }
      @keyframes spin3d {
        0%   { transform: rotateY(0deg) rotateX(5deg); }
        100% { transform: rotateY(360deg) rotateX(5deg); }
      }
      @keyframes pulse-glow {
        0%, 100% { box-shadow: 0 0 20px rgba(212,160,23,0.3); }
        50%       { box-shadow: 0 0 40px rgba(212,160,23,0.7), 0 0 80px rgba(212,160,23,0.2); }
      }
      @keyframes sparkle {
        0%, 100% { opacity: 0; transform: scale(0); }
        50%       { opacity: 1; transform: scale(1); }
      }
      .card-3d {
        transform-style: preserve-3d;
        transform: perspective(1100px) translateZ(0);
        transition: transform 0.45s cubic-bezier(.17,.67,.35,1.2), box-shadow 0.45s ease, border-color 0.35s ease, filter 0.35s ease;
        box-shadow:
          0 8px 0 rgba(64, 22, 5, 0.24),
          0 16px 30px rgba(0,0,0,0.2),
          0 0 0 1px rgba(212,160,23,0.2),
          0 0 24px rgba(212,160,23,0.14),
          inset 0 1px 0 rgba(255,255,255,0.3);
      }
      .card-3d::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none;
        background: linear-gradient(160deg, rgba(255,255,255,0.24) 0%, transparent 38%, rgba(255,255,255,0.08) 100%);
        mix-blend-mode: screen;
      }
      .card-3d:hover {
        transform: perspective(1100px) translateY(-10px) rotateX(6deg) rotateY(-3deg) scale(1.025);
        border-color: rgba(212,160,23,0.65) !important;
        box-shadow:
          0 12px 0 rgba(64, 22, 5, 0.28),
          0 30px 60px rgba(0,0,0,0.3),
          0 0 0 1px rgba(212,160,23,0.35),
          0 0 42px rgba(212,160,23,0.34),
          inset 0 1px 0 rgba(255,255,255,0.35);
        filter: saturate(1.05);
      }
      .credit-bar {
        background: linear-gradient(90deg, #D4A017, #FFD700, #D4A017);
        background-size: 200% 100%;
        animation: shimmer 2s linear infinite;
      }
      .gold-glow { animation: pulse-glow 2.5s ease-in-out infinite; }
    `}</style>
  </div>
);

/* ─────────────────────────────────────────────
   Sparkle dots scattered on cards
───────────────────────────────────────────── */
const SparkleGroup: React.FC = () => (
  <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-2xl">
    {[
      { top: '12%', left: '88%', delay: '0s', size: 4 },
      { top: '75%', left: '5%',  delay: '0.8s', size: 3 },
      { top: '30%', left: '92%', delay: '1.4s', size: 5 },
      { top: '85%', left: '80%', delay: '0.3s', size: 3 },
    ].map((s, i) => (
      <div
        key={i}
        style={{
          position: 'absolute',
          top: s.top,
          left: s.left,
          width: s.size,
          height: s.size,
          borderRadius: '50%',
          background: '#D4A017',
          animation: `sparkle 2.5s ease-in-out infinite`,
          animationDelay: s.delay,
        }}
      />
    ))}
  </div>
);

/* ─────────────────────────────────────────────
   Credit / Plan Badge (top-right or inline)
───────────────────────────────────────────── */
const CreditSystem: React.FC<{ credits: number; plan: string }> = ({ credits, plan }) => {
  const maxCredits = 5;
  const pct = (credits / maxCredits) * 100;
  const isPro = plan === 'pro';
  const [showPlans, setShowPlans] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.4 }}
      className="card-3d relative overflow-hidden rounded-2xl border border-white/25 backdrop-blur-xl min-h-[390px]"
      style={{
        background: 'linear-gradient(135deg, rgba(139,21,56,0.85) 0%, rgba(107,15,45,0.92) 50%, rgba(70,8,28,0.95) 100%)',
        boxShadow: '0 20px 60px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)',
      }}
    >
      <SparkleGroup />
      {/* Top plan badge */}
      <div className="px-6 pt-6 pb-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div
              className="gold-glow w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #D4A017, #B8860B)' }}
            >
              <Gem className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-widest text-white/60 font-semibold">Current Plan</p>
              <p className="text-white font-bold text-base leading-tight capitalize">{plan === 'free' ? 'Free Tier' : 'Pro Plan'}</p>
            </div>
          </div>
          {!isPro && (
            <button
              type="button"
              onClick={() => setShowPlans(true)}
              className="text-xs font-bold px-3.5 py-1.5 rounded-full border border-[#D4A017]/60 text-[#FFD87A] hover:bg-[#D4A017]/20 transition-colors whitespace-nowrap"
            >
              Upgrade ↑
            </button>
          )}
          {isPro && (
            <span className="text-[11px] font-bold px-3 py-1.5 rounded-full bg-gradient-to-r from-[#D4A017] to-amber-500 text-white">
              ✦ Active
            </span>
          )}
        </div>

        {/* Credits */}
        <div className="mb-3">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-sm text-white/70 font-medium flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#D4A017]" />
              AI Credits
            </span>
            <span className="text-sm font-bold text-white">{credits} <span className="text-white/40">/ {maxCredits}</span></span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="credit-bar h-full rounded-full transition-all duration-700"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* AI Features */}
        <div className="space-y-1.5">
          {[
            { name: 'Design Generation', used: true, icon: Wand2 },
            { name: 'Virtual Try-On', used: true, icon: Shirt },
            { name: 'AI Assistance', used: true, icon: MessageCircle },
          ].map((f, i) => (
            <div key={i} className="flex items-center gap-2.5">
              <div
                className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{
                  background: f.used
                    ? 'linear-gradient(135deg, rgba(212,160,23,0.3), rgba(184,134,11,0.2))'
                    : 'rgba(255,255,255,0.05)',
                  border: f.used ? '1px solid rgba(212,160,23,0.4)' : '1px solid rgba(255,255,255,0.1)',
                }}
              >
                {f.used
                  ? <f.icon className="w-3.5 h-3.5 text-[#D4A017]" />
                  : <Lock className="w-3 h-3 text-white/30" />}
              </div>
              <span className={`text-sm font-medium ${f.used ? 'text-white/90' : 'text-white/30'}`}>{f.name}</span>
              {f.used && <CheckCircle2 className="w-3 h-3 text-[#D4A017] ml-auto" />}
            </div>
          ))}
        </div>
      </div>

      {/* Upgrade CTA */}
      {!isPro && (
        <div
          className="mx-4 mb-5 p-3.5 rounded-xl text-center cursor-pointer hover:brightness-110 transition-all"
          style={{ background: 'linear-gradient(135deg, #D4A017, #B8860B)' }}
          onClick={() => setShowPlans(true)}
        >
          <p className="text-white font-bold text-sm">✦ Unlock Unlimited AI</p>
          <p className="text-white/80 text-xs mt-0.5">Flexible passes available</p>
        </div>
      )}

      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showPlans && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[140] bg-black/75 backdrop-blur-sm p-4"
              onClick={() => setShowPlans(false)}
            >
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 24, scale: 0.98 }}
                onClick={(e) => e.stopPropagation()}
                className="max-w-6xl mx-auto mt-4 rounded-3xl border border-[#D4A017]/45 bg-gradient-to-b from-[#5A0A1F] via-[#4A0A1B] to-[#3A0616] p-6 md:p-8 shadow-[0_0_45px_rgba(212,160,23,0.35)]"
              >
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-2xl md:text-4xl font-black text-[#FFE8A3]">Upgrade to Paid AI Plan</h3>
                  <button type="button" onClick={() => setShowPlans(false)} className="w-10 h-10 rounded-full border border-[#D4A017]/40 bg-white/5 hover:bg-white/10 text-white/80 flex items-center justify-center">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-white/80 text-base md:text-2xl mb-6">
                  Choose the plan that best fits your needs and unlock unlimited AI access!
                </p>

                <div className="rounded-2xl border border-[#D4A017]/30 bg-white/5 p-4 md:p-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { title: '$1', name: 'One-Day Trial', credits: 20, desc: 'Get unlimited AI access for just $1 during the first day.' },
                      { title: '$5', name: 'One-Week Plan', credits: 80, desc: 'Enjoy unlimited AI access for one week.' },
                      { title: '$9', name: 'Fifteen-Day Plan', credits: 180, desc: 'Unlock full AI access for half a month.' },
                      { title: '$15', name: 'Monthly Plan', credits: 400, desc: 'Get unlimited AI access every month.' },
                    ].map((planItem) => (
                      <button
                        type="button"
                        key={planItem.name}
                        className="text-left rounded-2xl border border-[#D4A017]/35 bg-gradient-to-b from-[#7A1233]/70 to-[#4A091B]/70 hover:from-[#8A1A3D]/80 hover:to-[#5A0A1F]/80 p-4 transition-all duration-300 shadow-[0_0_16px_rgba(212,160,23,0.16)]"
                        onClick={() => {
                          toast.success(`${planItem.name} selected (${planItem.credits} AI Credits)`);
                          setShowPlans(false);
                        }}
                      >
                        <p className="text-[#FFE8A3] font-black text-4xl">{planItem.title}</p>
                        <p className="text-white font-bold text-2xl mt-1">{planItem.name}</p>
                        <p className="text-white/85 text-lg mt-1">{planItem.credits} AI Credits</p>
                        <p className="text-white/80 text-sm mt-2 min-h-[48px]">{planItem.desc}</p>
                        <div className="mt-4 rounded-full border border-[#D4A017]/60 bg-gradient-to-r from-[#D4A017]/25 to-amber-500/25 px-4 py-2 text-center text-[#FFE8A3] font-bold">
                          Get Started
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-6 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowPlans(false)}
                    className="px-10 py-2.5 rounded-full border border-[#D4A017]/45 bg-white/10 hover:bg-white/20 text-[#FFE8A3] font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </motion.div>
  );
};

/* ─────────────────────────────────────────────
   Stat Card
───────────────────────────────────────────── */
const StatCard: React.FC<{ label: string; value: number; icon: React.ElementType; color: string; delay: number }> = ({
  label, value, icon: Icon, color, delay
}) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay }}
    className="card-3d relative overflow-hidden rounded-2xl p-4 border border-white/40 bg-white/50 backdrop-blur-md"
    style={{
      boxShadow: '0 10px 26px rgba(0,0,0,0.14)',
    }}
  >
    <div
      className="absolute -top-4 -right-4 w-20 h-20 rounded-full opacity-20"
      style={{ background: color, filter: 'blur(20px)' }}
    />
    <div className="flex items-start justify-between">
      <div>
        <p className="text-[#5A0A1F]/70 text-xs font-semibold uppercase tracking-wider mb-1">{label}</p>
        <p className="text-[#5A0A1F] text-3xl font-black">{value}</p>
      </div>
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center"
        style={{ background: `${color}33`, border: `1px solid ${color}55` }}
      >
        <Icon className="w-5 h-5" style={{ color }} />
      </div>
    </div>
    <div className="mt-3 h-1 rounded-full bg-white/10 overflow-hidden">
      <div className="h-full rounded-full" style={{ width: `${Math.min(value * 20, 100)}%`, background: color }} />
    </div>
  </motion.div>
);

/* ─────────────────────────────────────────────
   Feature Card
───────────────────────────────────────────── */
const FeatureCard: React.FC<{
  icon: React.ElementType; title: string; description: string;
  path: string; index: number; badge?: string;
}> = ({ icon: Icon, title, description, path, index, badge }) => (
  <motion.div
    initial={{ opacity: 0, y: 30 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay: 0.1 * index, type: 'spring', stiffness: 100 }}
    className="card-3d relative group"
  >
    <Link to={path} className="block h-full">
      <div
        className="relative h-full overflow-hidden rounded-2xl border border-white/40 bg-white/50 backdrop-blur-md p-4 cursor-pointer"
        style={{
          boxShadow: '0 8px 28px rgba(0,0,0,0.14), inset 0 1px 0 rgba(255,255,255,0.2)',
        }}
      >
        <SparkleGroup />
        {/* Icon halo */}
        <div className="relative mb-3.5 w-fit">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center"
            style={{
              background: 'linear-gradient(135deg, #D4A017 0%, #B8860B 100%)',
              boxShadow: '0 8px 24px rgba(212,160,23,0.4), inset 0 1px 0 rgba(255,255,255,0.3)',
            }}
          >
            <Icon className="w-6 h-6 text-white" />
          </div>
          <div
            className="absolute -inset-1 rounded-2xl opacity-0 group-hover:opacity-60 transition-opacity duration-300"
            style={{ background: 'radial-gradient(circle, rgba(212,160,23,0.4), transparent)', filter: 'blur(8px)' }}
          />
        </div>

        {badge && (
          <span
            className="absolute top-4 right-4 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider"
            style={{ background: 'linear-gradient(90deg, #D4A017, #FFD700)', color: '#3D0A14' }}
          >
            {badge}
          </span>
        )}

        <h3 className="text-[#5A0A1F] font-bold text-base mb-1 leading-tight">{title}</h3>
        <p className="text-[#5A0A1F]/75 text-sm leading-relaxed mb-3.5">{description}</p>

        <div className="flex items-center gap-1.5 text-[#A31D45] font-semibold text-sm group-hover:gap-3 transition-all duration-300">
          Get Started <ArrowRight className="w-4 h-4" />
        </div>

        {/* Bottom gradient shine on hover */}
        <div
          className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-2xl pointer-events-none"
          style={{ background: 'linear-gradient(135deg, rgba(212,160,23,0.06) 0%, transparent 60%)' }}
        />
      </div>
    </Link>
  </motion.div>
);

/* ─────────────────────────────────────────────
   Order Row
───────────────────────────────────────────── */
/** High-contrast row + badge styles (readable on light glass cards). */
const STATUS_META: Record<
  string,
  {
    label: string;
    badgeText: string;
    badgeBg: string;
    badgeBorder: string;
    iconBg: string;
    iconBorder: string;
    iconColor: string;
  }
> = {
  posted_for_bidding: {
    label: 'Awaiting Bids',
    badgeText: '#78350F',
    badgeBg: '#FFFBEB',
    badgeBorder: '#B45309',
    iconBg: '#FEF3C7',
    iconBorder: '#92400E',
    iconColor: '#451A03',
  },
  bidding: {
    label: 'Receiving Bids',
    badgeText: '#1E3A8A',
    badgeBg: '#EFF6FF',
    badgeBorder: '#2563EB',
    iconBg: '#DBEAFE',
    iconBorder: '#1D4ED8',
    iconColor: '#172554',
  },
  accepted: {
    label: 'Bid Accepted',
    badgeText: '#5B21B6',
    badgeBg: '#F5F3FF',
    badgeBorder: '#7C3AED',
    iconBg: '#EDE9FE',
    iconBorder: '#6D28D9',
    iconColor: '#4C1D95',
  },
  confirmed: {
    label: 'Confirmed',
    badgeText: '#065F46',
    badgeBg: '#ECFDF5',
    badgeBorder: '#059669',
    iconBg: '#D1FAE5',
    iconBorder: '#047857',
    iconColor: '#064E3B',
  },
  in_progress: {
    label: 'In Progress',
    badgeText: '#7C2D12',
    badgeBg: '#FFF7ED',
    badgeBorder: '#C2410C',
    iconBg: '#FFEDD5',
    iconBorder: '#9A3412',
    iconColor: '#431407',
  },
  completed: {
    label: 'Completed',
    badgeText: '#065F46',
    badgeBg: '#ECFDF5',
    badgeBorder: '#059669',
    iconBg: '#D1FAE5',
    iconBorder: '#047857',
    iconColor: '#064E3B',
  },
  cancelled: {
    label: 'Cancelled',
    badgeText: '#991B1B',
    badgeBg: '#FEF2F2',
    badgeBorder: '#DC2626',
    iconBg: '#FEE2E2',
    iconBorder: '#B91C1C',
    iconColor: '#7F1D1D',
  },
};

const STATUS_FALLBACK = {
  label: 'Unknown',
  badgeText: '#3D0615',
  badgeBg: '#F3F4F6',
  badgeBorder: '#5A0A1F',
  iconBg: '#E5E7EB',
  iconBorder: '#4B5563',
  iconColor: '#1F2937',
} as const;

/* ─────────────────────────────────────────────
   Main Dashboard
───────────────────────────────────────────── */
const UserDashboard: React.FC = () => {
  const { user, profile, userProfile } = useAuth();
  const t = useTranslation();
  const [searchParams] = useSearchParams();
  const [stats, setStats]         = useState({ total: 0, active: 0, completed: 0 });
  const [recentOrders, setRecent] = useState<Order[]>([]);
  const [showGuideVideo, setShowGuideVideo] = useState(() => searchParams.get('demo') === '1');
  const [aiCredits]               = useState(3); // replace with real fetch
  const [plan]                    = useState<'free' | 'pro'>('free'); // replace with real fetch
  const displayName = profile?.full_name || userProfile?.fullName || user?.email?.split('@')[0] || 'there';

  useEffect(() => {
    if (searchParams.get('demo') === '1') {
      setShowGuideVideo(true);
      const timer = window.setTimeout(() => {
        document.getElementById('guide-demo')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 350);
      return () => window.clearTimeout(timer);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!user) return;
    getUserOrderStats(user.id).then(setStats).catch(() => {});
    getUserOrders(user.id).then((o) => setRecent(o.slice(0, 5))).catch(() => {});
  }, [user?.id]);

  const features = [
    {
      icon: Wand2,
      title: 'Design Generation',
      description: 'Create your outfit from fabric and style choices.',
      path: '/dashboard/studio',
      badge: 'Core',
    },
    {
      icon: Shirt,
      title: 'Virtual Try-On',
      description: 'Preview how the stitched dress looks on you.',
      path: '/dashboard/tryon',
      badge: 'AI',
    },
    {
      icon: MessageCircle,
      title: 'AI Assistance',
      description: 'Get instant help and design advice from AI.',
      path: '/dashboard/chatbot',
    },
  ];

  return (
    <div className="relative min-h-screen bg-[#8B1538] overflow-x-hidden">
      <AnimatedBackground />
      <FloatingOrbs />
      {/* Subtle grid overlay */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
                            linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)`,
          backgroundSize: '60px 60px',
        }}
      />

      <div className="relative z-10 px-5 md:px-8 lg:px-12 py-8 max-w-[1440px] mx-auto space-y-8">

        {/* ── TOP: Welcome + Credit System ── */}
        <div className="grid lg:grid-cols-[1fr_360px] gap-6 items-start">

          {/* Welcome Card */}
          <motion.div
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, type: 'spring' }}
            className="card-3d relative overflow-hidden rounded-3xl border border-[#FFD700]/35 bg-gradient-to-br from-[#8A1A3D] via-[#6A1230] to-[#4A091B] p-10 md:p-12 transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0"
            style={{
              boxShadow: '0 10px 0 #3A0715, 0 16px 24px rgba(0,0,0,0.36), 0 0 22px rgba(212,160,23,0.2), inset 0 1px 0 rgba(255,255,255,0.2)',
            }}
          >
            <SparkleGroup />
            {/* Decorative ring */}
            <div
              className="absolute -top-20 -right-20 w-64 h-64 rounded-full opacity-10 border-4 border-[#D4A017]"
              style={{ animation: 'spin3d 20s linear infinite' }}
            />
            <div className="flex flex-col md:flex-row md:items-center gap-6">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className="gold-glow w-12 h-12 rounded-2xl flex items-center justify-center"
                    style={{ background: 'linear-gradient(135deg, #D4A017, #B8860B)' }}
                  >
                    <Scissors className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="text-[#FFE8A3]/75 text-xs uppercase tracking-widest font-semibold">Welcome back</p>
                    <h1 className="text-white font-black text-3xl md:text-4xl leading-tight">
                      {displayName}
                    </h1>
                  </div>
                </div>
                <p className="text-white/80 text-lg max-w-2xl">
                  Your personal tailoring studio — designs and AI-powered previews, all in one place.
                </p>

                {/* Quick action pills */}
                <div className="flex flex-wrap gap-3 mt-5">
                  <Link
                    to="/dashboard/order-workspace?mode=manual"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full font-extrabold text-base text-[#5A0A1F] border border-[#A87410]/55 transition-all duration-300 hover:-translate-y-0.5 hover:scale-105 active:translate-y-0 active:scale-100"
                    style={{
                      background: 'linear-gradient(145deg, #F7D47A 0%, #E7B84B 45%, #C88F1C 100%)',
                      boxShadow: '0 8px 0 #7A4A08, 0 14px 24px rgba(122,74,8,0.35), inset 0 1px 0 rgba(255,255,255,0.55)',
                    }}
                  >
                    <Zap className="w-4 h-4 text-[#7A4A08]" /> New Order
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowGuideVideo(p => !p)}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full font-extrabold text-base text-[#5A0A1F] border border-[#A87410]/55 transition-all duration-300 hover:-translate-y-0.5 hover:scale-105 active:translate-y-0 active:scale-100"
                    style={{
                      background: 'linear-gradient(145deg, #F7D47A 0%, #E7B84B 45%, #C88F1C 100%)',
                      boxShadow: '0 8px 0 #7A4A08, 0 14px 24px rgba(122,74,8,0.35), inset 0 1px 0 rgba(255,255,255,0.55)',
                    }}
                  >
                    <PlayCircle className="w-4 h-4 text-[#7A4A08]" />
                    Watch Demo
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showGuideVideo ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              </div>
            </div>

            {/* Demo video */}
            <AnimatePresence>
              {showGuideVideo && (
                <motion.div
                  id="guide-demo"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-6 overflow-hidden rounded-2xl border border-white/20 bg-black/30"
                >
                  <video controls className="w-full max-h-72 rounded-2xl">
                    <source src="/videos/user-guide-demo.mp4" type="video/mp4" />
                  </video>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Credit System Panel */}
          <CreditSystem credits={aiCredits} plan={plan} />
        </div>

        {/* ── FEATURES GRID ── */}
        <div>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="flex items-center gap-3 mb-5"
          >
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
            <span className="text-white text-lg uppercase tracking-widest font-extrabold">Studio Features</span>
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
          </motion.div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f, i) => (
              <FeatureCard key={i} index={i} {...f} />
            ))}
          </div>
        </div>

        {/* ── BOTTOM: Recent Orders + Activity ── */}
        <div className="grid lg:grid-cols-[1fr_340px] gap-6 pb-8">

          {/* Recent Orders */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="card-3d relative overflow-hidden rounded-2xl border border-white/40 bg-white/50 backdrop-blur-md p-6"
            style={{
              boxShadow: '0 12px 30px rgba(0,0,0,0.16)',
            }}
          >
            <SparkleGroup />
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-[#3D0615] font-bold text-lg flex items-center gap-2.5">
                <Clock
                  className="w-6 h-6 shrink-0 text-[#2A040F]"
                  strokeWidth={2.75}
                  aria-hidden
                />
                Recent Orders
              </h2>
              <Link to="/dashboard/orders" className="text-[#A31D45] text-sm font-semibold hover:underline flex items-center gap-1">
                View all <ChevronRight className="w-4 h-4" />
              </Link>
            </div>

            {recentOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
                  style={{ background: 'rgba(212,160,23,0.1)', border: '1px solid rgba(212,160,23,0.2)' }}
                >
                  <Scissors className="w-8 h-8 text-[#5A0A1F]/80" />
                </div>
                <p className="text-[#5A0A1F]/75 font-medium">No orders yet</p>
                <p className="text-[#5A0A1F]/60 text-sm mt-1">Start by uploading your fabric</p>
                <Link
                  to="/dashboard/fabric-upload"
                  className="mt-4 px-5 py-2 rounded-full text-sm font-bold text-[#A31D45] border border-[#D4A017]/40 hover:bg-[#D4A017]/10 transition-colors"
                >
                  Create First Order →
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {recentOrders.map((order) => {
                  const s = STATUS_META[order.status] ?? {
                    ...STATUS_FALLBACK,
                    label: order.status.replace(/_/g, ' '),
                  };
                  return (
                    <div
                      key={order.id}
                      className="flex items-center gap-4 p-4 rounded-xl border-2 border-[#5A0A1F]/28 bg-white/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] hover:border-[#D4A017]/55 hover:bg-white/90 transition-all group cursor-pointer"
                    >
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm"
                        style={{
                          background: s.iconBg,
                          border: `2px solid ${s.iconBorder}`,
                        }}
                      >
                        <Scissors className="w-5 h-5" strokeWidth={2.25} style={{ color: s.iconColor }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[#3D0615] font-bold text-sm truncate">
                          {order.selected_design_names ?? 'Custom Order'}
                        </p>
                        <p className="text-[#5A0A1F]/70 text-xs font-semibold mt-0.5">
                          #{order.id.slice(0, 8).toUpperCase()}
                        </p>
                      </div>
                      <span
                        className="text-xs font-extrabold px-3.5 py-1.5 rounded-full whitespace-nowrap border-2 leading-tight tracking-tight"
                        style={{
                          color: s.badgeText,
                          backgroundColor: s.badgeBg,
                          borderColor: s.badgeBorder,
                        }}
                      >
                        {s.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>

          {/* Right column: Tips + Quick Links */}
          <div className="space-y-5">
            {/* Profile CTA */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4 }}
              className="card-3d relative overflow-hidden rounded-2xl border border-white/40 p-5 cursor-pointer bg-white/50 backdrop-blur-md hover:shadow-lg hover:shadow-primary/20 transition-all"
              style={{
                boxShadow: '0 10px 28px rgba(0,0,0,0.16)',
              }}
            >
              <div className="flex items-start gap-4">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: 'linear-gradient(135deg, #D4A017, #B8860B)', boxShadow: '0 6px 18px rgba(212,160,23,0.35)' }}
                >
                  <User className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="text-[#5A0A1F] font-bold text-sm">Go to Profile</p>
                  <p className="text-[#5A0A1F]/75 text-xs mt-1 leading-relaxed">
                    Manage account details, preferences and personalization settings.
                  </p>
                  <Link
                    to="/dashboard/profile"
                    className="inline-flex items-center gap-1.5 mt-3 text-[#A31D45] text-xs font-bold hover:gap-2.5 transition-all"
                  >
                    Open Profile <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </motion.div>

            {/* Quick Links */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5 }}
              className="card-3d relative overflow-hidden rounded-2xl border border-white/40 bg-white/50 backdrop-blur-md"
              style={{
                boxShadow: '0 10px 26px rgba(0,0,0,0.16)',
              }}
            >
              <SparkleGroup />
              <div className="p-4 border-b border-white/10">
                <p className="text-[#5A0A1F]/70 text-xs font-bold uppercase tracking-widest">Quick Links</p>
              </div>
              {[
                { icon: Star,       label: 'Saved Designs',   path: '/dashboard/profile#saved-designs',              color: '#8A5A00' },
                { icon: BarChart3,  label: 'My Orders',         path: '/dashboard/orders',                             color: '#1E4F88' },
                { icon: Bell,       label: 'Bid Updates',       path: '/dashboard/bidding',                            color: '#9D1B57' },
                { icon: Settings,   label: 'Account Settings',  path: '/dashboard/profile?edit=1#account-settings',    color: '#5B3FA6' },
              ].map((item, i) => (
                <Link
                  key={i}
                  to={item.path}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-white/35 transition-colors border-b border-white/20 last:border-0 group"
                >
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: `${item.color}22`, border: `1px solid ${item.color}40` }}
                  >
                    <item.icon className="w-4 h-4" style={{ color: item.color }} />
                  </div>
                  <span className="text-[#4A0A1A]/85 text-sm font-medium group-hover:text-[#2F0610] transition-colors">{item.label}</span>
                  <ChevronRight className="w-4 h-4 text-[#4A0A1A]/35 ml-auto group-hover:text-[#2F0610]/70 transition-colors" />
                </Link>
              ))}
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserDashboard;