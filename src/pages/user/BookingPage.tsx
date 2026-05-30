import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, Ruler, Truck, CreditCard, CheckCircle,
  Loader2, PartyPopper, MapPin, ArrowRight
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatedCard, AnimatedCardContent, AnimatedCardHeader, AnimatedCardTitle } from '@/components/ui/AnimatedCard';
import { AnimatedInput } from '@/components/ui/AnimatedInput';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { ConfettiEffect } from '@/components/ui/FloatingElements';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
  getOrderWithBids,
  createConfirmedOrder,
  type Order,
  type OrderBid,
} from '@/lib/ordersApi';

type LogisticsType = 'home_pickup' | 'self_drop' | 'tailor_delivery';
type PaymentMethod = 'card' | 'jazzcash' | 'easypaisa';

const BookingPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const orderId = searchParams.get('orderId');

  const [order, setOrder]             = useState<Order | null>(null);
  const [acceptedBid, setAcceptedBid] = useState<OrderBid | null>(null);
  const [loading, setLoading]         = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [done, setDone]               = useState(false);

  // Measurements
  const [chest, setChest]           = useState('');
  const [waist, setWaist]           = useState('');
  const [hips, setHips]             = useState('');
  const [length, setLength]         = useState('');
  const [shoulder, setShoulder]     = useState('');
  const [sleeves, setSleeves]       = useState('full');
  const [mNeckline, setMNeckline]   = useState('round');
  const [measNotes, setMeasNotes]   = useState('');

  // Logistics
  const [logistics, setLogistics]   = useState<LogisticsType>('home_pickup');
  const [address, setAddress]       = useState('');

  // Payment
  const [payMethod, setPayMethod]   = useState<PaymentMethod>('card');

  useEffect(() => {
    if (!orderId) { setLoading(false); return; }
    getOrderWithBids(orderId).then((o) => {
      if (!o) { setLoading(false); return; }
      setOrder(o);
      const bid = (o.bids ?? []).find((b) => b.status === 'accepted') ?? null;
      setAcceptedBid(bid);
      setLoading(false);
    });
  }, [orderId]);

  const handlePlaceOrder = async () => {
    if (!user || !order || !acceptedBid) {
      toast.error('Order or bid information missing.');
      return;
    }

    setIsSubmitting(true);
    try {
      await createConfirmedOrder({
        order_id: order.id,
        bid_id: acceptedBid.id,
        user_id: user.id,
        tailor_id: acceptedBid.tailor_id,
        tailor_name: acceptedBid.tailor_name,
        tailor_shop_name: acceptedBid.tailor_shop_name,
        final_amount: acceptedBid.status === 'customer_countered' && acceptedBid.counter_amount
          ? acceptedBid.counter_amount
          : acceptedBid.amount,
        selected_design_names: order.selected_design_names,
        design_description: order.design_description,
        neckline: order.neckline,
        fabric_batch_id: order.fabric_batch_id,
        fabric_summary: order.fabric_summary,
        chest: chest ? parseFloat(chest) : null,
        waist: waist ? parseFloat(waist) : null,
        hips: hips ? parseFloat(hips) : null,
        garment_length: length ? parseFloat(length) : null,
        shoulder: shoulder ? parseFloat(shoulder) : null,
        sleeves,
        measurement_neckline: mNeckline,
        measurement_notes: measNotes || null,
        logistics_type: logistics,
        delivery_address: (logistics !== 'self_drop') ? address || null : null,
        payment_method: payMethod,
        preferred_delivery_date: order.preferred_delivery_date,
      });

      setShowConfetti(true);
      setTimeout(() => {
        setShowConfetti(false);
        setDone(true);
      }, 2000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to place order.';
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#8B1538] flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-[#D4A017] animate-spin" />
      </div>
    );
  }

  if (!orderId || !order || !acceptedBid) {
    return (
      <div className="min-h-screen bg-[#8B1538] flex flex-col items-center justify-center gap-4 text-white">
        <p className="text-lg">No accepted bid found.</p>
        <Button variant="ghost" onClick={() => navigate('/dashboard/orders')} className="text-[#D4A017]">
          Go to My Orders
        </Button>
      </div>
    );
  }

  const finalAmount = acceptedBid.status === 'customer_countered' && acceptedBid.counter_amount
    ? acceptedBid.counter_amount
    : acceptedBid.amount;

  if (done) {
    return (
      <div className="min-h-screen bg-[#8B1538] flex flex-col items-center justify-center gap-6 text-white px-6 text-center">
        <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#D4A017] to-[#E6B31E] flex items-center justify-center shadow-2xl animate-bounce-soft">
          <PartyPopper className="w-12 h-12 text-white" />
        </div>
        <h1 className="text-3xl font-bold">Order Placed!</h1>
        <p className="text-white/70 max-w-sm">
          Your order has been confirmed and sent to <strong className="text-[#D4A017]">{acceptedBid.tailor_shop_name ?? acceptedBid.tailor_name}</strong>.
          They'll begin work shortly.
        </p>
        <div className="flex gap-4">
          <Button variant="outline" onClick={() => navigate('/dashboard/orders')} className="border-white/30 text-white">
            Track Order
          </Button>
          <Button
            className="bg-gradient-to-r from-[#D4A017] to-[#E6B31E] text-white font-bold"
            onClick={() => navigate('/dashboard')}
          >
            Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#8B1538] overflow-hidden">
      <AnimatedBackground />
      <ConfettiEffect isActive={showConfetti} />

      <div className="relative z-10 max-w-4xl mx-auto px-6 py-10 space-y-8">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="text-white hover:bg-white/10">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-white">Booking & Payment</h1>
            <p className="text-white/60 mt-1">
              Tailor: <span className="text-[#D4A017] font-semibold">{acceptedBid.tailor_shop_name ?? acceptedBid.tailor_name}</span>
              &nbsp;·&nbsp;Rs. {finalAmount.toLocaleString()}
              &nbsp;·&nbsp;{acceptedBid.estimated_days} days
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Measurements */}
          <AnimatedCard variant="glass" className="bg-white/10 backdrop-blur-sm border-white/20">
            <AnimatedCardHeader>
              <AnimatedCardTitle className="text-white flex items-center gap-2">
                <Ruler className="w-5 h-5 text-[#D4A017]" />
                Fitting Measurements
              </AnimatedCardTitle>
            </AnimatedCardHeader>
            <AnimatedCardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: 'Chest (inches)',    value: chest,    set: setChest    },
                  { label: 'Waist (inches)',    value: waist,    set: setWaist    },
                  { label: 'Hips (inches)',     value: hips,     set: setHips     },
                  { label: 'Length (inches)',   value: length,   set: setLength   },
                  { label: 'Shoulder (inches)', value: shoulder, set: setShoulder },
                ].map(({ label, value, set }) => (
                  <AnimatedInput
                    key={label}
                    label={label}
                    type="number"
                    value={value}
                    onChange={(e) => set(e.target.value)}
                  />
                ))}
              </div>

              {/* Sleeves */}
              <div>
                <p className="text-sm font-semibold text-white mb-2">Sleeves</p>
                <div className="grid grid-cols-4 gap-2">
                  {['full', 'three-quarter', 'half', 'sleeveless'].map((s) => (
                    <button
                      key={s}
                      onClick={() => setSleeves(s)}
                      className={cn(
                        'py-2 rounded-xl border-2 text-xs capitalize transition-all',
                        sleeves === s
                          ? 'border-[#D4A017] bg-[#D4A017]/20 text-white'
                          : 'border-white/20 text-white/60 hover:border-[#D4A017]/40'
                      )}
                    >
                      {s === 'three-quarter' ? '¾' : s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Neckline */}
              <div>
                <p className="text-sm font-semibold text-white mb-2">Neckline</p>
                <div className="grid grid-cols-4 gap-2">
                  {['round', 'v-neck', 'collar', 'boat'].map((n) => (
                    <button
                      key={n}
                      onClick={() => setMNeckline(n)}
                      className={cn(
                        'py-2 rounded-xl border-2 text-xs capitalize transition-all',
                        mNeckline === n
                          ? 'border-[#D4A017] bg-[#D4A017]/20 text-white'
                          : 'border-white/20 text-white/60 hover:border-[#D4A017]/40'
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-white mb-1">Additional Notes</label>
                <textarea
                  value={measNotes}
                  onChange={(e) => setMeasNotes(e.target.value)}
                  placeholder="Any special fitting requirements…"
                  className="w-full h-20 p-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder:text-white/30 text-sm focus:border-[#D4A017] outline-none resize-none transition-all"
                />
              </div>
            </AnimatedCardContent>
          </AnimatedCard>

          {/* Logistics + Payment */}
          <div className="space-y-6">
            {/* Delivery */}
            <AnimatedCard variant="glass" className="bg-white/10 backdrop-blur-sm border-white/20">
              <AnimatedCardHeader>
                <AnimatedCardTitle className="text-white flex items-center gap-2">
                  <Truck className="w-5 h-5 text-[#D4A017]" />
                  Delivery Options
                </AnimatedCardTitle>
              </AnimatedCardHeader>
              <AnimatedCardContent className="space-y-3">
                {[
                  { id: 'home_pickup' as LogisticsType,    label: 'Home Pickup',      desc: 'Rider picks up your fabric'     },
                  { id: 'self_drop' as LogisticsType,      label: 'Self Drop',        desc: 'Drop fabric at tailor shop'     },
                  { id: 'tailor_delivery' as LogisticsType, label: 'Tailor Delivery', desc: 'Tailor delivers finished garment'},
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setLogistics(opt.id)}
                    className={cn(
                      'w-full p-3 rounded-xl border-2 text-left flex items-center gap-3 transition-all',
                      logistics === opt.id
                        ? 'border-[#D4A017] bg-[#D4A017]/10'
                        : 'border-white/20 hover:border-[#D4A017]/40'
                    )}
                  >
                    <MapPin className="w-4 h-4 text-[#D4A017] flex-shrink-0" />
                    <div>
                      <p className="font-semibold text-white text-sm">{opt.label}</p>
                      <p className="text-white/50 text-xs">{opt.desc}</p>
                    </div>
                    {logistics === opt.id && <CheckCircle className="w-4 h-4 text-[#D4A017] ml-auto" />}
                  </button>
                ))}

                {logistics !== 'self_drop' && (
                  <AnimatedInput
                    label="Delivery Address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House #, Street, City"
                  />
                )}
              </AnimatedCardContent>
            </AnimatedCard>

            {/* Payment */}
            <AnimatedCard variant="glass" className="bg-white/10 backdrop-blur-sm border-white/20">
              <AnimatedCardHeader>
                <AnimatedCardTitle className="text-white flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-[#D4A017]" />
                  Payment Method
                </AnimatedCardTitle>
              </AnimatedCardHeader>
              <AnimatedCardContent className="space-y-3">
                {[
                  { id: 'card' as PaymentMethod,      label: 'Credit / Debit Card', icon: '💳' },
                  { id: 'jazzcash' as PaymentMethod,  label: 'JazzCash',            icon: '📱' },
                  { id: 'easypaisa' as PaymentMethod, label: 'Easypaisa',           icon: '📲' },
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setPayMethod(m.id)}
                    className={cn(
                      'w-full p-3 rounded-xl border-2 text-left flex items-center gap-3 transition-all',
                      payMethod === m.id
                        ? 'border-[#D4A017] bg-[#D4A017]/10'
                        : 'border-white/20 hover:border-[#D4A017]/40'
                    )}
                  >
                    <span className="text-xl">{m.icon}</span>
                    <span className="font-semibold text-white text-sm">{m.label}</span>
                    {payMethod === m.id && <CheckCircle className="w-4 h-4 text-[#D4A017] ml-auto" />}
                  </button>
                ))}

                {/* Total summary */}
                <div className="mt-4 p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="flex justify-between text-sm text-white/70 mb-1">
                    <span>Tailoring cost</span>
                    <span>Rs. {finalAmount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-sm text-white/70 mb-2">
                    <span>Delivery fee</span>
                    <span>Rs. 200</span>
                  </div>
                  <div className="flex justify-between font-bold text-white border-t border-white/10 pt-2">
                    <span>Total</span>
                    <span className="text-[#D4A017] text-lg">Rs. {(finalAmount + 200).toLocaleString()}</span>
                  </div>
                </div>
              </AnimatedCardContent>
            </AnimatedCard>
          </div>
        </div>

        {/* Place Order CTA */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
          <Button
            size="lg"
            className="w-full bg-gradient-to-r from-[#D4A017] to-[#E6B31E] text-white font-bold text-lg py-6 rounded-2xl shadow-2xl"
            onClick={handlePlaceOrder}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <><Loader2 className="w-5 h-5 mr-2 animate-spin" />Placing Order…</>
            ) : (
              <><CheckCircle className="w-5 h-5 mr-2" />Place Order · Rs. {(finalAmount + 200).toLocaleString()}<ArrowRight className="w-5 h-5 ml-2" /></>
            )}
          </Button>
          <p className="text-center text-white/30 text-sm mt-3">
            🔒 Payment is processed securely. Tailor is notified instantly.
          </p>
        </motion.div>
      </div>
    </div>
  );
};

export default BookingPage;
