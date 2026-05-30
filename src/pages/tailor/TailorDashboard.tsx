import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, DollarSign, Star, TrendingUp, ArrowRight, Clock, CheckCircle, Scissors, Award } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { motion } from 'framer-motion';
import { useTranslation } from '@/hooks/useTranslation';
import { getTailorOrderStats, getTailorConfirmedOrders, type ConfirmedOrder } from '@/lib/ordersApi';
import { getMarketplaceOrders } from '@/lib/ordersApi';

const TailorDashboard: React.FC = () => {
  const { user, profile, isDemoMode, tailorApplication, role } = useAuth();
  const t = useTranslation();

  const [orderStats, setOrderStats]   = useState({ total: 0, pending: 0, completed: 0 });
  const [openOrders, setOpenOrders]   = useState(0);
  const [recentOrders, setRecent]     = useState<ConfirmedOrder[]>([]);

  useEffect(() => {
    if (!user) return;
    getTailorOrderStats(user.id).then(setOrderStats).catch(() => {});
    getTailorConfirmedOrders(user.id).then((orders) => setRecent(orders.slice(0, 3))).catch(() => {});
    getMarketplaceOrders().then((orders) => setOpenOrders(orders.length)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const stats = [
    { label: t('pendingOrdersLabel'), value: orderStats.pending, icon: Package, gradient: 'from-[#D4A017] to-[#B8860B]', trend: '' },
    { label: 'Open in Marketplace', value: openOrders, icon: DollarSign, gradient: 'from-[#FFD700] to-[#FFA500]', trend: '' },
    { label: t('ratingLabel'), value: '—', icon: Star, gradient: 'from-[#FFD700] to-[#C41E3A]', trend: '' },
    { label: t('completedLabel'), value: orderStats.completed, icon: TrendingUp, gradient: 'from-[#A31D45] to-[#6B0F2D]', trend: '' },
  ];

  const STATUS_MAP: Record<string, string> = {
    pending: 'New',
    in_progress: 'In Progress',
    completed: 'Completed',
    delivered: 'Delivered',
  };

  const getPriorityColor = (priority: string) => {
    const colors: Record<string, string> = {
      high: 'bg-[#FF4444]/20 text-[#FF6666] border border-[#FF4444]/40',
      medium: 'bg-[#FFD700]/20 text-[#FFD700] border border-[#FFD700]/40',
      low: 'bg-[#4CAF50]/20 text-[#4CAF50] border border-[#4CAF50]/40',
    };
    return colors[priority] || 'bg-muted';
  };

  const cardClasses =
    "relative bg-white/50 backdrop-blur-sm border border-white/30 p-4 rounded-2xl flex flex-col justify-center shadow-lg";

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-[#FFE5B4] to-[#FFD1A4] px-6 md:px-12 overflow-hidden">
      <AnimatedBackground />

      <div className="space-y-8 relative z-10">

        {/* Welcome Header */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ duration: 1 }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#FFDAB9]/80 via-[#FFE4C4]/70 to-[#FFEBCD]/70 p-8 md:p-12 backdrop-blur-sm border border-[#D4A017]/20 shadow-2xl mx-1"
        >
          <div className="flex items-center gap-3">
      
            <div>
              <h1 className="text-3xl md:text-4xl font-bold text-[#5A0A1F]">
                {t('tailorDashHello')}, {profile?.full_name || user?.email?.split('@')[0] || 'there'}!
              </h1>
              <p className="text-[#A31D45] text-lg font-medium">
                Here’s {t('tailorDashSubtitle')}
              </p>
            </div>
          </div>
        </motion.div>

        {/* Stats / Actions Cards */}
        <motion.div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <motion.div
                key={stat.label}
                className={cardClasses + " mx-1 cursor-pointer"}
                whileHover={{ scale: 1.03, y: -3, boxShadow: "0px 10px 25px rgba(0,0,0,0.15)" }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: "spring", stiffness: 120, damping: 12 }}
              >
                <div className="flex flex-col items-center gap-4">
                  <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-[#D4A017] to-[#B8860B] flex items-center justify-center shadow-lg">
                    <Icon className="w-7 h-7 text-white" />
                  </div>
                  <h3 className="text-[#5A0A1F] text-xl font-bold text-center">{stat.label}</h3>
                  <p className="text-[#7D1432]/90 text-center text-2xl font-bold">{stat.value}</p>
                  <p className="text-[#A31D45]/80 mt-2 text-center font-medium">{stat.trend}</p>
                </div>
              </motion.div>
            );
          })}
        </motion.div>

        {/* Pending Orders */}
        <div className="grid lg:grid-cols-3 gap-6">

          <div className={cardClasses + " lg:col-span-2 p-3 max-h-96 overflow-y-auto mx-1"}>
              <h2 className="text-xl font-bold mb-3 text-center text-[#5A0A1F]">
              {t('pendingOrdersLabel')}
            </h2>
            <div className="space-y-2">
              {recentOrders.length === 0 ? (
                <p className="text-center text-[#A31D45]/60 text-sm py-4">No confirmed orders yet</p>
              ) : recentOrders.map(order => (
                <motion.div
                  key={order.id}
                  className="flex justify-between items-center p-2 rounded-xl bg-[#FFE5B4]/60 border-2 border-[#FFDAC1] shadow-sm cursor-pointer"
                  whileHover={{ scale: 1.02, y: -2, boxShadow: "0px 8px 20px rgba(0,0,0,0.15)" }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 120, damping: 12 }}
                >
                  <div>
                    <p className="font-bold text-[#5A0A1F]">{order.selected_design_names ?? 'Custom Order'}</p>
                    <p className="text-sm text-[#A31D45]">#{order.id.slice(0, 8).toUpperCase()}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-[#7D1432]">{STATUS_MAP[order.status] ?? order.status}</p>
                    <p className="text-xs text-[#A31D45]/60">Rs. {order.final_amount.toLocaleString()}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Quick Stats */}
          <div className={cardClasses + " p-4 mx-1"}>
            <h2 className="text-xl font-bold flex items-center justify-center gap-2 text-[#5A0A1F] mb-3">
              <div className="w-5 h-5 text-[#D4A017]" />
              Your Stats
            </h2>
            <div className="space-y-2">
              <div className="p-3 rounded-xl bg-gradient-to-br from-[#D4A017]/90 to-[#D4A017]/30 border border-[#D4A017]/35">
                <p className="text-xs text-white/80">Total Orders</p>
                <p className="text-2xl font-bold text-white">{orderStats.total}</p>
              </div>
              <div className="p-3 rounded-xl bg-gradient-to-br from-[#A31D45]/90 to-[#A31D45]/30 border border-[#A31D45]/35">
                <p className="text-xs text-white/80">Completed</p>
                <p className="text-2xl font-bold text-white">{orderStats.completed}</p>
              </div>
              <div className="p-3 rounded-xl bg-gradient-to-br from-[#6B0F2D]/90 to-[#6B0F2D]/30 border border-[#6B0F2D]/35">
                <p className="text-xs text-white/80">In Progress</p>
                <p className="text-2xl font-bold text-white">{orderStats.pending}</p>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default TailorDashboard;
