import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Package, Clock, CheckCircle, Loader2, User, MessageSquare,
  ChevronDown, ChevronUp, RefreshCw, Gavel, ArrowRight, X, Send
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatedCard, AnimatedCardContent } from '@/components/ui/AnimatedCard';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
  getUserOrders, counterBid, acceptBid,
  type Order, type OrderBid,
} from '@/lib/ordersApi';
import { useTranslation } from '@/hooks/useTranslation';

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  posted_for_bidding: { label: 'Waiting for Bids',  color: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  bidding:            { label: 'Bids Received',      color: 'bg-[#D4A017]/20 text-[#D4A017] border-[#D4A017]/30' },
  accepted:           { label: 'Bid Accepted',       color: 'bg-green-500/20 text-green-300 border-green-500/30' },
  confirmed:          { label: 'Confirmed',          color: 'bg-green-600/20 text-green-200 border-green-600/30' },
  in_progress:        { label: 'In Progress',        color: 'bg-purple-500/20 text-purple-300 border-purple-500/30' },
  completed:          { label: 'Completed',          color: 'bg-gray-500/20 text-gray-300 border-gray-500/30' },
  cancelled:          { label: 'Cancelled',          color: 'bg-red-500/20 text-red-300 border-red-500/30' },
};

const MyOrders: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const t = useTranslation();

  const [orders, setOrders]                 = useState<Order[]>([]);
  const [loading, setLoading]               = useState(true);
  const [expandedOrder, setExpandedOrder]   = useState<string | null>(null);
  const [counterBidId, setCounterBidId]     = useState<string | null>(null);
  const [counterAmount, setCounterAmount]   = useState('');
  const [counterMessage, setCounterMessage] = useState('');
  const [actioning, setActioning]           = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await getUserOrders(user.id);
      setOrders(data);
    } catch {
      toast.error('Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const handleAcceptBid = async (bid: OrderBid, order: Order) => {
    setActioning(bid.id);
    try {
      await acceptBid(bid.id, order.id);
      toast.success('Bid accepted! Proceed to booking.', { description: `${bid.tailor_shop_name ?? bid.tailor_name} · Rs. ${bid.amount.toLocaleString()}` });
      await load();
      navigate(`/dashboard/booking?orderId=${order.id}`);
    } catch {
      toast.error('Failed to accept bid.');
    } finally {
      setActioning(null);
    }
  };

  const handleCounter = async (bid: OrderBid) => {
    if (!counterAmount || isNaN(Number(counterAmount))) {
      toast.error('Enter a valid counter amount.');
      return;
    }
    setActioning(bid.id);
    try {
      await counterBid(bid.id, Number(counterAmount), counterMessage);
      toast.success('Counter offer sent!');
      setCounterBidId(null);
      setCounterAmount('');
      setCounterMessage('');
      await load();
    } catch {
      toast.error('Failed to send counter offer.');
    } finally {
      setActioning(null);
    }
  };

  if (loading) {
    return (
      <div className="relative min-h-screen bg-[#8B1538] flex items-center justify-center">
        <AnimatedBackground />
        <Loader2 className="w-10 h-10 text-[#D4A017] animate-spin relative z-10" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#8B1538] overflow-hidden">
      <AnimatedBackground />

      <div className="space-y-8 relative z-10 p-6 md:p-12">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-1 flex items-center gap-3 text-white">
              <Package className="w-8 h-8 text-[#D4A017]" />
              {t('myOrders')}
            </h1>
            <p className="text-white/70">Track your orders and manage tailor bids</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={load}
            className="text-white/70 hover:text-white hover:bg-white/10"
          >
            <RefreshCw className="w-5 h-5" />
          </Button>
        </div>

        {/* Empty state */}
        {orders.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-5 py-24 text-center">
            <div className="w-20 h-20 rounded-full bg-white/10 flex items-center justify-center">
              <Package className="w-10 h-10 text-white/30" />
            </div>
            <p className="text-white/50 text-lg">No orders yet</p>
            <Button
              className="bg-gradient-to-r from-[#D4A017] to-[#E6B31E] text-white font-bold"
              onClick={() => navigate('/dashboard/fabric-upload')}
            >
              Start Your First Order
            </Button>
          </div>
        )}

        {/* Orders list */}
        <div className="space-y-6">
          {orders.map((order, index) => {
            const statusInfo = STATUS_LABELS[order.status] ?? { label: order.status, color: 'bg-white/10 text-white border-white/20' };
            const activeBids = (order.bids ?? []).filter((b) => b.status !== 'rejected');
            const isExpanded = expandedOrder === order.id;

            return (
              <AnimatedCard
                key={order.id}
                variant="glass"
                hoverEffect="glow"
                className={`animate-slide-up stagger-${Math.min(index + 1, 4)} bg-white/10 backdrop-blur-sm border-white/20`}
              >
                <AnimatedCardContent className="pt-5">
                  {/* Order header */}
                  <div className="flex flex-col sm:flex-row gap-4 sm:items-start justify-between mb-4">
                    <div className="flex gap-4">
                      {/* Try-on thumbnail */}
                      {order.tryon_image_data ? (
                        <img
                          src={order.tryon_image_data}
                          alt="Try-on"
                          className="w-16 h-20 object-cover rounded-xl border border-[#D4A017]/40 flex-shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-20 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center flex-shrink-0">
                          <Package className="w-6 h-6 text-white/30" />
                        </div>
                      )}
                      <div>
                        <h3 className="font-bold text-white text-lg">
                          {order.selected_design_names ?? 'Custom Order'}
                        </h3>
                        <p className="text-white/50 text-sm font-mono">#{order.id.slice(0, 8).toUpperCase()}</p>
                        {order.design_description && (
                          <p className="text-white/60 text-sm mt-1 line-clamp-1">{order.design_description}</p>
                        )}
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          <span className={cn('inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border', statusInfo.color)}>
                            {statusInfo.label}
                          </span>
                          {order.delivery_preference && (
                            <span className="text-white/40 text-xs capitalize">{order.delivery_preference}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:flex-col sm:items-end gap-y-2">
                      <p className="text-white/40 text-xs whitespace-nowrap">
                        {new Date(order.created_at).toLocaleDateString()}
                      </p>
                      {activeBids.length > 0 && (
                        <span className="text-[#D4A017] text-xs font-bold flex items-center gap-1">
                          <Gavel className="w-3 h-3" />
                          {activeBids.length} bid{activeBids.length > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Status-specific CTAs */}
                  {order.status === 'posted_for_bidding' && (
                    <div className="flex items-center gap-2 p-3 bg-blue-500/10 rounded-xl border border-blue-500/20">
                      <Clock className="w-4 h-4 text-blue-400 animate-pulse" />
                      <p className="text-blue-300 text-sm">Waiting for tailors to submit bids…</p>
                    </div>
                  )}

                  {order.status === 'accepted' && (
                    <Button
                      className="w-full sm:w-auto bg-gradient-to-r from-[#D4A017] to-[#E6B31E] text-white font-bold"
                      onClick={() => navigate(`/dashboard/booking?orderId=${order.id}`)}
                    >
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Proceed to Booking & Payment
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  )}

                  {(order.status === 'confirmed' || order.status === 'in_progress') && (
                    <div className="flex items-center gap-2 p-3 bg-green-500/10 rounded-xl border border-green-500/20">
                      <CheckCircle className="w-4 h-4 text-green-400" />
                      <p className="text-green-300 text-sm font-medium">
                        {order.status === 'confirmed' ? 'Order confirmed — tailor will begin soon.' : 'Your garment is being stitched!'}
                      </p>
                    </div>
                  )}

                  {/* Expand/collapse bids section */}
                  {activeBids.length > 0 && order.status !== 'confirmed' && order.status !== 'completed' && (
                    <button
                      className="flex items-center gap-2 mt-4 text-sm text-[#D4A017] hover:text-[#E6B31E] transition-colors"
                      onClick={() => setExpandedOrder(isExpanded ? null : order.id)}
                    >
                      <Gavel className="w-4 h-4" />
                      {isExpanded ? 'Hide Bids' : `View ${activeBids.length} Bid${activeBids.length > 1 ? 's' : ''}`}
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  )}

                  {/* Bids expanded */}
                  {isExpanded && (
                    <div className="mt-4 space-y-3 pt-4 border-t border-white/10">
                      {activeBids.map((bid) => (
                        <div key={bid.id} className="p-4 bg-white/5 rounded-xl border border-white/10 space-y-3">
                          {/* Tailor info */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#D4A017]/30 to-[#A31D45]/30 flex items-center justify-center border border-white/20">
                                <User className="w-5 h-5 text-[#D4A017]" />
                              </div>
                              <div>
                                <p className="font-bold text-white text-sm">{bid.tailor_shop_name ?? 'Tailor'}</p>
                                <p className="text-white/50 text-xs">{bid.tailor_name}</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-[#D4A017] font-bold text-lg">Rs. {bid.amount.toLocaleString()}</p>
                              <p className="text-white/40 text-xs">{bid.estimated_days} days</p>
                            </div>
                          </div>

                          {bid.message && (
                            <div className="flex items-start gap-2 p-2 bg-white/5 rounded-lg">
                              <MessageSquare className="w-3.5 h-3.5 text-white/40 mt-0.5 flex-shrink-0" />
                              <p className="text-white/60 text-xs">{bid.message}</p>
                            </div>
                          )}

                          {/* Counter-offer from customer (if sent) */}
                          {bid.status === 'customer_countered' && bid.counter_amount && (
                            <div className="p-3 bg-[#D4A017]/10 rounded-xl border border-[#D4A017]/30">
                              <p className="text-[#D4A017] text-xs font-bold mb-1">Your Counter Offer</p>
                              <p className="text-white font-semibold">Rs. {bid.counter_amount.toLocaleString()}</p>
                              {bid.counter_message && <p className="text-white/60 text-xs mt-1">{bid.counter_message}</p>}
                              <p className="text-white/40 text-xs mt-2 animate-pulse">Waiting for tailor's response…</p>
                            </div>
                          )}

                          {/* Actions: only show if bid is pending */}
                          {bid.status === 'pending' && order.status === 'bidding' && (
                            <div className="flex gap-2 flex-wrap">
                              <Button
                                size="sm"
                                className="bg-green-600 hover:bg-green-700 text-white font-bold"
                                onClick={() => handleAcceptBid(bid, order)}
                                disabled={!!actioning}
                              >
                                {actioning === bid.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle className="w-3 h-3 mr-1" />}
                                Accept
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-[#D4A017]/50 text-[#D4A017] hover:bg-[#D4A017]/10"
                                onClick={() => setCounterBidId(counterBidId === bid.id ? null : bid.id)}
                                disabled={!!actioning}
                              >
                                Counter Offer
                              </Button>
                            </div>
                          )}

                          {/* Counter offer form */}
                          {counterBidId === bid.id && (
                            <div className="p-3 bg-white/5 rounded-xl border border-white/10 space-y-3">
                              <p className="text-white text-sm font-bold">Your Counter Offer</p>
                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <label className="text-white/60 text-xs mb-1 block">Counter Amount (Rs.)</label>
                                  <input
                                    type="number"
                                    value={counterAmount}
                                    onChange={(e) => setCounterAmount(e.target.value)}
                                    placeholder="e.g. 4500"
                                    className="w-full p-2 bg-white/10 border border-white/20 rounded-lg text-white text-sm outline-none focus:border-[#D4A017] transition-all"
                                  />
                                </div>
                                <div>
                                  <label className="text-white/60 text-xs mb-1 block">Message (optional)</label>
                                  <input
                                    type="text"
                                    value={counterMessage}
                                    onChange={(e) => setCounterMessage(e.target.value)}
                                    placeholder="Reason for counter…"
                                    className="w-full p-2 bg-white/10 border border-white/20 rounded-lg text-white text-sm outline-none focus:border-[#D4A017] transition-all"
                                  />
                                </div>
                              </div>
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  className="bg-[#D4A017] hover:bg-[#E6B31E] text-white font-bold"
                                  onClick={() => handleCounter(bid)}
                                  disabled={!!actioning}
                                >
                                  {actioning === bid.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3 mr-1" />}
                                  Send Counter
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-white/50"
                                  onClick={() => setCounterBidId(null)}
                                >
                                  <X className="w-3 h-3" />
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </AnimatedCardContent>
              </AnimatedCard>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default MyOrders;
