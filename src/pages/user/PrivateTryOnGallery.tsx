import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Image as ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { useAuth } from '@/contexts/AuthContext';
import { getPrivateTryOnResults, type PrivateTryOnRecord } from '@/lib/privateTryOnApi';
import { toast } from 'sonner';

const PrivateTryOnGallery: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<PrivateTryOnRecord[]>([]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!user?.id) return;
      setLoading(true);
      try {
        const rows = await getPrivateTryOnResults(user.id);
        if (mounted) setItems(rows);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load private gallery';
        toast.error(message);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [user?.id]);

  return (
    <div className="relative min-h-screen bg-[#8B1538] overflow-hidden">
      <AnimatedBackground />
      <div className="relative z-10 p-6 md:p-12 space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard/tryon')} className="text-white/90">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Virtual Try-On
          </Button>
          <h1 className="text-2xl md:text-3xl font-bold text-white">Private Try-On Gallery</h1>
        </div>

        {loading ? (
          <div className="text-white/80">Loading saved try-on results...</div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-white/25 bg-white/10 backdrop-blur-sm p-10 text-center">
            <ImageIcon className="w-10 h-10 mx-auto text-white/70 mb-3" />
            <p className="text-white font-semibold">No saved try-on results yet</p>
            <p className="text-white/70 text-sm mt-1">Generate a look in Virtual Try-On and tap Save Try-On Result.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item) => (
              <div key={item.id} className="rounded-2xl border border-white/30 bg-white/15 backdrop-blur-md p-3">
                <img src={item.tryon_output} alt="Saved try-on" className="w-full h-64 object-cover rounded-xl" />
                <p className="text-white/80 text-xs mt-2">
                  Saved on {new Date(item.created_at).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PrivateTryOnGallery;
