import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { GlassmorphicCard } from '@/components/ui/GlassmorphicCard';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import {
  Scissors,
  UserCheck,
  MailCheck,
  Store,
  ShoppingBag,
  ArrowRight,
  ChevronRight,
  Star,
  Shield,
  TrendingUp,
} from 'lucide-react';
import { useTranslation } from '@/hooks/useTranslation';

const TailorIntroPage = () => {
  const navigate = useNavigate();
  const t = useTranslation();

  const steps = [
    {
      number: '01',
      icon: UserCheck,
      title: t('tailorStep1Title'),
      description: t('tailorStep1Desc'),
      color: 'text-[#D4A017]',
      bg: 'bg-[#D4A017]/10',
      border: 'border-[#D4A017]/20',
    },
    {
      number: '02',
      icon: MailCheck,
      title: t('tailorStep2Title'),
      description: t('tailorStep2Desc'),
      color: 'text-emerald-400',
      bg: 'bg-emerald-400/10',
      border: 'border-emerald-400/20',
    },
    {
      number: '03',
      icon: Store,
      title: t('tailorStep3Title'),
      description: t('tailorStep3Desc'),
      color: 'text-blue-400',
      bg: 'bg-blue-400/10',
      border: 'border-blue-400/20',
    },
    {
      number: '04',
      icon: ShoppingBag,
      title: t('tailorStep4Title'),
      description: t('tailorStep4Desc'),
      color: 'text-purple-400',
      bg: 'bg-purple-400/10',
      border: 'border-purple-400/20',
    },
  ];

  const highlights = [
    { icon: TrendingUp, text: t('tailorHighlight1') },
    { icon: Shield, text: t('tailorHighlight2') },
    { icon: Star, text: t('tailorHighlight3') },
  ];

  return (
    <div className="relative min-h-screen bg-[#8B1538] p-4 overflow-hidden">
      <AnimatedBackground />

      <div className="relative z-10 max-w-2xl mx-auto py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-[#D4A017]/10 rounded-2xl mb-5 border border-[#D4A017]/20">
            <Scissors className="w-10 h-10 text-[#D4A017]" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-3">
            {t('becomeTailor')}
          </h1>
          <p className="text-white/70 text-base max-w-md mx-auto leading-relaxed">
            {t('tailorIntroSubtitle')}
          </p>
        </div>

        {/* Highlights */}
        <div className="flex flex-wrap justify-center gap-3 mb-8">
          {highlights.map(({ icon: Icon, text }) => (
            <div
              key={text}
              className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-full px-4 py-2"
            >
              <Icon className="w-4 h-4 text-[#D4A017]" />
              <span className="text-sm text-white/80">{text}</span>
            </div>
          ))}
        </div>

        {/* Steps */}
        <GlassmorphicCard className="p-6 mb-6">
          <h2 className="text-lg font-semibold text-white mb-5 text-center">
            {t('howItWorks')}
          </h2>

          <div className="space-y-4">
            {steps.map((step, index) => {
              const Icon = step.icon;
              return (
                <div key={step.number} className="relative">
                  <div
                    className={`flex items-start gap-4 p-4 rounded-xl border ${step.bg} ${step.border} transition-all`}
                  >
                    {/* Step number badge */}
                    <div className="flex-shrink-0 flex flex-col items-center">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${step.bg} border ${step.border}`}
                      >
                        <Icon className={`w-5 h-5 ${step.color}`} />
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs font-bold ${step.color} opacity-70`}>
                          STEP {step.number}
                        </span>
                      </div>
                      <h3 className="text-white font-semibold text-sm mb-1">{step.title}</h3>
                      <p className="text-white/60 text-xs leading-relaxed">{step.description}</p>
                    </div>

                    <ChevronRight className={`w-4 h-4 ${step.color} flex-shrink-0 mt-3 opacity-60`} />
                  </div>

                  {/* Connector line */}
                  {index < steps.length - 1 && (
                    <div className="flex justify-center my-1">
                      <div className="w-px h-3 bg-white/10" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </GlassmorphicCard>

        {/* CTA */}
        <div className="space-y-3">
          <Button
            onClick={() => navigate('/tailor-register')}
            className="w-full h-13 text-base font-semibold py-3"
          >
            <span className="flex items-center gap-2">
              {t('continueToRegister')}
              <ArrowRight className="w-5 h-5" />
            </span>
          </Button>

          <p className="text-center text-white/60 text-sm">
            {t('alreadyTailorAccount')}{' '}
            <Link to="/auth" className="text-[#D4A017] hover:text-[#E6B31E] transition-colors font-medium">
              {t('signIn')}
            </Link>
          </p>

          <div className="text-center">
            <Link to="/" className="text-sm text-white/50 hover:text-white/80 transition-colors">
              {t('backToHome')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TailorIntroPage;
