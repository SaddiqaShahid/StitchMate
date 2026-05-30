import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShoppingBag, ShoppingCart, ArrowLeft, Sparkles, Store } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { motion } from 'framer-motion';
import { useDesign } from '@/contexts/DesignContext';

const OrderDecisionPage: React.FC = () => {
  const navigate = useNavigate();
  const { tryOnImageDataUrl, lastDesignSelections } = useDesign();

  return (
    <div className="relative min-h-screen bg-[#8B1538] overflow-hidden flex items-center justify-center">
      <AnimatedBackground />

      <div className="relative z-10 w-full max-w-2xl px-6 py-12 space-y-8">
        {/* Back */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(-1)}
          className="gap-2 text-white/80 hover:text-[#D4A017]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </Button>

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center"
        >
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-br from-[#D4A017] to-[#E6B31E] flex items-center justify-center shadow-lg">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">
            {tryOnImageDataUrl ? 'Looking great!' : 'Ready to order?'}
          </h1>
          <p className="text-white/70 text-lg">
            {lastDesignSelections?.builtinIds?.length
              ? `${lastDesignSelections.builtinIds.length} design style${lastDesignSelections.builtinIds.length > 1 ? 's' : ''} selected`
              : 'Your design is ready'}
          </p>
        </motion.div>

        {/* Try-on preview (if available) */}
        {tryOnImageDataUrl && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.15 }}
            className="flex justify-center"
          >
            <div className="relative">
              <img
                src={tryOnImageDataUrl}
                alt="Your virtual try-on"
                className="w-40 h-52 object-cover rounded-2xl border-4 border-[#D4A017]/60 shadow-2xl"
              />
              <div className="absolute -top-2 -right-2 bg-[#D4A017] text-white text-xs px-2 py-1 rounded-full font-bold shadow">
                AI Generated
              </div>
            </div>
          </motion.div>
        )}

        {/* Two choice cards */}
        <div className="grid sm:grid-cols-2 gap-5">
          {/* Place Order */}
          <motion.button
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            whileHover={{ scale: 1.03, y: -4 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => navigate('/dashboard/checkout')}
            className="flex flex-col items-center gap-4 p-8 rounded-3xl bg-gradient-to-br from-[#D4A017] to-[#E6B31E] border-2 border-[#D4A017] shadow-2xl text-left cursor-pointer"
          >
            <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center">
              <ShoppingCart className="w-8 h-8 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white mb-1">Place Order</h2>
              <p className="text-white/80 text-sm">
                Post your order to the tailor marketplace. Receive competitive bids and pick your tailor.
              </p>
            </div>
          </motion.button>

          {/* Browse Add-ons */}
          <motion.button
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.25 }}
            whileHover={{ scale: 1.03, y: -4 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => navigate('/dashboard/marketplace')}
            className="flex flex-col items-center gap-4 p-8 rounded-3xl bg-white/10 backdrop-blur-sm border-2 border-white/30 shadow-xl text-left cursor-pointer hover:border-[#D4A017]/60 transition-colors"
          >
            <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center">
              <Store className="w-8 h-8 text-[#D4A017]" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white mb-1">Browse Add-ons</h2>
              <p className="text-white/70 text-sm">
                Explore buttons, lace, embroidery, and accessories to add to your outfit before ordering.
              </p>
            </div>
          </motion.button>
        </div>

        {/* Skip add-ons if coming from marketplace */}
        <div className="text-center">
          <Button
            variant="ghost"
            className="text-white/50 hover:text-white text-sm"
            onClick={() => navigate('/dashboard/checkout')}
          >
            Skip to checkout →
          </Button>
        </div>
      </div>
    </div>
  );
};

export default OrderDecisionPage;
