import React from 'react';
import { DollarSign, TrendingUp, ArrowUpRight, ArrowDownRight, Calendar, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatedCard, AnimatedCardContent, AnimatedCardHeader, AnimatedCardTitle } from '@/components/ui/AnimatedCard';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { useTranslation } from '@/hooks/useTranslation';

const TailorEarnings: React.FC = () => {
  const t = useTranslation();
  const monthlyData = [
    { month: 'Jul', earnings: 32000 },
    { month: 'Aug', earnings: 38000 },
    { month: 'Sep', earnings: 35000 },
    { month: 'Oct', earnings: 42000 },
    { month: 'Nov', earnings: 48000 },
    { month: 'Dec', earnings: 45000 },
  ];

  const maxEarnings = Math.max(...monthlyData.map(d => d.earnings));

  const recentTransactions = [
    { id: 1, type: 'credit', description: 'Bridal Lehenga - Sarah Ahmed', amount: 45000, date: '20 Dec' },
    { id: 2, type: 'credit', description: 'Silk Kameez - Fatima Khan', amount: 8500, date: '18 Dec' },
    { id: 3, type: 'debit', description: 'Fabric Purchase', amount: -5000, date: '15 Dec' },
    { id: 4, type: 'credit', description: 'Party Gown - Ayesha Ali', amount: 15000, date: '12 Dec' },
    { id: 5, type: 'debit', description: 'Accessories Stock', amount: -3500, date: '10 Dec' },
  ];

  return (
    // --- TailorProfile-style animated background ---
    <div className="relative min-h-screen overflow-hidden">
      <AnimatedBackground /> {/* Same animated background as TailorProfile */}

      <div className="space-y-8 relative z-10 p-6 md:p-12 max-w-[1200px] mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold mb-2 flex items-center gap-3 text-white">
              <DollarSign className="w-8 h-8 text-[#FFD700]" />
              {t('tailorEarnings')}
            </h1>
            <p className="text-white/80">{t('trackIncomeAndExpenses')}</p>
          </div>
          <Button variant="outline">
            <Download className="w-4 h-4 mr-2" />
            {t('exportReport')}
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid sm:grid-cols-3 gap-4">
          <AnimatedCard variant="glass" hoverEffect="glow" className="bg-gradient-to-br from-gold/20 to-coral/20">
            <AnimatedCardContent className="pt-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-white/70">{t('thisMonth')}</p>
                  <p className="text-3xl font-bold mt-1 text-white">Rs. 45,000</p>
                </div>
                <div className="flex items-center gap-1 text-mint text-sm">
                  <ArrowUpRight className="w-4 h-4" />
                  +12%
                </div>
              </div>
            </AnimatedCardContent>
          </AnimatedCard>
          <AnimatedCard variant="glass" hoverEffect="glow" className="bg-gradient-to-br from-mint/20 to-secondary/20">
            <AnimatedCardContent className="pt-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-white/70">{t('totalEarnings')}</p>
                  <p className="text-3xl font-bold mt-1 text-white">Rs. 2,40,000</p>
                </div>
                <TrendingUp className="w-8 h-8 text-mint" />
              </div>
            </AnimatedCardContent>
          </AnimatedCard>
          <AnimatedCard variant="glass" hoverEffect="glow" className="bg-gradient-to-br from-lavender/20 to-primary/20">
            <AnimatedCardContent className="pt-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-white/70">{t('pendingPayments')}</p>
                  <p className="text-3xl font-bold mt-1 text-white">Rs. 25,000</p>
                </div>
                <Calendar className="w-8 h-8 text-lavender" />
              </div>
            </AnimatedCardContent>
          </AnimatedCard>
        </div>

        {/* Chart */}
        <AnimatedCard variant="bordered">
          <AnimatedCardHeader>
            <AnimatedCardTitle>{t('monthlyEarnings')}</AnimatedCardTitle>
          </AnimatedCardHeader>
          <AnimatedCardContent>
            <div className="h-64 flex items-end justify-between gap-4 px-4">
              {monthlyData.map((data, index) => (
                <div key={data.month} className="flex-1 flex flex-col items-center">
                  <div
                    className={`w-full bg-gradient-to-t from-primary to-mint rounded-t-lg transition-all duration-500 hover:from-gold hover:to-coral animate-slide-up stagger-${index + 1}`}
                    style={{ height: `${(data.earnings / maxEarnings) * 100}%`, minHeight: '20px' }}
                  />
                  <p className="text-medium font-bold mt-2 text-white">{data.month}</p>
                  <p className="text-medium font-bold text-[#A31D45]">Rs. {(data.earnings / 1000).toFixed(0)}k</p>
                </div>
              ))}
            </div>
          </AnimatedCardContent>
        </AnimatedCard>

        {/* Recent Transactions */}
        <AnimatedCard variant="bordered">
          <AnimatedCardHeader>
            <AnimatedCardTitle>{t('recentTransactions')}</AnimatedCardTitle>
          </AnimatedCardHeader>
          <AnimatedCardContent>
            <div className="space-y-3">
              {recentTransactions.map((tx, index) => (
                <div
                  key={tx.id}
                  className={`flex items-center justify-between p-3 bg-white/30 rounded-xl animate-slide-up stagger-${index + 1}`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      tx.type === 'credit' ? 'bg-yellow-500/10' : 'bg-destructive/20'
                    }`}>
                      {tx.type === 'credit' ? (
                        <ArrowDownRight className="w-8 h-8 text-yellow-700 font-bold" />
                      ) : (
                        <ArrowUpRight className="w-8 h-8 text-destructive font-bold" />
                      )}
                    </div>
                    <div>
                      <p className="font-lg text-[#A31D45]">{tx.description}</p>
                      <p className="text-sm font-bold text-[#A31D45]">{tx.date}</p>
                    </div>
                  </div>
                  <span className={`font-semibold ${tx.type === 'credit' ? 'text-yellow-700' : 'text-destructive'}`}>
                    {tx.type === 'credit' ? '+' : ''}Rs. {Math.abs(tx.amount).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </AnimatedCardContent>
        </AnimatedCard>
      </div>
    </div>
  );
};

export default TailorEarnings;
