import React from 'react';
import { Truck, MapPin, Clock, CheckCircle, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AnimatedCard,
  AnimatedCardContent,
  AnimatedCardHeader,
  AnimatedCardTitle,
} from '@/components/ui/AnimatedCard';
import { cn } from '@/lib/utils';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { useTranslation } from '@/hooks/useTranslation';

const TailorDelivery: React.FC = () => {
  const t = useTranslation();
  const deliveries = [
    {
      id: 'DEL-001',
      orderId: 'ORD-098',
      customer: 'Amina Bibi',
      item: 'Wedding Dress',
      address: 'House 45, Street 12, DHA Phase 5, Lahore',
      status: 'in_transit',
      scheduledDate: '22 Dec 2024',
      type: 'delivery',
    },
    {
      id: 'DEL-002',
      orderId: 'ORD-099',
      customer: 'Nadia Shah',
      item: 'Casual Kurta',
      address: 'Apt 203, Liberty Market, Lahore',
      status: 'pending',
      scheduledDate: '23 Dec 2024',
      type: 'pickup',
    },
    {
      id: 'DEL-003',
      orderId: 'ORD-100',
      customer: 'Zara Ahmed',
      item: 'Party Wear',
      address: 'Mall Road, Gulberg III, Lahore',
      status: 'delivered',
      scheduledDate: '20 Dec 2024',
      type: 'delivery',
    },
  ];

  const getStatusInfo = (status: string) => {
    const info: Record<string, { color: string; label: string }> = {
      pending: { color: 'bg-gold/80 text-gold-900 font-bold px-3 py-1.5 text-sm rounded-lg', label: t('pending') },
      in_transit: { color: 'bg-primary/80 text-primary-900 font-bold px-3 py-1.5 text-sm rounded-lg', label: t('inTransit') },
      delivered: { color: 'bg-mint/80 text-mint-900 font-bold px-3 py-1.5 text-sm rounded-lg', label: t('delivered') },
      picked_up: { color: 'bg-secondary/80 text-secondary-foreground font-bold px-3 py-1.5 text-sm rounded-lg', label: t('pickedUp') },
    };
    return info[status] || { color: 'bg-muted', label: status };
  };

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Animated background */}
      <AnimatedBackground />

      <div className="relative z-10 space-y-8 p-6 md:p-12 max-w-[1200px] mx-auto">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold mb-2 flex items-center gap-3 text-white">
            <Truck className="w-8 h-8 text-[#FFD700]" />
            {t('deliveriesAndPickups')}
          </h1>
          <p className="text-white/80">{t('manageOrderDeliveries')}</p>
        </div>

        {/* Stats */}
        <div className="grid sm:grid-cols-3 gap-4">
          <AnimatedCard variant="glass" hoverEffect="glow" className="bg-white/40">
            <AnimatedCardContent className="pt-6 text-center">
              <div className="w-12 h-12 mx-auto rounded-xl bg-gold/40 flex items-center justify-center mb-3">
                <Clock className="w-7 h-7 text-yellow-700" />
              </div>
              <p className="text-2xl font-bold text-gray-900">3</p>
              <p className="text-sm text-gray-700">Pending</p>
            </AnimatedCardContent>
          </AnimatedCard>

          <AnimatedCard variant="glass" hoverEffect="glow" className="bg-white/40">
            <AnimatedCardContent className="pt-6 text-center">
              <div className="w-12 h-12 mx-auto rounded-xl bg-destructive/20 flex items-center justify-center mb-3">
                <Truck className="w-7 h-7 text-destructive" />
              </div>
              <p className="text-2xl font-bold text-gray-900/70">2</p>
              <p className="text-sm text-gray-700">In Transit</p>
            </AnimatedCardContent>
          </AnimatedCard>

          <AnimatedCard variant="glass" hoverEffect="glow" className="bg-white/40">
            <AnimatedCardContent className="pt-6 text-center">
              <div className="w-12 h-12 mx-auto rounded-xl bg-mint/40 flex items-center justify-center mb-3">
                <CheckCircle className="w-6 h-6 text-mint" />
              </div>
              <p className="text-2xl font-bold text-gray-900">28</p>
              <p className="text-sm text-gray-700">Completed This Month</p>
            </AnimatedCardContent>
          </AnimatedCard>
        </div>

        {/* Delivery List */}
        <AnimatedCard variant="glass" hoverEffect="glow" className="bg-white/40">
          <AnimatedCardHeader>
            <AnimatedCardTitle className="flex items-center gap-2 text-gray-900">
              <Package className="w-5 h-5" />
              Active Deliveries
            </AnimatedCardTitle>
          </AnimatedCardHeader>
          <AnimatedCardContent>
            <div className="space-y-4">
              {deliveries.map((delivery, index) => {
                const statusInfo = getStatusInfo(delivery.status);
                return (
                  <div
                    key={delivery.id}
                    className={`flex flex-col lg:flex-row lg:items-center justify-between p-4 bg-white/40 rounded-xl gap-4 animate-slide-up stagger-${index + 1}`}
                  >
                    <div className="flex items-start gap-4">
                      <div
                        className={cn(
                          'w-12 h-12 rounded-xl flex items-center justify-center',
                          delivery.type === 'delivery' ? 'bg-coral/40' : 'bg-lavender/40'
                        )}
                      >
                        {delivery.type === 'delivery' ? (
                          <Truck className="w-7 h-7 text-destructive" />
                        ) : (
                          <Package className="w-7 h-7 text-yellow-600" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-semibold text-gray-900">{delivery.item}</span>
                          <span className={cn('px-2 py-0.5 rounded-full text-xs', statusInfo.color)}>
                            {statusInfo.label}
                          </span>
                        </div>
                        <p className="text-sm text-gray-700">
                          {delivery.customer} • {delivery.orderId}
                        </p>
                        <div className="flex items-center gap-1 mt-1 text-sm text-gray-700">
                          <MapPin className="w-3 h-3" />
                          {delivery.address}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-sm font-medium text-gray-900">{delivery.scheduledDate}</p>
                        <p className="text-xs capitalize text-gray-700">{delivery.type}</p>
                      </div>
                      {delivery.status !== 'delivered' && (
                        <Button variant="outline" size="sm">
                          {delivery.status === 'pending' ? 'Start' : 'Complete'}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </AnimatedCardContent>
        </AnimatedCard>
      </div>
    </div>
  );
};

export default TailorDelivery;
