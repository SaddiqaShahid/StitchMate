import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ArrowRight, Globe } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { hasChosenLanguage } from '@/contexts/LanguageContext';
import { useTranslation } from '@/hooks/useTranslation';
import { LanguageSelectModal } from '@/components/LanguageSelectModal';

const LANGUAGE_MODAL_DELAY_MS = 900;

const LandingPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const t = useTranslation();
  const skipDelayRef = useRef(false);
  const [languageModalOpen, setLanguageModalOpen] = useState(false);
  const fromPath = (location.state as { from?: string } | null)?.from;

  // Deep link /language-select → lands here with state to open the modal immediately
  useEffect(() => {
    const st = location.state as { openLanguageModal?: boolean } | null;
    if (st?.openLanguageModal) {
      skipDelayRef.current = true;
      setLanguageModalOpen(true);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, location.pathname, navigate]);

  // First visit: show landing briefly, then language popup (stay on this page)
  useEffect(() => {
    if (hasChosenLanguage()) return;
    if (skipDelayRef.current) return;
    const timer = setTimeout(() => setLanguageModalOpen(true), LANGUAGE_MODAL_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  const goGetStarted = () => {
    if (hasChosenLanguage()) navigate('/signup');
    else setLanguageModalOpen(true);
  };

  const handleLanguageConfirmed = () => {
    if (fromPath) {
      navigate(fromPath, { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-[#8B1538] relative overflow-hidden">
      <LanguageSelectModal
        open={languageModalOpen}
        onOpenChange={setLanguageModalOpen}
        onConfirmed={handleLanguageConfirmed}
      />
      <div className="absolute inset-0 overflow-hidden">
        <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1920 1080">
          <defs>
            <filter id="blur1">
              <feGaussianBlur in="SourceGraphic" stdDeviation="0" />
            </filter>
          </defs>

          <motion.path
            d="M0,800 Q300,600 600,700 T1200,750 T1920,800 L1920,1080 L0,1080 Z"
            fill="#5A0A1F"
            animate={{
              d: [
                "M0,800 Q300,600 600,700 T1200,750 T1920,800 L1920,1080 L0,1080 Z",
                "M0,750 Q300,650 600,720 T1200,700 T1920,780 L1920,1080 L0,1080 Z",
                "M0,800 Q300,600 600,700 T1200,750 T1920,800 L1920,1080 L0,1080 Z"
              ]
            }}
            transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
          />

          <motion.path
            d="M0,600 Q400,400 800,550 T1600,600 T1920,650 L1920,1080 L0,1080 Z"
            fill="#6B0F2D"
            opacity="0.9"
            animate={{
              d: [
                "M0,600 Q400,400 800,550 T1600,600 T1920,650 L1920,1080 L0,1080 Z",
                "M0,650 Q400,450 800,600 T1600,650 T1920,700 L1920,1080 L0,1080 Z",
                "M0,600 Q400,400 800,550 T1600,600 T1920,650 L1920,1080 L0,1080 Z"
              ]
            }}
            transition={{ duration: 12, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          />

          <motion.path
            d="M0,450 Q500,250 1000,400 T2000,500 L1920,1080 L0,1080 Z"
            fill="#7D1432"
            opacity="0.85"
            animate={{
              d: [
                "M0,450 Q500,250 1000,400 T2000,500 L1920,1080 L0,1080 Z",
                "M0,500 Q500,300 1000,450 T2000,550 L1920,1080 L0,1080 Z",
                "M0,480 Q500,280 1000,420 T2000,520 L1920,1080 L0,1080 Z",
                "M0,450 Q500,250 1000,400 T2000,500 L1920,1080 L0,1080 Z"
              ]
            }}
            transition={{ duration: 18, repeat: Infinity, ease: "easeInOut", delay: 2 }}
          />

          <motion.path
            d="M0,350 Q600,150 1200,300 T1920,400 L1920,1080 L0,1080 Z"
            fill="#A31D45"
            opacity="0.7"
            animate={{
              d: [
                "M0,350 Q600,150 1200,300 T1920,400 L1920,1080 L0,1080 Z",
                "M0,380 Q600,180 1200,330 T1920,430 L1920,1080 L0,1080 Z",
                "M0,400 Q600,200 1200,350 T1920,450 L1920,1080 L0,1080 Z",
                "M0,350 Q600,150 1200,300 T1920,400 L1920,1080 L0,1080 Z"
              ]
            }}
            transition={{ duration: 14, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
          />

          <motion.ellipse
            cx="-200"
            cy="300"
            rx="600"
            ry="450"
            fill="#D4A017"
            opacity="0.35"
            animate={{
              cx: [-200, -100, -150, -200],
              cy: [300, 250, 280, 300],
              rx: [600, 650, 620, 600],
              ry: [450, 500, 470, 450],
            }}
            transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
          />

          <motion.ellipse
            cx="400"
            cy="-100"
            rx="500"
            ry="400"
            fill="#E6B31E"
            opacity="0.25"
            animate={{
              cx: [400, 500, 450, 400],
              cy: [-100, -50, -80, -100],
              rx: [500, 550, 520, 500],
              ry: [400, 450, 420, 400],
            }}
            transition={{ duration: 16, repeat: Infinity, ease: "easeInOut", delay: 2 }}
          />

          <motion.ellipse
            cx="1600"
            cy="200"
            rx="550"
            ry="400"
            fill="#D4A017"
            opacity="0.3"
            animate={{
              cx: [1600, 1700, 1650, 1600],
              cy: [200, 150, 180, 200],
              rx: [550, 600, 570, 550],
              ry: [400, 450, 420, 400],
            }}
            transition={{ duration: 18, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          />

          <motion.path
            d="M-500,200 Q-200,100 100,180 Q400,260 700,200 Q1000,140 1300,200 Q1600,260 1920,200 L1920,0 L-500,0 Z"
            fill="#B8860B"
            opacity="0.2"
            animate={{
              d: [
                "M-500,200 Q-200,100 100,180 Q400,260 700,200 Q1000,140 1300,200 Q1600,260 1920,200 L1920,0 L-500,0 Z",
                "M-500,250 Q-200,150 100,230 Q400,310 700,250 Q1000,190 1300,250 Q1600,310 1920,250 L1920,0 L-500,0 Z",
                "M-500,230 Q-200,130 100,210 Q400,290 700,230 Q1000,170 1300,230 Q1600,290 1920,230 L1920,0 L-500,0 Z",
                "M-500,200 Q-200,100 100,180 Q400,260 700,200 Q1000,140 1300,200 Q1600,260 1920,200 L1920,0 L-500,0 Z"
              ]
            }}
            transition={{ duration: 22, repeat: Infinity, ease: "easeInOut", delay: 3 }}
          />

          <motion.ellipse
            cx="1200"
            cy="600"
            rx="450"
            ry="350"
            fill="#C49A15"
            opacity="0.18"
            animate={{
              cx: [1200, 1300, 1250, 1200],
              cy: [600, 550, 580, 600],
              rx: [450, 500, 470, 450],
              ry: [350, 400, 370, 350],
            }}
            transition={{ duration: 19, repeat: Infinity, ease: "easeInOut", delay: 1.5 }}
          />

          <motion.path
            d="M0,900 Q480,750 960,850 T1920,900 L1920,1080 L0,1080 Z"
            fill="#4A0818"
            opacity="0.6"
            animate={{
              d: [
                "M0,900 Q480,750 960,850 T1920,900 L1920,1080 L0,1080 Z",
                "M0,920 Q480,770 960,870 T1920,920 L1920,1080 L0,1080 Z",
                "M0,900 Q480,750 960,850 T1920,900 L1920,1080 L0,1080 Z"
              ]
            }}
            transition={{ duration: 13, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
          />
        </svg>

        <motion.div
          className="absolute -bottom-32 -left-32 w-[800px] h-[800px] rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(212, 160, 23, 0.4) 0%, rgba(212, 160, 23, 0.2) 40%, transparent 70%)',
          }}
          animate={{
            scale: [1, 1.2, 1.1, 1],
            x: [0, 50, 20, 0],
            y: [0, -30, -10, 0],
            opacity: [0.4, 0.6, 0.5, 0.4],
          }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
        />

        <motion.div
          className="absolute top-0 -right-48 w-[900px] h-[700px] rounded-full"
          style={{
            background: 'radial-gradient(ellipse, rgba(230, 179, 30, 0.35) 0%, rgba(212, 160, 23, 0.15) 50%, transparent 75%)',
          }}
          animate={{
            scale: [1, 1.15, 1.05, 1],
            x: [0, -40, -15, 0],
            y: [0, 40, 15, 0],
            opacity: [0.35, 0.5, 0.4, 0.35],
          }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut", delay: 1 }}
        />

        <motion.div
          className="absolute top-1/3 left-1/4 w-[600px] h-[600px] rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(196, 154, 21, 0.25) 0%, transparent 60%)',
          }}
          animate={{
            scale: [1, 1.3, 1.1, 1],
            x: [0, 60, 30, 0],
            y: [0, -50, -20, 0],
            opacity: [0.25, 0.4, 0.3, 0.25],
          }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut", delay: 2 }}
        />

        <div className="absolute bottom-0 left-0 right-0 h-96 bg-gradient-to-t from-[#4A0818] via-[#5A0A1F]/80 to-transparent" />
        <div className="absolute top-0 left-0 right-0 h-64 bg-gradient-to-b from-[#8B1538] to-transparent opacity-50" />
      </div>

      <nav className="relative z-50 px-12 py-8">
        <div className="max-w-[1800px] mx-auto flex items-center justify-between">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8 }}
            className="text-5xl font-bold tracking-wide text-white"
          >
            {t('appName')}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="hidden md:flex items-center gap-12 text-white"
          >
            <a href="#" className="text-[15px] font-medium hover:text-[#D4A017] transition-colors tracking-wide">{t('home')}</a>
            <a href="#" className="text-[15px] font-medium hover:text-[#D4A017] transition-colors tracking-wide">{t('tailors')}</a>
            <a href="#" className="text-[15px] font-medium hover:text-[#D4A017] transition-colors tracking-wide">{t('designStudio')}</a>
            <a href="#" className="text-[15px] font-medium hover:text-[#D4A017] transition-colors tracking-wide">{t('virtualTryOn')}</a>
            <a href="#" className="text-[15px] font-medium hover:text-[#D4A017] transition-colors tracking-wide">{t('chatbotAssistant')}</a>
            <a href="#" className="text-[15px] font-medium hover:text-[#D4A017] transition-colors tracking-wide">{t('about')}</a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="flex items-center gap-3"
          >
            <Button
              onClick={() => setLanguageModalOpen(true)}
              variant="ghost"
              aria-label={t('changeLanguage')}
              title={t('changeLanguage')}
              className="
                h-16 px-6 rounded-full border-[3px] border-[#FFF6D9]
                bg-gradient-to-b from-[#FFFDF3] via-[#FFF3C4] to-[#FFE7A0]
                text-[#6B4B00] font-extrabold text-lg tracking-wide
                shadow-[0_12px_0_#D9BE73,0_18px_30px_rgba(255,231,160,0.55)]
                hover:brightness-105 active:translate-y-[2px] active:shadow-[0_10px_0_#D9BE73,0_14px_22px_rgba(255,231,160,0.5)]
                transition-all duration-150
              "
            >
              <Globe className="h-8 w-8 mr-2.5 stroke-[2.5]" />
              <span>Language</span>
            </Button>
            <Button onClick={() => navigate('/auth')} variant="ghost" className="text-white hover:bg-white/10 font-medium">
              {t('signIn')}
            </Button>
          </motion.div>
        </div>
      </nav>

      <div className="relative z-10 max-w-[1800px] mx-auto px-12">
        <div className="grid lg:grid-cols-2 gap-16 items-center min-h-[calc(100vh-120px)]">
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 1, delay: 0.4 }}
            className="relative"
          >
            <div className="relative">
              <motion.div
                className="absolute -left-12 -top-12 w-96 h-96 rounded-full"
                style={{
                  background: 'radial-gradient(circle, rgba(212, 160, 23, 0.3) 0%, transparent 70%)',
                }}
                animate={{
                  scale: [1, 1.1, 1],
                  opacity: [0.3, 0.5, 0.3],
                }}
                transition={{ duration: 4, repeat: Infinity }}
              />

              <div id="demo" className="relative rounded-[2rem] overflow-hidden shadow-2xl">
              <video
  src="/src/assets/we-make-suits.mp4"
  autoPlay
  loop
  muted
  playsInline
  className="w-full h-[500px] md:h-[600px] lg:h-[700px] object-cover object-top"

></video>

                <div className="absolute inset-0 bg-gradient-to-tr from-[#8B1538]/40 to-transparent" />
              </div>

              <motion.div
                className="absolute -bottom-8 -right-8 bg-[#D4A017] rounded-2xl p-6 shadow-xl"
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.8, delay: 1.2 }}
              >
                <div className="text-white">
                  <div className="text-3xl font-bold">100+</div>
                  <div className="text-sm opacity-90">{t('expertTailors')}</div>
                </div>
              </motion.div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 1, delay: 0.6 }}
            className="text-white space-y-8"
          >
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.8 }}>
              <h1 className="text-7xl lg:text-8xl font-bold leading-tight mb-8 tracking-tight">
                {t('landingHero')}
              </h1>
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 1 }}
              className="text-[#D4A017] text-xl lg:text-2xl font-medium leading-relaxed max-w-xl"
            >
              {t('landingSubtitle')}
            </motion.p>

            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 1.2 }} className="pt-4">
              <Button
                onClick={goGetStarted}
                className="bg-white text-[#8B1538] hover:bg-[#D4A017] hover:text-white px-12 py-8 text-lg font-semibold rounded-full shadow-2xl transition-all duration-300 group"
              >
                <span>{t('getStarted')}</span>
                <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Button>
            </motion.div>

            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 1.4 }} className="pt-8 flex items-center gap-6">
              <div className="h-[1px] w-16 bg-[#D4A017]/50" />
              <p className="text-white/70 text-sm tracking-wider uppercase">{t('craftedWithPrecision')}</p>
            </motion.div>
          </motion.div>
        </div>
      </div>

   {/* ================= CENTER PNG IMAGE ================= */}
<section className="relative z-10 flex flex-col items-center py-40 text-center">

{/* Glow */}
<div className="absolute w-[600px] h-[600px] bg-[#D4A017]/20 blur-3xl rounded-full -z-10" />

<motion.img
  src="/src/assets/hero-model.png"
  alt="Transform Your Style"
  initial={{ opacity: 0, y: 60, scale: 0.9 }}
  whileInView={{ opacity: 1, y: 0, scale: 1 }}
  viewport={{ once: true }}
  transition={{ duration: 1 }}
  className="w-[420px] md:w-[520px] mb-16 drop-shadow-[0_40px_60px_rgba(0,0,0,0.35)]"
/>

{/* CONTENT */}
<motion.div
  initial={{ opacity: 0, y: 30 }}
  whileInView={{ opacity: 1, y: 0 }}
  viewport={{ once: true }}
  transition={{ duration: 0.8 }}
  className="max-w-3xl"
>
  <h2 className="text-5xl font-bold text-white mb-6">
    {t('whereFabricMeetsIntelligence')}
  </h2>

  <p className="text-[#D4A017] text-xl mb-6">
    {t('designVisualizeStitch')}
  </p>

  <p className="text-white/70 text-lg leading-relaxed">
    {t('stitchmateTransformsTraditional')}
  </p>
</motion.div>
</section>

<section className="relative z-10 max-w-[1800px] mx-auto px-12 py-32">
  {/* Hero */}
  <motion.div
    initial={{ opacity: 0, y: 30 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true }}
    transition={{ duration: 0.8 }}
    className="text-center mb-20"
  >
    <h2 className="text-6xl font-bold text-white mb-6">{t('aiPoweredStitchMateExperience')}</h2>
    <p className="text-[#D4A017] text-xl">{t('seeYourFabricTransform')}</p>
  </motion.div>

  <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
    {[
      { number: '01', title: t('uploadAndPreviewYourFabric'), desc: t('uploadYourFabricAndGetLive') },
      { number: '02', title: t('addAccessoriesAndDetails'), desc: t('lacesButtonsEmbroidery') },
      { number: '03', title: t('chatbotAssistantForPersonalizedSuggestions'), desc: t('getAIRecommendations') },
      { number: '04', title: t('virtualTryOnExperience'), desc: t('seeHowYourOutfitLooks') },
    ].map((step, index) => (
      <motion.div
      key={index}
      initial={{ opacity: 1, scale: 0.95 }}
      animate={{
        opacity: 1, // permanent visible
        scale: 1,
        y: [0, -10, 0], // vertical float
        x: [0, 5, -5, 0], // slight horizontal float
      }}
      transition={{
        duration: 4,
        delay: index * 0.2,
        repeat: Infinity,
        repeatType: 'loop',
        ease: 'easeInOut',
      }}
      className="relative bg-gradient-to-br from-[#5A0A1F] via-[#7D1432] to-[#A31D45] p-8 w-80 h-80 md:w-96 md:h-96 rounded-2xl shadow-lg flex flex-col justify-center"
    >
      
        {/* Number */}
        <motion.div
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          className="text-[#D4A017]/40 text-8xl font-bold mb-4 flex items-center justify-center"
        >
          {step.number}
        </motion.div>

        <h3 className="text-white text-2xl font-bold mb-3 text-center">{step.title}</h3>
        <p className="text-white/80 text-center">{step.desc}</p>
      </motion.div>
    ))}
  </div>

  {/* CTA */}
  <div className="text-center mt-16">
    <motion.button
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.8, delay: 1.5, type: 'spring', stiffness: 120 }}
      className="bg-[#D4A017] text-white font-bold py-6 px-12 rounded-2xl text-lg md:text-xl hover:shadow-2xl transition-all"

    >
     See Your Outfit Before It’s Stitched – Start Your AI Dress Preview!
    </motion.button>
  </div>
</section>


<section className="relative z-10 max-w-[1200px] mx-auto px-6 py-32 bg-[#1B0A0F]">
  {/* Hero */}
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true }}
    transition={{ duration: 0.8 }}
    className="text-center mb-20"
  >
    <h2 className="text-5xl md:text-6xl font-bold text-white mb-4">{t('tailoringExperience')}</h2>
    <p className="text-[#FFC857] text-lg md:text-xl">{t('fromYourPostedDesign')}</p>
  </motion.div>

  <div className="flex flex-col items-center gap-12">
    {[
      { number: '01', title: t('confirmYourDesign'), desc: t('userHasSubmitted') },
      { number: '02', title: t('tailorBidding'), desc: t('tailorsCanBid') },
      { number: '03', title: t('tailoring'), desc: t('onceATailorIsSelected') },
      { number: '04', title: t('logisticsDelivery'), desc: t('chooseHomeDelivery') },
      { number: '05', title: t('enjoyYourCustomOutfit'), desc: t('receiveYourPerfectlyStitchedOutfit') },
    ].map((step, index) => (
      <motion.div
        key={index}
        initial={{ opacity: 1, y: 30, rotate: 0 }}
        whileInView={{
          opacity: 1,
          y: [0, -6, 0], // gentle floating
          rotate: [0, index % 2 === 0 ? 2 : -2, 0], // slight tilt
        }}
        transition={{
          duration: 4,
          delay: index * 0.2,
          repeat: Infinity,
          repeatType: 'loop',
          ease: 'easeInOut',
        }}
        className="w-full md:w-2/3 bg-gradient-to-r from-[#6B1A2D] via-[#8C1F3C] to-[#B52A50] p-8 rounded-2xl shadow-2xl relative overflow-hidden cursor-pointer hover:scale-105 transform transition-all"
      >
       {/* Glow pulse behind the card */} <motion.div className="absolute inset-0 rounded-2xl pointer-events-none" animate={{ boxShadow: [ "0 0 12px #FFC857", "0 0 22px #FFB347", "0 0 12px #FFC857" ], }} transition={{ repeat: Infinity, duration: 2.5, ease: "easeInOut" }} /> {/* Card Content */} <div className="text-[#FFC857]/40 text-6xl font-bold mb-4 flex items-center justify-center relative z-10"> {step.number} </div> <h3 className="text-white text-2xl md:text-3xl font-bold mb-3 text-center relative z-10">{step.title}</h3> <p className="text-white/80 text-center text-sm md:text-lg relative z-10">{step.desc}</p> </motion.div> ))} </div> {/* Footer line */} <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.8, delay: 1.8 }} className="mt-16 text-center text-[#FFC857] font-semibold text-lg md:text-xl" > {t('aiSkilledTailoring')} </motion.div>

  {/* CTA */}
  <div className="text-center mt-8">
    <motion.button
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.8, delay: 2, type: 'spring', stiffness: 120 }}
      className="bg-[#FFC857] text-[#1B0A0F] font-bold py-4 px-10 rounded-xl hover:shadow-2xl transition-all text-lg md:text-xl"
    >
      {t('placeYourTailoringOrderNow')}
    </motion.button>
  </div>
</section>


      <section className="relative z-10 max-w-[1400px] mx-auto px-12 py-32">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="bg-gradient-to-br from-[#D4A017] to-[#B8860B] rounded-[3rem] p-16 text-center relative overflow-hidden"
        >
          <motion.div
            className="absolute inset-0 opacity-20"
            animate={{
              backgroundPosition: ['0% 0%', '100% 100%'],
            }}
            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
            style={{
              backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)',
              backgroundSize: '50px 50px',
            }}
          />

          <div className="relative z-10">
            <h2 className="text-5xl lg:text-6xl font-bold text-white mb-6">
              {t('readyToTransformYourStyle')}
            </h2>
            <p className="text-white/90 text-xl mb-10 max-w-2xl mx-auto">
              {t('joinThousandsOfSatisfiedCustomers')}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
              <Button
                onClick={goGetStarted}
                className="bg-white text-[#8B1538] hover:bg-[#8B1538] hover:text-white border-2 border-white px-12 py-8 text-lg font-semibold rounded-full shadow-xl transition-all duration-300"
              >
                {t('getStartedNow')}
              </Button>
              <Button
                onClick={() => navigate('/tailor-intro')}
                variant="outline"
                className="bg-white text-[#8B1538] hover:bg-[#8B1538] hover:text-white border-2 border-white px-12 py-8 text-lg font-semibold rounded-full shadow-xl transition-all duration-300"
              >
                {t('signInAsTailor')}
              </Button>
            </div>
          </div>
        </motion.div>
      </section>

      <footer className="relative z-10 bg-[#5A0A1F] py-16 px-12 mt-32">
        <div className="max-w-[1800px] mx-auto">
          <div className="grid md:grid-cols-4 gap-12 mb-12">
            <div>
              <div className="text-2xl font-bold text-white mb-4">{t('appName')}</div>
              <p className="text-white/60">{t('craftingExcellence')}</p>
            </div>

            {[
              { title: t('platform'), links: [t('howItWorks'), t('forCustomers'), t('forTailors'), t('pricing')] },
              { title: t('company'), links: [t('aboutUs'), t('careers'), t('blog'), t('contact')] },
              { title: t('legal'), links: [t('privacy'), t('terms'), t('cookies'), t('refunds')] },
            ].map((section, i) => (
              <div key={i}>
                <h4 className="font-bold text-[#D4A017] mb-4">{section.title}</h4>
                <ul className="space-y-2">
                  {section.links.map((link, j) => (
                    <li key={j}>
                      <a href="#" className="text-white/60 hover:text-[#D4A017] transition-colors">{link}</a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="border-t border-white/10 pt-8 text-center text-white/60">
            <p>{t('allRightsReserved')}</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
