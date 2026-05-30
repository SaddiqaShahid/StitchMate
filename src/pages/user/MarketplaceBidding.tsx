import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShoppingBag, Send, Eye, Check, Star, Clock, DollarSign,
  MessageSquare, User, MapPin, Truck, CreditCard, CheckCircle,
  ArrowRight, ArrowLeft, Sparkles, PartyPopper, RefreshCw, Loader2, AlertCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatedCard, AnimatedCardContent, AnimatedCardHeader, AnimatedCardTitle } from '@/components/ui/AnimatedCard';
import { AnimatedInput } from '@/components/ui/AnimatedInput';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { useDesign } from '@/contexts/DesignContext';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import dressPreview from '@/assets/dress-preview.png';
import { ConfettiEffect } from '@/components/ui/FloatingElements';
import { useTranslation } from '@/hooks/useTranslation';
import { toast } from 'sonner';
import {
  getOrderWithBids, acceptBid, counterBid,
  createConfirmedOrder, getTailorShopName,
  type Order, type OrderBid,
} from '@/lib/ordersApi';
import { getLatestDesignResult } from '@/lib/designResultsApi';

type MarketplaceStep = 'bids' | 'booking' | 'payment' | 'complete';

const MarketplaceBidding: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const t = useTranslation();
  const { user } = useAuth();
  const {
    selectedDesign, selectedAccessories, fabricAnalysis,
    tryOnImageDataUrl, lastFabricBatchId, lastDesignSelections,
    fabricGeminiSummary, lastFeasibilityResult,
  } = useDesign();

  const [currentStep, setCurrentStep] = useState<MarketplaceStep>('bids');
  const [showConfetti, setShowConfetti] = useState(false);

  // Post-order form state
  const [orderNotes, setOrderNotes]             = useState('');
  const [deliveryDate, setDeliveryDate]         = useState('');
  const [deliveryPreference, setDeliveryPreference] = useState<'urgent' | 'normal' | 'flexible'>('normal');

  // Real order state
  const [currentOrderId, setCurrentOrderId]     = useState<string | null>(null);
  const [realBids, setRealBids]                 = useState<OrderBid[]>([]);
  const [isPosting, setIsPosting]               = useState(false);
  const [isLoadingBids, setIsLoadingBids]       = useState(false);

  // Selected tailor
  const [selectedBid, setSelectedBid]           = useState<OrderBid | null>(null);

  // Counter offer
  const [counterBidId, setCounterBidId]         = useState<string | null>(null);
  const [counterAmt, setCounterAmt]             = useState('');
  const [counterMsg, setCounterMsg]             = useState('');
  const [isCountering, setIsCountering]         = useState(false);

  // Booking state
  const [measurements, setMeasurements] = useState({
    chest: '', waist: '', hips: '', length: '', shoulder: '',
    sleeves: 'full', neckline: 'round', additionalNotes: '',
  });
  const [logistics, setLogistics] = useState<'home_pickup' | 'self_drop' | 'tailor_delivery'>('home_pickup');
  const [address, setAddress]     = useState('');

  // Payment state
  const [paymentMethod, setPaymentMethod]   = useState<'card' | 'jazzcash' | 'easypaisa'>('card');
  const [cardDetails, setCardDetails]       = useState({ number: '', expiry: '', cvv: '' });
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  // Review state
  const [rating, setRating]           = useState(0);
  const [reviewComment, setReviewComment] = useState('');

  // ── Design / fabric info ────────────────────────────────────────────────────
  const [savedDesignNames, setSavedDesignNames] = useState('');
  const [savedDesignDesc, setSavedDesignDesc]   = useState('');
  const [savedNeckline, setSavedNeckline]       = useState('');
  const [savedResultId, setSavedResultId]       = useState<string | null>(null);

  useEffect(() => {
    if (!lastFabricBatchId) return;
    getLatestDesignResult(lastFabricBatchId).then((r) => {
      if (r) {
        setSavedResultId(r.id);
        setSavedDesignNames(r.selected_design_names ?? r.selected_design_ids?.join(', ') ?? '');
        setSavedDesignDesc(r.design_description ?? '');
        setSavedNeckline(r.neckline ?? '');
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastFabricBatchId]);

  // ── Fetch real bids for current order ───────────────────────────────────────
  const fetchBids = useCallback(async (orderId: string) => {
    setIsLoadingBids(true);
    try {
      const order = await getOrderWithBids(orderId);
      setRealBids((order?.bids ?? []).filter((b) => b.status !== 'rejected'));
    } catch {
      // silent — user can manually refresh
    } finally {
      setIsLoadingBids(false);
    }
  }, []);

  // Auto-refresh bids every 8 seconds while on bids step
  useEffect(() => {
    if (currentStep !== 'bids' || !currentOrderId) return;
    const interval = setInterval(() => fetchBids(currentOrderId), 8000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep, currentOrderId]);

  useEffect(() => {
    const existingOrderId = searchParams.get('orderId');
    if (!existingOrderId) return;
    setCurrentOrderId(existingOrderId);
    setCurrentStep('bids');
    fetchBids(existingOrderId);
  }, [fetchBids, searchParams]);

  // ── Step helpers ────────────────────────────────────────────────────────────
  const steps = [
    { id: 'bids',    label: t('viewBids'),     icon: Eye        },
    { id: 'booking', label: t('booking'),      icon: MapPin     },
    { id: 'payment', label: t('payment'),      icon: CreditCard },
  ];

  // ── Post order to Supabase ──────────────────────────────────────────────────
  const handlePostOrder = async () => {
    toast.info('Create orders from Order Workspace only.');
    navigate('/dashboard/order-workspace?mode=manual');
  };

  // ── Accept bid ──────────────────────────────────────────────────────────────
  const handleSelectTailor = async (bid: OrderBid) => {
    if (!currentOrderId) return;
    try {
      await acceptBid(bid.id, currentOrderId);
      setSelectedBid(bid);
      setShowConfetti(true);
      setTimeout(() => {
        setShowConfetti(false);
        setCurrentStep('booking');
      }, 2000);
    } catch {
      toast.error('Failed to accept bid.');
    }
  };

  // ── Counter offer ────────────────────────────────────────────────────────────
  const handleCounterOffer = async (bid: OrderBid) => {
    if (!counterAmt || isNaN(Number(counterAmt))) {
      toast.error('Enter a valid counter amount.');
      return;
    }
    setIsCountering(true);
    try {
      await counterBid(bid.id, Number(counterAmt), counterMsg);
      toast.success('Counter offer sent to tailor!');
      setCounterBidId(null);
      setCounterAmt('');
      setCounterMsg('');
      if (currentOrderId) fetchBids(currentOrderId);
    } catch {
      toast.error('Failed to send counter offer.');
    } finally {
      setIsCountering(false);
    }
  };

  // ── Booking → Payment ───────────────────────────────────────────────────────
  const handleBookingSubmit = () => {
    setCurrentStep('payment');
  };

  // ── Payment → place confirmed order ─────────────────────────────────────────
  const handlePayment = async () => {
    if (!user || !currentOrderId || !selectedBid) {
      toast.error('Order information missing.');
      return;
    }
    setIsProcessingPayment(true);
    try {
      const finalAmount = selectedBid.status === 'customer_countered' && selectedBid.counter_amount
        ? selectedBid.counter_amount : selectedBid.amount;

      await createConfirmedOrder({
        order_id: currentOrderId,
        bid_id: selectedBid.id,
        user_id: user.id,
        tailor_id: selectedBid.tailor_id,
        tailor_name: selectedBid.tailor_name,
        tailor_shop_name: selectedBid.tailor_shop_name,
        final_amount: finalAmount,
        selected_design_names:
          savedDesignNames || lastDesignSelections?.builtinIds?.join(', ') || null,
        design_description: savedDesignDesc || null,
        neckline: savedNeckline || null,
        fabric_batch_id: lastFabricBatchId ?? null,
        fabric_summary: fabricGeminiSummary ?? null,
        chest:     measurements.chest     ? parseFloat(measurements.chest)     : null,
        waist:     measurements.waist     ? parseFloat(measurements.waist)     : null,
        hips:      measurements.hips      ? parseFloat(measurements.hips)      : null,
        garment_length: measurements.length ? parseFloat(measurements.length) : null,
        shoulder:  measurements.shoulder  ? parseFloat(measurements.shoulder)  : null,
        sleeves: measurements.sleeves,
        measurement_neckline: measurements.neckline,
        measurement_notes: measurements.additionalNotes || null,
        logistics_type: logistics,
        delivery_address: logistics !== 'self_drop' ? address || null : null,
        payment_method: paymentMethod,
        preferred_delivery_date: deliveryDate || null,
      });

      setShowConfetti(true);
      setTimeout(() => {
        setShowConfetti(false);
        setCurrentStep('complete');
      }, 2000);
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      toast.error(`Payment failed: ${raw}`);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // ────────────────────────────────────────────────────────────────────────────
  // Render helpers — original visual design preserved exactly
  // ────────────────────────────────────────────────────────────────────────────

  const renderBids = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">{t('tailorBids')} ({realBids.length})</h2>
        <div className="flex items-center gap-3">
          {isLoadingBids ? (
            <Loader2 className="w-4 h-4 text-[#D4A017] animate-spin" />
          ) : (
            <button
              onClick={() => currentOrderId && fetchBids(currentOrderId)}
              className="p-2 rounded-xl bg-white/10 text-white/70 hover:bg-white/20 hover:text-white transition-all"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}
          <span className="px-3 py-1 bg-[#D4A017]/20 text-[#D4A017] rounded-full text-sm animate-pulse font-bold">
            <Clock className="w-4 h-4 inline mr-1" />
            {t('biddingOpen')}
          </span>
        </div>
      </div>

      {!currentOrderId && (
        <AnimatedCard variant="glass" className="bg-white/50 backdrop-blur-sm border-white/20">
          <AnimatedCardContent className="pt-6 text-center py-10">
            <h3 className="font-bold text-[#A31D45] text-lg mb-2">No order selected</h3>
            <p className="text-[#A31D45]/70 text-sm mb-4">Create an order in Order Workspace to start marketplace bidding.</p>
            <Button
              variant="hero"
              className="bg-gradient-to-r from-[#D4A017] to-[#E6B31E] text-white font-bold"
              onClick={() => navigate('/dashboard/order-workspace?mode=manual')}
            >
              Go to Order Workspace
            </Button>
          </AnimatedCardContent>
        </AnimatedCard>
      )}

      {/* Waiting state */}
      {realBids.length === 0 && (
        <AnimatedCard variant="glass" className="bg-white/50 backdrop-blur-sm border-white/20">
          <AnimatedCardContent className="pt-6 text-center py-12">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#D4A017]/20 flex items-center justify-center">
              <Clock className="w-8 h-8 text-[#D4A017] animate-pulse" />
            </div>
            <h3 className="font-bold text-[#A31D45] text-lg mb-2">Waiting for Tailor Bids</h3>
            <p className="text-[#A31D45]/70 text-sm mb-4">
              Your order has been posted to the marketplace. Tailors will submit bids shortly.
            </p>
            <p className="text-[#A31D45]/50 text-xs">
              Auto-refreshing every 8 seconds · Order #{currentOrderId?.slice(0, 8).toUpperCase()}
            </p>
          </AnimatedCardContent>
        </AnimatedCard>
      )}

      {/* Real bids */}
      <div className="space-y-4">
        {realBids.map((bid, index) => {
          const isCountered = bid.status === 'customer_countered';
          return (
            <AnimatedCard
              key={bid.id}
              variant="glass"
              hoverEffect="lift"
              className={`animate-slide-up stagger-${index + 1} bg-white/50 backdrop-blur-sm border-white/20`}
            >
              <AnimatedCardContent className="pt-6">
                <div className="flex flex-col md:flex-row gap-6">
                  {/* Tailor Info */}
                  <div className="flex-1">
                    <div className="flex items-start gap-4">
                      <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#A31D45]/30 to-[#D4A017]/30 flex items-center justify-center border-2 border-white/20">
                        <User className="w-8 h-8 text-[#D4A017]" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-bold text-lg text-[#A31D45]/90">
                          {bid.tailor_shop_name || 'Tailor'}
                        </h3>
                        <p className="text-medium text-[#A31D45]/90">{bid.tailor_name}</p>
                      </div>
                    </div>
                    {bid.message && (
                      <div className="mt-4 p-3 bg-white/50 rounded-xl border border-white/20">
                        <MessageSquare className="w-4 h-4 text-[#D4A017] inline mr-2" />
                        <span className="text-sm text-[#A31D45]/90">{bid.message}</span>
                      </div>
                    )}

                    {/* Counter offer sent */}
                    {isCountered && bid.counter_amount && (
                      <div className="mt-3 p-3 bg-[#D4A017]/10 rounded-xl border border-[#D4A017]/30">
                        <p className="text-xs font-bold text-[#D4A017] mb-1">Your Counter Offer</p>
                        <p className="text-[#A31D45] font-bold">Rs. {bid.counter_amount.toLocaleString()}</p>
                        {bid.counter_message && <p className="text-[#A31D45]/70 text-xs mt-0.5">{bid.counter_message}</p>}
                        <p className="text-[#A31D45]/50 text-xs mt-1 animate-pulse">Waiting for tailor response…</p>
                      </div>
                    )}

                    {/* Counter offer form */}
                    {counterBidId === bid.id && (
                      <div className="mt-3 p-3 bg-white/30 rounded-xl border border-white/20 space-y-2">
                        <p className="text-sm font-bold text-[#A31D45]">Send Counter Offer</p>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            value={counterAmt}
                            onChange={(e) => setCounterAmt(e.target.value)}
                            placeholder="Your price (Rs.)"
                            className="p-2 bg-white/50 border border-white/30 rounded-lg text-sm text-[#A31D45] outline-none focus:border-[#D4A017]"
                          />
                          <input
                            type="text"
                            value={counterMsg}
                            onChange={(e) => setCounterMsg(e.target.value)}
                            placeholder="Note (optional)"
                            className="p-2 bg-white/50 border border-white/30 rounded-lg text-sm text-[#A31D45] outline-none focus:border-[#D4A017]"
                          />
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            className="bg-[#D4A017] text-white font-bold"
                            onClick={() => handleCounterOffer(bid)}
                            disabled={isCountering}
                          >
                            {isCountering ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Send'}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-[#A31D45]/70"
                            onClick={() => setCounterBidId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bid Details */}
                  <div className="md:w-48 text-center md:text-right">
                    <div className="text-3xl font-bold text-[#A31D45]/90">
                      Rs. {bid.amount.toLocaleString()}
                    </div>
                    <p className="text-sm text-white/80 flex items-center justify-center md:justify-end gap-1 mt-1 font-bold">
                      <Clock className="w-4 h-4" />
                      {bid.estimated_days} {t('daysDelivery')}
                    </p>
                    {!isCountered && (
                      <div className="flex flex-col gap-2 mt-4">
                        <Button
                          variant="hero"
                          size="lg"
                          className="w-full bg-gradient-to-r from-[#D4A017] to-[#E6B31E] text-white font-bold"
                          onClick={() => handleSelectTailor(bid)}
                        >
                          <Check className="w-4 h-4 mr-2" />
                          {t('select')}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full border-white/30 text-[#A31D45] hover:bg-white/20 font-bold"
                          onClick={() => setCounterBidId(counterBidId === bid.id ? null : bid.id)}
                        >
                          Counter Offer
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </AnimatedCardContent>
            </AnimatedCard>
          );
        })}
      </div>
    </div>
  );

  const renderBooking = () => (
    <div className="grid lg:grid-cols-2 gap-8">
      {/* Measurements */}
      <AnimatedCard variant="bordered">
        <AnimatedCardHeader>
          <AnimatedCardTitle>{t('fittingMeasurements')}</AnimatedCardTitle>
        </AnimatedCardHeader>
        <AnimatedCardContent>
          <div className="grid grid-cols-2 gap-4 mb-4">
            {[
              { key: 'chest',    label: t('chestInches')    },
              { key: 'waist',    label: t('waistInches')    },
              { key: 'hips',     label: t('hipsInches')     },
              { key: 'length',   label: t('lengthInches')   },
              { key: 'shoulder', label: t('shoulderInches') },
            ].map(({ key, label }) => (
              <AnimatedInput
                key={key}
                label={label}
                type="number"
                value={measurements[key as keyof typeof measurements] as string}
                onChange={(e) => setMeasurements({ ...measurements, [key]: e.target.value })}
              />
            ))}
          </div>

          {/* Sleeves */}
          <div className="mb-4">
            <p className="text-sm font-medium mb-2">{t('sleevesStyle')}</p>
            <div className="flex gap-2">
              {[
                { id: 'full',          label: t('full')          },
                { id: 'three-quarter', label: t('threeQuarter')  },
                { id: 'half',          label: t('half')          },
                { id: 'sleeveless',    label: t('sleeveless')    },
              ].map(({ id, label }) => (
                <button
                  key={id}
                  onClick={() => setMeasurements({ ...measurements, sleeves: id })}
                  className={cn(
                    "flex-1 py-2 rounded-xl border-2 text-sm transition-all",
                    measurements.sleeves === id
                      ? "border-primary bg-primary/10"
                      : "border-border hover:border-primary/50"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Neckline */}
          <div className="mb-4">
            <p className="text-sm font-medium mb-2">{t('necklineStyle')}</p>
            <div className="flex gap-2">
              {[
                { id: 'round',  label: t('round')  },
                { id: 'v-neck', label: t('vNeck')  },
                { id: 'collar', label: t('collar') },
                { id: 'boat',   label: t('boat')   },
              ].map(({ id, label }) => (
                <button
                  key={id}
                  onClick={() => setMeasurements({ ...measurements, neckline: id })}
                  className={cn(
                    "flex-1 py-2 rounded-xl border-2 text-sm transition-all",
                    measurements.neckline === id
                      ? "border-primary bg-primary/10"
                      : "border-border hover:border-primary/50"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Additional Notes */}
          <div>
            <label className="block text-sm font-medium mb-2">{t('additionalNotes')}</label>
            <textarea
              value={measurements.additionalNotes}
              onChange={(e) => setMeasurements({ ...measurements, additionalNotes: e.target.value })}
              placeholder={t('describeAnySpecificRequirements')}
              className="w-full h-24 p-3 bg-muted border-2 border-border rounded-xl focus:border-primary transition-all outline-none resize-none text-sm"
            />
          </div>
        </AnimatedCardContent>
      </AnimatedCard>

      {/* Logistics */}
      <AnimatedCard variant="bordered">
        <AnimatedCardHeader>
          <AnimatedCardTitle className="flex items-center gap-2">
            <Truck className="w-5 h-5 text-mint" />
            {t('deliveryOptions')}
          </AnimatedCardTitle>
        </AnimatedCardHeader>
        <AnimatedCardContent>
          <div className="space-y-3 mb-6">
            {[
              { id: 'home_pickup',     label: t('homePickup'),    desc: t('riderPicksUpFabric'),           icon: MapPin },
              { id: 'self_drop',       label: t('selfDrop'),      desc: t('youDropFabricAtTailorShop'),    icon: MapPin },
              { id: 'tailor_delivery', label: t('tailorDelivery'),desc: t('tailorDeliversFinishedOrder'),  icon: Truck  },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => setLogistics(opt.id as typeof logistics)}
                className={cn(
                  "w-full p-4 rounded-xl border-2 text-left flex items-center gap-4 transition-all",
                  logistics === opt.id
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-primary/50"
                )}
              >
                <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center">
                  <opt.icon className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <p className="font-semibold">{opt.label}</p>
                  <p className="text-sm text-muted-foreground">{opt.desc}</p>
                </div>
                {logistics === opt.id && (
                  <CheckCircle className="w-6 h-6 text-primary ml-auto" />
                )}
              </button>
            ))}
          </div>

          {(logistics === 'home_pickup' || logistics === 'tailor_delivery') && (
            <AnimatedInput
              label={t('deliveryAddress')}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t('address')}
            />
          )}

          {/* Order Summary */}
          <div className="mt-6 p-4 bg-muted rounded-xl">
            <h4 className="font-semibold mb-3">{t('orderSummary')}</h4>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>{t('tailoringCost')}</span>
                <span className="font-medium">
                  Rs. {(selectedBid?.amount ?? 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span>{t('accessories')}</span>
                <span className="font-medium">
                  Rs. {selectedAccessories.reduce((s, a) => s + a.price, 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Delivery</span>
                <span className="font-medium">Rs. 200</span>
              </div>
              <div className="border-t border-border pt-2 mt-2">
                <div className="flex justify-between font-bold text-lg">
                  <span>Total</span>
                  <span className="text-primary">
                    Rs. {((selectedBid?.amount ?? 0) + selectedAccessories.reduce((s, a) => s + a.price, 0) + 200).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <Button variant="hero" size="lg" className="w-full mt-6" onClick={handleBookingSubmit}>
            <ArrowRight className="w-5 h-5 mr-2" />
            {t('proceedToPayment')}
          </Button>
        </AnimatedCardContent>
      </AnimatedCard>
    </div>
  );

  const renderPayment = () => (
    <div className="max-w-xl mx-auto">
      <AnimatedCard variant="glass" hoverEffect="glow">
        <AnimatedCardHeader>
          <AnimatedCardTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-gold" />
            {t('securePayment')}
          </AnimatedCardTitle>
        </AnimatedCardHeader>
        <AnimatedCardContent>
          {/* Payment Methods */}
          <div className="space-y-3 mb-6">
            {[
              { id: 'card',      label: t('creditDebitCard'), icon: '💳' },
              { id: 'jazzcash',  label: t('jazzCash'),        icon: '📱' },
              { id: 'easypaisa', label: t('easypaisa'),       icon: '📱' },
            ].map((method) => (
              <button
                key={method.id}
                onClick={() => setPaymentMethod(method.id as typeof paymentMethod)}
                className={cn(
                  "w-full p-4 rounded-xl border-2 text-left flex items-center gap-4 transition-all",
                  paymentMethod === method.id
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-primary/50"
                )}
              >
                <span className="text-2xl">{method.icon}</span>
                <span className="font-medium">{method.label}</span>
                {paymentMethod === method.id && (
                  <CheckCircle className="w-5 h-5 text-primary ml-auto" />
                )}
              </button>
            ))}
          </div>

          {paymentMethod === 'card' && (
            <div className="space-y-4 mb-6">
              <AnimatedInput
                label={t('cardNumber')}
                value={cardDetails.number}
                onChange={(e) => setCardDetails({ ...cardDetails, number: e.target.value })}
                placeholder="1234 5678 9012 3456"
              />
              <div className="grid grid-cols-2 gap-4">
                <AnimatedInput
                  label={t('expiryDate')}
                  value={cardDetails.expiry}
                  onChange={(e) => setCardDetails({ ...cardDetails, expiry: e.target.value })}
                  placeholder="MM/YY"
                />
                <AnimatedInput
                  label={t('cvv')}
                  value={cardDetails.cvv}
                  onChange={(e) => setCardDetails({ ...cardDetails, cvv: e.target.value })}
                  placeholder="123"
                />
              </div>
            </div>
          )}

          {/* Total */}
          <div className="p-4 bg-muted rounded-xl mb-6">
            <div className="flex justify-between items-center">
              <span className="font-medium">{t('totalAmount')}</span>
              <span className="text-2xl font-bold text-primary">
                Rs. {((selectedBid?.amount ?? 0) + selectedAccessories.reduce((s, a) => s + a.price, 0) + 200).toLocaleString()}
              </span>
            </div>
          </div>

          <Button
            variant="hero"
            size="lg"
            className="w-full"
            onClick={handlePayment}
            disabled={isProcessingPayment}
          >
            {isProcessingPayment ? (
              <><Loader2 className="w-5 h-5 mr-2 animate-spin" />Processing…</>
            ) : (
              <><Sparkles className="w-5 h-5 mr-2" />{t('payNow')}</>
            )}
          </Button>

          <p className="text-xs text-muted-foreground text-center mt-4">
            🔒 {t('yourPaymentIsSecure')}
          </p>
        </AnimatedCardContent>
      </AnimatedCard>
    </div>
  );

  const renderComplete = () => (
    <div className="max-w-xl mx-auto text-center py-12">
      <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-gradient-to-br from-mint to-secondary flex items-center justify-center animate-bounce-soft">
        <PartyPopper className="w-12 h-12 text-primary-foreground" />
      </div>
      <h1 className="text-3xl font-bold mb-3">{t('orderComplete')}</h1>
      <p className="text-muted-foreground mb-8">{t('thankYouForOrder')}</p>
      <div className="flex gap-4 justify-center">
        <Button variant="outline" onClick={() => navigate('/dashboard/orders')}>
          {t('myOrders')}
        </Button>
        <Button variant="hero" onClick={() => navigate('/dashboard')}>
          {t('backToDashboard')}
        </Button>
      </div>
    </div>
  );

  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <div className="relative min-h-screen bg-[#8B1538] overflow-hidden">
      <AnimatedBackground />
      <ConfettiEffect isActive={showConfetti} />

      <div className="space-y-8 relative z-10 p-6 md:p-12">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="text-white hover:bg-white/10">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3 text-white">
              <ShoppingBag className="w-8 h-8 text-[#D4A017]" />
              {t('marketplaceAndOrders')}
            </h1>
            <p className="text-white/80">{t('postOrdersReceiveBids')}</p>
          </div>
        </div>

        {/* Progress Steps */}
        {currentStep !== 'complete' && (
          <div className="flex justify-between items-center overflow-x-auto pb-2 bg-white/50 backdrop-blur-sm rounded-2xl p-4 border border-white/20">
            {steps.map((step, index) => {
              const Icon = step.icon;
              const stepIdx   = steps.findIndex(s => s.id === step.id);
              const currentIdx = steps.findIndex(s => s.id === currentStep);
              const isCompleted = stepIdx < currentIdx;
              const isCurrent   = step.id === currentStep;

              return (
                <React.Fragment key={step.id}>
                  <div className="flex flex-col items-center min-w-[80px]">
                    <div className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center transition-all",
                      isCompleted && "bg-[#D4A017] text-white",
                      isCurrent   && "bg-[#A31D45] text-white animate-pulse-glow",
                      !isCompleted && !isCurrent && "bg-white/50 text-white/60"
                    )}>
                      {isCompleted ? <CheckCircle className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                    </div>
                    <span className={cn(
                      "text-xs mt-2 whitespace-nowrap font-bold",
                      isCurrent ? "text-white" : "text-white/70"
                    )}>
                      {step.label}
                    </span>
                  </div>
                  {index < steps.length - 1 && (
                    <div className={cn(
                      "flex-1 h-0.5 mx-2",
                      stepIdx < currentIdx ? "bg-[#D4A017]" : "bg-white/30"
                    )} />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        )}

        {/* Step Content */}
        {currentStep === 'bids'    && renderBids()}
        {currentStep === 'booking' && renderBooking()}
        {currentStep === 'payment' && renderPayment()}
        {currentStep === 'complete' && renderComplete()}
      </div>
    </div>
  );
};

export default MarketplaceBidding;
