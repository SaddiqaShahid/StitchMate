import React, { useState, useEffect, useCallback } from 'react';
import {
  Gavel, Package, Clock, MapPin, Send, ChevronDown, ChevronUp,
  Loader2, RefreshCw, CheckCircle, MessageSquare, User
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatedCard, AnimatedCardContent } from '@/components/ui/AnimatedCard';
import { AnimatedInput } from '@/components/ui/AnimatedInput';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import {
  getMarketplaceOrders, submitBid, getTailorBidForOrder,
  acceptCounter, getTailorShopName,
  type Order, type OrderBid,
} from '@/lib/ordersApi';
import { useTranslation } from '@/hooks/useTranslation';

const TailorBidding: React.FC = () => {
  const { user, profile } = useAuth();
  const t = useTranslation();

  const [orders, setOrders]               = useState<Order[]>([]);
  const [loading, setLoading]             = useState(true);
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [myBids, setMyBids]               = useState<Record<string, OrderBid | null>>({});
  const [bidAmounts, setBidAmounts]       = useState<Record<string, string>>({});
  const [bidMessages, setBidMessages]     = useState<Record<string, string>>({});
  const [bidDays, setBidDays]             = useState<Record<string, string>>({});
  const [submitting, setSubmitting]       = useState<string | null>(null);
  const [shopName, setShopName]           = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [marketOrders, tailorShop] = await Promise.all([
        getMarketplaceOrders(),
        getTailorShopName(user.id),
      ]);
      setOrders(marketOrders);
      setShopName(tailorShop);

      // Check which orders this tailor has already bid on
      const bidChecks = await Promise.all(
        marketOrders.map((o) => getTailorBidForOrder(o.id, user.id))
      );
      const bidMap: Record<string, OrderBid | null> = {};
      marketOrders.forEach((o, i) => { bidMap[o.id] = bidChecks[i]; });
      setMyBids(bidMap);
    } catch {
      toast.error('Failed to load marketplace orders.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const handleSubmitBid = async (order: Order) => {
    const amount = bidAmounts[order.id];
    const days   = bidDays[order.id];
    if (!amount || !days) { toast.error('Enter bid amount and estimated days.'); return; }
    if (!user) return;

    setSubmitting(order.id);
    try {
      const newBid = await submitBid({
        order_id: order.id,
        tailor_id: user.id,
        tailor_name: profile?.full_name ?? user.email ?? 'Tailor',
        tailor_shop_name: shopName ?? undefined,
        amount: parseFloat(amount),
        estimated_days: parseInt(days, 10),
        message: bidMessages[order.id] || null,
      });
      setMyBids((prev) => ({ ...prev, [order.id]: newBid }));
      toast.success('Bid submitted! 🎉', {
        description: `Rs. ${parseFloat(amount).toLocaleString()} for ${order.selected_design_names ?? 'order'}`,
      });
    } catch {
      toast.error('Failed to submit bid.');
    } finally {
      setSubmitting(null);
    }
  };

  const handleAcceptCounter = async (bid: OrderBid) => {
    setSubmitting(bid.order_id);
    try {
      await acceptCounter(bid.id, bid.order_id);
      toast.success('Counter offer accepted! Waiting for customer to proceed to booking.');
      await load();
    } catch {
      toast.error('Failed to accept counter.');
    } finally {
      setSubmitting(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-[#D4A017] animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-1 flex items-center gap-3">
            <Gavel className="w-8 h-8 text-[#D4A017] animate-bounce-soft" />
            {t('browseAndBid')}
          </h1>
          <p className="text-muted-foreground">{t('findCustomerOrdersAndSubmitBids')}</p>
        </div>
        <Button variant="ghost" size="icon" onClick={load} className="hover:bg-primary/10">
          <RefreshCw className="w-5 h-5" />
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {[
          { label: 'Open Orders',    value: orders.length.toString(),                         color: 'from-primary to-rose' },
          { label: 'Your Bids Sent', value: Object.values(myBids).filter(Boolean).length.toString(), color: 'from-gold to-coral' },
          { label: 'Pending Counter',
            value: Object.values(myBids).filter((b) => b?.status === 'customer_countered').length.toString(),
            color: 'from-mint to-secondary' },
        ].map((stat, i) => (
          <AnimatedCard key={i} variant="glass" hoverEffect="lift">
            <AnimatedCardContent className="pt-5 text-center">
              <p className="text-2xl font-bold">{stat.value}</p>
              <p className="text-sm text-muted-foreground">{stat.label}</p>
            </AnimatedCardContent>
          </AnimatedCard>
        ))}
      </div>

      {/* Empty state */}
      {orders.length === 0 && (
        <div className="text-center py-16 text-muted-foreground space-y-3">
          <Package className="w-12 h-12 mx-auto opacity-30" />
          <p className="text-lg">No open orders right now.</p>
          <p className="text-sm">New orders will appear here as customers post them.</p>
        </div>
      )}

      {/* Orders */}
      <div className="space-y-6">
        {orders.map((order, index) => {
          const myBid = myBids[order.id];
          const hasBid = !!myBid && myBid.status !== 'rejected';
          const isExpanded = expandedOrder === order.id;
          const hasCounter = myBid?.status === 'customer_countered';

          return (
            <AnimatedCard
              key={order.id}
              variant="bordered"
              hoverEffect="none"
              className={cn(
                `animate-slide-up stagger-${Math.min(index + 1, 4)}`,
                hasBid && 'ring-2 ring-[#D4A017]/40 ring-offset-1'
              )}
            >
              <AnimatedCardContent className="pt-5">
                <div className="flex flex-col lg:flex-row gap-5">
                  {/* Try-on thumbnail or placeholder */}
                  <div className="relative flex-shrink-0">
                    {order.tryon_image_data ? (
                      <img
                        src={order.tryon_image_data}
                        alt="Design"
                        className="w-full lg:w-36 h-40 object-cover rounded-xl border border-primary/20"
                      />
                    ) : (
                      <div className="w-full lg:w-36 h-40 rounded-xl bg-muted flex items-center justify-center border border-border">
                        <Package className="w-8 h-8 text-muted-foreground/40" />
                      </div>
                    )}
                    {hasBid && (
                      <div className="absolute top-2 left-2 bg-[#D4A017] text-white px-2 py-0.5 rounded-full text-xs font-bold">
                        {hasCounter ? '⚡ Counter' : '✓ Bid Sent'}
                      </div>
                    )}
                  </div>

                  {/* Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div>
                        <h3 className="font-semibold text-lg truncate">{order.selected_design_names ?? 'Custom Garment'}</h3>
                        <div className="flex items-center gap-3 text-sm text-muted-foreground mt-0.5">
                          <span className="flex items-center gap-1">
                            <User className="w-3.5 h-3.5" />
                            Customer #{order.user_id.slice(0, 6)}
                          </span>
                          {order.delivery_preference && (
                            <span className="flex items-center gap-1 capitalize">
                              <Clock className="w-3.5 h-3.5" />
                              {order.delivery_preference}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {new Date(order.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    {order.design_description && (
                      <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{order.design_description}</p>
                    )}

                    {order.neckline && (
                      <p className="text-xs text-muted-foreground mb-2">Neckline: <span className="capitalize font-medium">{order.neckline}</span></p>
                    )}

                    {order.fabric_summary && (
                      <p className="text-xs text-muted-foreground mb-3 italic line-clamp-1">Fabric: {order.fabric_summary}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      {order.preferred_delivery_date && (
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <MapPin className="w-3.5 h-3.5" />
                          Deadline: {new Date(order.preferred_delivery_date).toLocaleDateString()}
                        </span>
                      )}
                    </div>

                    {/* Customer counter offer banner */}
                    {hasCounter && myBid && (
                      <div className="mt-3 p-3 bg-[#D4A017]/10 border border-[#D4A017]/30 rounded-xl">
                        <p className="text-[#D4A017] font-bold text-sm mb-1">Customer sent a counter offer!</p>
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-white font-semibold">Rs. {myBid.counter_amount?.toLocaleString()}</p>
                            {myBid.counter_message && (
                              <p className="text-white/60 text-xs mt-0.5">"{myBid.counter_message}"</p>
                            )}
                          </div>
                          <Button
                            size="sm"
                            className="bg-[#D4A017] hover:bg-[#E6B31E] text-white font-bold"
                            onClick={() => handleAcceptCounter(myBid)}
                            disabled={submitting === order.id}
                          >
                            {submitting === order.id
                              ? <Loader2 className="w-3 h-3 animate-spin" />
                              : <><CheckCircle className="w-3 h-3 mr-1" />Accept</>}
                          </Button>
                        </div>
                      </div>
                    )}

                    <button
                      className="flex items-center gap-2 mt-3 text-sm text-primary hover:underline"
                      onClick={() => setExpandedOrder(isExpanded ? null : order.id)}
                    >
                      {isExpanded ? 'Hide Details' : 'View Details & Bid'}
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Expanded bid form */}
                {isExpanded && (
                  <div className="mt-5 pt-5 border-t border-border">
                    {hasBid && !hasCounter ? (
                      <div className="p-4 bg-[#D4A017]/10 border border-[#D4A017]/30 rounded-xl text-center">
                        <CheckCircle className="w-8 h-8 text-[#D4A017] mx-auto mb-2" />
                        <p className="font-bold text-[#D4A017]">Bid Submitted</p>
                        <p className="text-muted-foreground text-sm mt-1">
                          Rs. {myBid?.amount.toLocaleString()} · {myBid?.estimated_days} days
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">Waiting for customer to respond…</p>
                      </div>
                    ) : !hasCounter && (
                      <div className="space-y-4">
                        <h4 className="font-semibold text-base">Submit Your Bid</h4>
                        <div className="grid sm:grid-cols-2 gap-4">
                          <AnimatedInput
                            label="Your Bid (Rs.)"
                            type="number"
                            value={bidAmounts[order.id] || ''}
                            onChange={(e) => setBidAmounts((p) => ({ ...p, [order.id]: e.target.value }))}
                            placeholder="e.g. 12000"
                          />
                          <AnimatedInput
                            label="Estimated Days"
                            type="number"
                            value={bidDays[order.id] || ''}
                            onChange={(e) => setBidDays((p) => ({ ...p, [order.id]: e.target.value }))}
                            placeholder="e.g. 7"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium mb-1">Message to Customer <span className="text-muted-foreground">(optional)</span></label>
                          <textarea
                            value={bidMessages[order.id] || ''}
                            onChange={(e) => setBidMessages((p) => ({ ...p, [order.id]: e.target.value }))}
                            placeholder="Tell the customer why you're the best fit for this order…"
                            className="w-full h-24 p-3 bg-muted border-2 border-border rounded-xl focus:border-primary transition-all outline-none resize-none text-sm"
                          />
                        </div>
                        <Button
                          variant="hero"
                          size="lg"
                          className="w-full"
                          onClick={() => handleSubmitBid(order)}
                          disabled={submitting === order.id}
                        >
                          {submitting === order.id
                            ? <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                            : <Send className="w-5 h-5 mr-2" />}
                          Submit Bid
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </AnimatedCardContent>
            </AnimatedCard>
          );
        })}
      </div>
    </div>
  );
};

export default TailorBidding;
