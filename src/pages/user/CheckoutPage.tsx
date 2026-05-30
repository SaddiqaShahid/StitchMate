import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Send, ArrowLeft, Image as ImageIcon, Scissors, Calendar,
  Clock, ChevronRight, Loader2, Info
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatedCard, AnimatedCardContent, AnimatedCardHeader, AnimatedCardTitle } from '@/components/ui/AnimatedCard';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { motion } from 'framer-motion';
import { useDesign } from '@/contexts/DesignContext';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { postOrder } from '@/lib/ordersApi';
import { getLatestDesignResult } from '@/lib/designResultsApi';

type DeliveryPref = 'urgent' | 'normal' | 'flexible';

const DELIVERY_OPTIONS: { id: DeliveryPref; label: string; desc: string; info: string }[] = [
  { id: 'urgent',   label: 'Urgent',   desc: '3–5 days',   info: '+20% on winning bid' },
  { id: 'normal',   label: 'Normal',   desc: '7–10 days',  info: 'Standard pricing'    },
  { id: 'flexible', label: 'Flexible', desc: '10–14 days', info: '-10% on winning bid' },
];

const CheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    tryOnImageDataUrl,
    lastDesignSelections,
    lastFabricBatchId,
    smartFabricPieces,
    fabricGeminiSummary,
    lastFeasibilityResult,
  } = useDesign();

  const [orderNotes, setOrderNotes]             = useState('');
  const [deliveryPref, setDeliveryPref]         = useState<DeliveryPref>('normal');
  const [deliveryDate, setDeliveryDate]         = useState('');
  const [isPosting, setIsPosting]               = useState(false);
  const [designResultId, setDesignResultId]     = useState<string | null>(null);
  const [designNames, setDesignNames]           = useState<string>('');
  const [designDesc, setDesignDesc]             = useState<string>('');
  const [neckline, setNeckline]                 = useState<string>('');

  // Load latest design result from Supabase to get the saved result ID + names
  useEffect(() => {
    if (!lastFabricBatchId) return;
    getLatestDesignResult(lastFabricBatchId).then((result) => {
      if (result) {
        setDesignResultId(result.id);
        setDesignNames(result.selected_design_names ?? result.selected_design_ids?.join(', ') ?? '');
        setDesignDesc(result.design_description ?? '');
        setNeckline(result.neckline ?? '');
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastFabricBatchId]);

  // Fallback to context values if DB fetch not yet done
  useEffect(() => {
    if (lastDesignSelections && !designNames) {
      setDesignNames(lastDesignSelections.builtinIds?.join(', ') ?? '');
      setDesignDesc(lastDesignSelections.prompt ?? '');
      setNeckline(lastDesignSelections.neckline ?? '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastDesignSelections]);

  const handlePostOrder = async () => {
    if (!user) {
      toast.error('You must be signed in to post an order.');
      return;
    }

    setIsPosting(true);
    try {
      const order = await postOrder({
        user_id: user.id,
        fabric_batch_id: lastFabricBatchId ?? undefined,
        design_result_id: designResultId,
        selected_design_names: designNames || null,
        design_description: designDesc || null,
        neckline: neckline || null,
        tryon_image_data: tryOnImageDataUrl ?? null,
        fabric_summary: fabricGeminiSummary ?? null,
        order_notes: orderNotes || null,
        delivery_preference: deliveryPref,
        preferred_delivery_date: deliveryDate || null,
      });

      toast.success('Order posted! Tailors are being notified.', {
        description: `Order #${order.id.slice(0, 8).toUpperCase()}`,
      });
      navigate('/dashboard/orders');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to post order.';
      toast.error(msg);
    } finally {
      setIsPosting(false);
    }
  };

  const hasDesignInfo = !!designNames || !!lastDesignSelections?.builtinIds?.length;

  return (
    <div className="relative min-h-screen bg-[#8B1538] overflow-hidden">
      <AnimatedBackground />

      <div className="relative z-10 max-w-3xl mx-auto px-6 py-10 space-y-8">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
            className="text-white hover:bg-white/10"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-white flex items-center gap-3">
              <Send className="w-7 h-7 text-[#D4A017]" />
              Post Order for Bidding
            </h1>
            <p className="text-white/70 mt-1">Review your order and post it to the tailor marketplace</p>
          </div>
        </div>

        {/* Order Summary Card */}
        <AnimatedCard variant="glass" className="bg-white/10 backdrop-blur-sm border-white/20">
          <AnimatedCardHeader>
            <AnimatedCardTitle className="text-white flex items-center gap-2">
              <Info className="w-5 h-5 text-[#D4A017]" />
              Order Summary
            </AnimatedCardTitle>
          </AnimatedCardHeader>
          <AnimatedCardContent className="space-y-5">
            <div className="flex gap-5 flex-col sm:flex-row">
              {/* Try-on image */}
              <div className="flex-shrink-0">
                {tryOnImageDataUrl ? (
                  <div className="relative">
                    <img
                      src={tryOnImageDataUrl}
                      alt="Virtual try-on"
                      className="w-32 h-40 object-cover rounded-2xl border-2 border-[#D4A017]/60 shadow-lg"
                    />
                    <div className="absolute -top-2 -right-2 bg-[#D4A017] text-white text-xs px-2 py-0.5 rounded-full font-bold">
                      Try-On
                    </div>
                  </div>
                ) : (
                  <div className="w-32 h-40 rounded-2xl bg-white/10 border-2 border-dashed border-white/30 flex flex-col items-center justify-center gap-2 text-white/40">
                    <ImageIcon className="w-8 h-8" />
                    <span className="text-xs text-center px-2">No try-on image</span>
                  </div>
                )}
              </div>

              {/* Design details */}
              <div className="flex-1 space-y-3">
                {hasDesignInfo ? (
                  <>
                    <div>
                      <p className="text-xs text-white/50 uppercase tracking-wide mb-1">Selected Designs</p>
                      <p className="text-white font-semibold">{designNames || lastDesignSelections?.builtinIds?.join(', ')}</p>
                    </div>
                    {(designDesc || lastDesignSelections?.prompt) && (
                      <div>
                        <p className="text-xs text-white/50 uppercase tracking-wide mb-1">Description</p>
                        <p className="text-white/80 text-sm">{designDesc || lastDesignSelections?.prompt}</p>
                      </div>
                    )}
                    {(neckline || lastDesignSelections?.neckline) && (
                      <div>
                        <p className="text-xs text-white/50 uppercase tracking-wide mb-1">Neckline</p>
                        <p className="text-white/80 text-sm capitalize">{neckline || lastDesignSelections?.neckline}</p>
                      </div>
                    )}
                    {lastFeasibilityResult && (
                      <div className={cn(
                        'inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold',
                        lastFeasibilityResult.feasible
                          ? 'bg-green-500/20 text-green-300 border border-green-500/30'
                          : 'bg-red-500/20 text-red-300 border border-red-500/30'
                      )}>
                        {lastFeasibilityResult.feasible ? '✓ Feasible' : '⚠ May need adjustments'}
                        <span className="font-normal opacity-80">— {lastFeasibilityResult.reason}</span>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex items-center gap-3 text-white/50 py-4">
                    <Info className="w-5 h-5" />
                    <span className="text-sm">No design selected. Consider visiting the Design Studio first.</span>
                  </div>
                )}

                {/* Fabric pieces */}
                {smartFabricPieces.length > 0 && (
                  <div>
                    <p className="text-xs text-white/50 uppercase tracking-wide mb-2">Fabric Pieces</p>
                    <div className="flex gap-2 flex-wrap">
                      {smartFabricPieces.slice(0, 4).map((p, i) => (
                        <div key={i} className="flex items-center gap-1.5 bg-white/10 rounded-lg px-2 py-1">
                          <Scissors className="w-3 h-3 text-[#D4A017]" />
                          <span className="text-white/80 text-xs">{p.label ?? `Piece ${i + 1}`}</span>
                        </div>
                      ))}
                      {smartFabricPieces.length > 4 && (
                        <span className="text-white/40 text-xs self-center">+{smartFabricPieces.length - 4} more</span>
                      )}
                    </div>
                  </div>
                )}

                {fabricGeminiSummary && (
                  <div>
                    <p className="text-xs text-white/50 uppercase tracking-wide mb-1">Fabric Analysis</p>
                    <p className="text-white/70 text-xs italic">{fabricGeminiSummary.slice(0, 120)}{fabricGeminiSummary.length > 120 ? '…' : ''}</p>
                  </div>
                )}
              </div>
            </div>
          </AnimatedCardContent>
        </AnimatedCard>

        {/* Order Notes */}
        <AnimatedCard variant="glass" className="bg-white/10 backdrop-blur-sm border-white/20">
          <AnimatedCardContent className="pt-5">
            <label className="block text-sm font-bold text-white mb-2">
              Additional Notes <span className="text-white/40 font-normal">(optional)</span>
            </label>
            <textarea
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              placeholder="Any specific requirements for the tailor — embroidery preferences, colour notes, special details…"
              className="w-full h-28 p-4 bg-white/10 border border-white/20 rounded-xl text-white placeholder:text-white/30 focus:border-[#D4A017] focus:ring-1 focus:ring-[#D4A017]/30 transition-all outline-none resize-none text-sm"
            />
          </AnimatedCardContent>
        </AnimatedCard>

        {/* Delivery Preference */}
        <AnimatedCard variant="glass" className="bg-white/10 backdrop-blur-sm border-white/20">
          <AnimatedCardContent className="pt-5 space-y-4">
            <p className="text-sm font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#D4A017]" />
              Delivery Timeline
            </p>
            <div className="grid grid-cols-3 gap-3">
              {DELIVERY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setDeliveryPref(opt.id)}
                  className={cn(
                    'p-4 rounded-xl border-2 text-center transition-all',
                    deliveryPref === opt.id
                      ? 'border-[#D4A017] bg-[#D4A017]/20'
                      : 'border-white/20 hover:border-[#D4A017]/50'
                  )}
                >
                  <p className="font-bold text-white text-sm">{opt.label}</p>
                  <p className="text-white/60 text-xs mt-0.5">{opt.desc}</p>
                  <p className="text-[#D4A017] text-xs mt-1 font-medium">{opt.info}</p>
                </button>
              ))}
            </div>

            <div>
              <label className="block text-sm font-bold text-white mb-2 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#D4A017]" />
                Preferred Delivery Date
              </label>
              <input
                type="date"
                value={deliveryDate}
                min={new Date().toISOString().split('T')[0]}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="w-full p-3 bg-white/10 border border-white/20 rounded-xl text-white focus:border-[#D4A017] transition-all outline-none text-sm [color-scheme:dark]"
              />
            </div>
          </AnimatedCardContent>
        </AnimatedCard>

        {/* Submit */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Button
            variant="hero"
            size="lg"
            className="w-full bg-gradient-to-r from-[#D4A017] to-[#E6B31E] text-white font-bold text-lg py-6 rounded-2xl shadow-2xl hover:shadow-[#D4A017]/30"
            onClick={handlePostOrder}
            disabled={isPosting}
          >
            {isPosting ? (
              <><Loader2 className="w-5 h-5 mr-2 animate-spin" />Posting Order…</>
            ) : (
              <><Send className="w-5 h-5 mr-2" />Post Order for Bidding<ChevronRight className="w-5 h-5 ml-2" /></>
            )}
          </Button>
          <p className="text-center text-white/40 text-sm mt-3">
            Tailors will see your order and submit bids. You stay in control.
          </p>
        </motion.div>
      </div>
    </div>
  );
};

export default CheckoutPage;
