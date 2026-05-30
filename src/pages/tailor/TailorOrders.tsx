import React, { useState, useEffect, useCallback } from 'react';
import {
  Package, Clock, CheckCircle, Loader2, Ruler,
  ChevronDown, ChevronUp, RefreshCw, Truck, AlertCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatedCard, AnimatedCardContent } from '@/components/ui/AnimatedCard';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
  getTailorConfirmedOrders, updateConfirmedOrderStatus,
  type ConfirmedOrder,
} from '@/lib/ordersApi';
import { useTranslation } from '@/hooks/useTranslation';

const STATUS_INFO: Record<string, { label: string; color: string; next?: string; nextLabel?: string }> = {
  pending:     { label: 'New Order',   color: 'bg-[#D4A017]/20 text-[#D4A017] border-[#D4A017]/30', next: 'in_progress', nextLabel: 'Start Work' },
  in_progress: { label: 'In Progress', color: 'bg-purple-500/20 text-purple-300 border-purple-500/30', next: 'completed', nextLabel: 'Mark Complete' },
  completed:   { label: 'Completed',   color: 'bg-green-500/20 text-green-300 border-green-500/30' },
  delivered:   { label: 'Delivered',   color: 'bg-gray-500/20 text-gray-300 border-gray-500/30' },
};

const TailorOrders: React.FC = () => {
  const { user } = useAuth();
  const t = useTranslation();

  const [orders, setOrders]               = useState<ConfirmedOrder[]>([]);
  const [loading, setLoading]             = useState(true);
  const [filter, setFilter]               = useState('all');
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [actioning, setActioning]         = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await getTailorConfirmedOrders(user.id);
      setOrders(data);
    } catch {
      toast.error('Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const handleStatusUpdate = async (order: ConfirmedOrder, nextStatus: string) => {
    setActioning(order.id);
    try {
      await updateConfirmedOrderStatus(order.id, nextStatus);
      toast.success(nextStatus === 'in_progress' ? 'Work started!' : 'Order marked as complete!');
      await load();
    } catch {
      toast.error('Failed to update status.');
    } finally {
      setActioning(null);
    }
  };

  const filters = [
    { id: 'all',         label: t('allOrders') },
    { id: 'pending',     label: 'New'          },
    { id: 'in_progress', label: 'In Progress'  },
    { id: 'completed',   label: t('completed') },
  ];

  const filtered = filter === 'all' ? orders : orders.filter((o) => o.status === filter);

  if (loading) {
    return (
      <div className="relative min-h-screen overflow-hidden flex items-center justify-center">
        <AnimatedBackground />
        <Loader2 className="w-10 h-10 text-[#D4A017] animate-spin relative z-10" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <AnimatedBackground />

      <div className="relative z-10 space-y-8 p-6 md:p-12">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-1 flex items-center gap-3 text-white">
              <Package className="w-8 h-8 text-[#FFD700]" />
              {t('orderRequests')}
            </h1>
            <p className="text-white font-semibold">Confirmed orders assigned to you</p>
          </div>
          <Button variant="ghost" size="icon" onClick={load} className="text-white hover:bg-white/10">
            <RefreshCw className="w-5 h-5" />
          </Button>
        </div>

        {/* Filters */}
        <div className="flex gap-2 overflow-x-auto pb-2">
          {filters.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                'px-4 py-2 rounded-full whitespace-nowrap transition-all duration-300 font-medium',
                filter === f.id
                  ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25'
                  : 'bg-muted hover:bg-muted/80'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Empty state */}
        {filtered.length === 0 && (
          <div className="text-center py-20 space-y-4">
            <div className="w-20 h-20 mx-auto rounded-full bg-white/10 flex items-center justify-center">
              <Package className="w-10 h-10 text-white/30" />
            </div>
            <p className="text-white/50 text-lg">
              {filter === 'all' ? 'No confirmed orders yet.' : `No ${filter.replace('_', ' ')} orders.`}
            </p>
            <p className="text-white/30 text-sm">
              Go to Browse & Bid to submit bids on customer orders.
            </p>
          </div>
        )}

        {/* Orders list */}
        <div className="space-y-5">
          {filtered.map((order, index) => {
            const statusInfo = STATUS_INFO[order.status] ?? { label: order.status, color: 'bg-muted text-muted-foreground border-border' };
            const isExpanded = expandedOrder === order.id;

            return (
              <AnimatedCard
                key={order.id}
                variant="bordered"
                hoverEffect="none"
                className={`animate-slide-up stagger-${Math.min(index + 1, 4)}`}
              >
                <AnimatedCardContent className="pt-5">
                  <div className="flex flex-col lg:flex-row gap-5">
                    <div className="flex-1 min-w-0">
                      {/* Order header */}
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div>
                          <h3 className="font-semibold text-lg truncate">
                            {order.selected_design_names ?? 'Custom Garment'}
                          </h3>
                          <p className="text-sm text-muted-foreground font-mono">
                            #{order.id.slice(0, 8).toUpperCase()} · Customer #{order.user_id.slice(0, 6)}
                          </p>
                        </div>
                        <span className={cn('px-3 py-1 rounded-full text-xs font-bold border whitespace-nowrap', statusInfo.color)}>
                          {statusInfo.label}
                        </span>
                      </div>

                      {order.design_description && (
                        <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{order.design_description}</p>
                      )}

                      {/* Key info pills */}
                      <div className="flex flex-wrap gap-3 text-sm mb-3">
                        <span className="font-bold text-primary text-lg">
                          Rs. {order.final_amount.toLocaleString()}
                        </span>
                        {order.preferred_delivery_date && (
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <Clock className="w-4 h-4" />
                            Due: {new Date(order.preferred_delivery_date).toLocaleDateString()}
                          </span>
                        )}
                        {order.logistics_type && (
                          <span className="flex items-center gap-1 text-muted-foreground capitalize">
                            <Truck className="w-4 h-4" />
                            {order.logistics_type.replace('_', ' ')}
                          </span>
                        )}
                      </div>

                      {/* Delivery address */}
                      {order.delivery_address && (
                        <p className="text-xs text-muted-foreground mb-3">
                          📍 {order.delivery_address}
                        </p>
                      )}

                      {/* Fabric summary */}
                      {order.fabric_summary && (
                        <p className="text-xs text-muted-foreground italic mb-3 line-clamp-1">
                          Fabric: {order.fabric_summary}
                        </p>
                      )}

                      {/* View measurements toggle */}
                      <button
                        onClick={() => setExpandedOrder(isExpanded ? null : order.id)}
                        className="flex items-center gap-2 text-sm text-primary hover:underline"
                      >
                        <Ruler className="w-4 h-4" />
                        {isExpanded ? 'Hide Measurements' : 'View Measurements & Details'}
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>

                      {/* Expanded details */}
                      {isExpanded && (
                        <div className="mt-4 p-4 bg-muted/50 rounded-xl space-y-4">
                          {/* Measurements grid */}
                          {(order.chest || order.waist || order.hips || order.garment_length || order.shoulder) && (
                            <div>
                              <p className="text-sm font-semibold mb-2">Measurements</p>
                              <div className="grid grid-cols-5 gap-3 text-center">
                                {[
                                  { label: 'Chest',    value: order.chest         },
                                  { label: 'Waist',    value: order.waist         },
                                  { label: 'Hips',     value: order.hips          },
                                  { label: 'Length',   value: order.garment_length },
                                  { label: 'Shoulder', value: order.shoulder      },
                                ].map(({ label, value }) => (
                                  <div key={label}>
                                    <p className="text-xs text-muted-foreground uppercase">{label}</p>
                                    <p className="font-semibold">{value ? `${value}"` : '—'}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Style preferences */}
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            {order.sleeves && (
                              <div>
                                <p className="text-xs text-muted-foreground uppercase mb-0.5">Sleeves</p>
                                <p className="font-medium capitalize">{order.sleeves}</p>
                              </div>
                            )}
                            {order.measurement_neckline && (
                              <div>
                                <p className="text-xs text-muted-foreground uppercase mb-0.5">Neckline</p>
                                <p className="font-medium capitalize">{order.measurement_neckline}</p>
                              </div>
                            )}
                          </div>

                          {order.measurement_notes && (
                            <div>
                              <p className="text-xs text-muted-foreground uppercase mb-1">Special Notes</p>
                              <p className="text-sm italic">{order.measurement_notes}</p>
                            </div>
                          )}

                          {order.neckline && order.neckline !== order.measurement_neckline && (
                            <div>
                              <p className="text-xs text-muted-foreground uppercase mb-1">Design Neckline Style</p>
                              <p className="text-sm capitalize">{order.neckline}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Status actions */}
                    {statusInfo.next && (
                      <div className="flex lg:flex-col gap-2 lg:w-40 lg:items-stretch">
                        <Button
                          size="sm"
                          className={cn(
                            'flex-1 font-bold',
                            statusInfo.next === 'in_progress'
                              ? 'bg-[#D4A017] hover:bg-[#E6B31E] text-white'
                              : 'bg-green-600 hover:bg-green-700 text-white'
                          )}
                          onClick={() => handleStatusUpdate(order, statusInfo.next!)}
                          disabled={actioning === order.id}
                        >
                          {actioning === order.id
                            ? <Loader2 className="w-4 h-4 animate-spin" />
                            : <><CheckCircle className="w-4 h-4 mr-1" />{statusInfo.nextLabel}</>}
                        </Button>
                      </div>
                    )}
                  </div>
                </AnimatedCardContent>
              </AnimatedCard>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default TailorOrders;
