import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { useAuth } from '@/contexts/AuthContext';
import { useDesign } from '@/contexts/DesignContext';
import { getLatestDesignResult, type DesignFeasibilityResult } from '@/lib/designResultsApi';
import { postOrder } from '@/lib/ordersApi';
import { BUILTIN_DESIGNS } from '@/constants/builtinDesigns';
import { toast } from 'sonner';

type TabMode = 'ai' | 'manual';

const OrderWorkspace: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { lastFabricBatchId } = useDesign();
  const [activeTab, setActiveTab] = useState<TabMode>(searchParams.get('mode') === 'ai' ? 'ai' : 'manual');
  const [posting, setPosting] = useState(false);

  const [aiResult, setAiResult] = useState<DesignFeasibilityResult | null>(null);
  const [aiDescription, setAiDescription] = useState('');
  const [manualDescription, setManualDescription] = useState('');
  const [manualMeasurements, setManualMeasurements] = useState('');
  const [manualFabricNotes, setManualFabricNotes] = useState('');
  const [manualFiles, setManualFiles] = useState<File[]>([]);
  const [orderNotes, setOrderNotes] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [deliveryPreference, setDeliveryPreference] = useState<'urgent' | 'normal' | 'flexible'>('normal');

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!lastFabricBatchId) return;
      const row = await getLatestDesignResult(lastFabricBatchId);
      if (!mounted || !row) return;
      setAiResult(row);
      setAiDescription(row.design_description ?? '');
    })();
    return () => {
      mounted = false;
    };
  }, [lastFabricBatchId]);

  const aiPreview = useMemo(() => {
    if (!aiResult) return null;
    const id = aiResult.selected_design_ids?.[0];
    const builtin = id ? BUILTIN_DESIGNS.find((d) => d.id === id) : null;
    return builtin?.image ?? null;
  }, [aiResult]);

  const handlePost = async () => {
    if (!user?.id) {
      toast.error('Please sign in first.');
      return;
    }
    setPosting(true);
    try {
      if (activeTab === 'ai') {
        if (!aiResult) {
          toast.error('No AI design loaded. Please generate design in Design Studio first.');
          return;
        }
        const order = await postOrder({
          user_id: user.id,
          order_source: 'AI_DESIGN',
          fabric_batch_id: aiResult.fabric_batch_id,
          design_result_id: aiResult.id,
          selected_design_names: aiResult.selected_design_names ?? null,
          design_description: aiDescription || aiResult.design_description || null,
          neckline: aiResult.neckline ?? null,
          order_notes: `AI Design Order`,
          delivery_preference: deliveryPreference,
          preferred_delivery_date: deliveryDate || null,
        });
        toast.success('AI design order posted to marketplace.');
        navigate(`/dashboard/bidding?orderId=${order.id}`);
        return;
      }

      if (!manualDescription.trim()) {
        toast.error('Please enter manual design description.');
        return;
      }

      const referenceNames = manualFiles.map((f) => f.name).join(', ');
      const notes = [
        `Manual Order`,
        orderNotes ? `Additional Notes: ${orderNotes}` : '',
        manualFabricNotes ? `Fabric: ${manualFabricNotes}` : '',
        manualMeasurements ? `Measurements: ${manualMeasurements}` : '',
        referenceNames ? `Reference Files: ${referenceNames}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const order = await postOrder({
        user_id: user.id,
        order_source: 'MANUAL',
        design_description: manualDescription.trim(),
        order_notes: notes,
        delivery_preference: deliveryPreference,
        preferred_delivery_date: deliveryDate || null,
      });

      toast.success('Manual order posted to marketplace.');
      navigate(`/dashboard/bidding?orderId=${order.id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not post order';
      toast.error(message);
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#8B1538] overflow-hidden">
      <AnimatedBackground />
      <div className="relative z-10 p-6 md:p-12 space-y-6 pb-28">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')} className="text-white/90">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <h1 className="text-2xl md:text-3xl font-bold text-white">Order Workspace</h1>
        </div>

        <div className="flex gap-2 rounded-2xl border border-white/20 bg-white/10 p-2 w-fit">
          <button onClick={() => setActiveTab('ai')} className={`px-4 py-2 rounded-xl text-sm font-semibold ${activeTab === 'ai' ? 'bg-[#D4A017] text-[#5A0A1F]' : 'text-white/80'}`}>AI Design Order</button>
          <button onClick={() => setActiveTab('manual')} className={`px-4 py-2 rounded-xl text-sm font-semibold ${activeTab === 'manual' ? 'bg-[#D4A017] text-[#5A0A1F]' : 'text-white/80'}`}>Create New Order</button>
        </div>

        <div className="rounded-xl border p-6 transition-all duration-300 bg-white/50 backdrop-blur-md border-white/40 hover:-translate-y-1 hover:shadow-xl space-y-6">
          <div className="flex items-center gap-2 text-[#A31D45]">
            <Send className="w-5 h-5 text-[#D4A017]" />
            <h2 className="font-bold text-xl">Post Your Order</h2>
          </div>

          <div className="p-4 bg-white/50 rounded-xl border border-white/20">
            <p className="text-sm font-bold mb-3 text-[#A31D45]">Selected Design &amp; Fabric</p>
            {activeTab === 'ai' ? (
              aiResult ? (
                <div className="flex gap-4">
                  <div className="rounded-xl border border-[#D4A017]/50 bg-white/30 p-2 w-28 h-28 flex items-center justify-center">
                    {aiPreview ? <img src={aiPreview} alt="AI design preview" className="w-full h-full object-contain rounded-lg" /> : <span className="text-xs text-[#A31D45]/70">No preview</span>}
                  </div>
                  <div className="flex-1 space-y-2">
                    <p className="text-[#A31D45] font-semibold">{aiResult.selected_design_names || 'AI generated design'}</p>
                    <p className="text-[#A31D45]/80 text-sm">Suggested fabric: {aiResult.meas_card_text ? 'From measurement card' : 'From uploaded fabric set'}</p>
                    <Textarea value={aiDescription} onChange={(e) => setAiDescription(e.target.value)} className="bg-white/90 min-h-[90px]" placeholder="Edit selected area details or order instructions" />
                  </div>
                </div>
              ) : (
                <p className="text-[#A31D45]/75 text-sm">No saved AI design found. Go to Design Studio first, then return here.</p>
              )
            ) : (
              <div className="space-y-3">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => setManualFiles(Array.from(e.target.files ?? []))}
                  className="w-full text-sm text-[#A31D45]"
                />
                <Textarea value={manualFabricNotes} onChange={(e) => setManualFabricNotes(e.target.value)} className="bg-white/90 min-h-[80px]" placeholder="Fabric notes (type, color, quantity)" />
                <Textarea value={manualMeasurements} onChange={(e) => setManualMeasurements(e.target.value)} className="bg-white/90 min-h-[80px]" placeholder="Measurements (chest, waist, hips, length...)" />
                <Textarea value={manualDescription} onChange={(e) => setManualDescription(e.target.value)} className="bg-white/90 min-h-[120px]" placeholder="Design description" />
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-bold mb-2 text-[#A31D45]">Additional Notes</label>
            <textarea
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              placeholder="Describe any specific requirements"
              className="w-full h-28 p-4 bg-white/50 border-2 border-white/20 rounded-xl focus:border-[#D4A017] focus:ring-2 focus:ring-[#D4A017]/20 transition-all outline-none resize-none text-[#A31D45]/90"
            />
          </div>

          <div>
            <p className="text-sm font-bold mb-3 text-[#A31D45]">Delivery Timeline</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'urgent', label: 'Urgent', desc: '3-5 days', price: '+20%' },
                { id: 'normal', label: 'Normal', desc: '7-10 days', price: 'Standard' },
                { id: 'flexible', label: 'Flexible', desc: '10-14 days', price: '-10%' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setDeliveryPreference(opt.id as 'urgent' | 'normal' | 'flexible')}
                  className={`p-4 rounded-xl border-2 text-center transition-all ${deliveryPreference === opt.id ? 'border-[#D4A017] bg-[#D4A017]/20' : 'border-white/30 hover:border-[#D4A017]/50'}`}
                >
                  <p className="font-bold text-[#A31D45]">{opt.label}</p>
                  <p className="text-xs text-[#A31D45]/70 font-bold">{opt.desc}</p>
                  <p className="text-xs text-[#D4A017] mt-1 font-bold">{opt.price}</p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-bold text-[#A31D45] block mb-2">Preferred Delivery Date</label>
            <input
              type="date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-white/30 bg-white/80 text-[#5A0A1F]"
            />
          </div>

          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 border border-emerald-300/40 px-3 py-1 text-emerald-800 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            Ready to submit from Order Workspace
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-white/20 bg-[#5A0A1F]/90 backdrop-blur-md p-4">
        <div className="max-w-5xl mx-auto flex justify-end">
          <Button onClick={handlePost} disabled={posting} className="h-12 px-8 text-base font-bold bg-gradient-to-r from-[#D4A017] to-amber-500 text-[#5A0A1F]">
            {posting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
            Place Order for Bidding
          </Button>
        </div>
      </div>
    </div>
  );
};

export default OrderWorkspace;
