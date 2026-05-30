import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  Shirt,
  Upload,
  ArrowLeft,
  Sparkles,
  Wand2,
  AlertCircle,
  ChevronRight,
  Star,
  RefreshCw,
  Download,
  X,
  Trash2,
  User,
  ZoomIn,
  ZoomOut,
  Maximize2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AnimatedCard,
  AnimatedCardContent,
  AnimatedCardHeader,
  AnimatedCardTitle,
} from '@/components/ui/AnimatedCard';
import { useDesign } from '@/contexts/DesignContext';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { getLatestDesignResult, type DesignFeasibilityResult } from '@/lib/designResultsApi';
import { runVirtualTryOn, imageRefToDataUrl, detectPhotoFraming, type TryOnResult } from '@/lib/studioApi';
import { loadStudioDesignLocal } from '@/lib/design-studio/studioDesignStorage';
import { saveTryOnToUserProfile } from '@/lib/userProfileTryOnStorage';
import { supabase } from '@/integrations/supabase/client';

// ─── Module-level in-session cache ────────────────────────────────────────────
let _cachedResult: TryOnResult | null = null;

// ─── Persistence helpers ───────────────────────────────────────────────────────
const TRYON_LS_KEY = (uid: string) => `stichmate_tryon_v1_${uid}`;

type PersistedTryOnV2 = {
  version: 2;
  imageDataUrl: string;
  savedAt: number;
  remoteUrl?: string | null;
};

function parsePersistedTryOn(raw: string | null): TryOnResult | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PersistedTryOnV2 | TryOnResult;
    if ('version' in parsed && parsed.version === 2 && parsed.imageDataUrl) {
      return { imageDataUrl: parsed.imageDataUrl, caption: null };
    }
  } catch {
    /* legacy plain URL / data URL string */
  }
  if (raw.startsWith('data:')) {
    return { imageDataUrl: raw, caption: null };
  }
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    const sep = raw.includes('?') ? '&' : '?';
    return { imageDataUrl: `${raw}${sep}v=${Date.now()}`, caption: null };
  }
  return null;
}

function persistTryOnLocally(userId: string, result: TryOnResult): void {
  const payload: PersistedTryOnV2 = {
    version: 2,
    imageDataUrl: result.imageDataUrl,
    savedAt: Date.now(),
  };
  try {
    localStorage.setItem(TRYON_LS_KEY(userId), JSON.stringify(payload));
  } catch (err) {
    console.warn('[VirtualTryOn] localStorage quota exceeded — keeping in-memory result only', err);
  }
}

/** Upload try-on to Supabase for backup/sharing. Does NOT replace the displayed image. */
async function uploadTryOnBackup(dataUrl: string, userId: string): Promise<string | null> {
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const ext = blob.type.includes('png') ? 'png' : 'jpg';
    const path = `${userId}/tryons/tryon-${Date.now()}.${ext}`;

    const { error } = await supabase.storage
      .from('fabric-images')
      .upload(path, blob, { upsert: false, contentType: blob.type });

    if (error) {
      console.warn('[VirtualTryOn] Backup upload failed:', error.message);
      return null;
    }
    const { data } = supabase.storage.from('fabric-images').getPublicUrl(path);
    return `${data.publicUrl}?v=${Date.now()}`;
  } catch (err) {
    console.warn('[VirtualTryOn] Backup upload error:', err);
    return null;
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

// ─── Component ─────────────────────────────────────────────────────────────────
const VirtualTryOn: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { lastFabricBatchId, setTryOnImageDataUrl, studioGeneratedDesign } = useDesign();
  const [userImage, setUserImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [tryOnResult, setTryOnResult] = useState<TryOnResult | null>(_cachedResult);
  const [studioResult, setStudioResult] = useState<DesignFeasibilityResult | null>(null);
  const [studioDesignImage, setStudioDesignImage] = useState<string | null>(
    studioGeneratedDesign?.imageUrl ?? null
  );
  const [studioLoadError, setStudioLoadError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [savingToProfile, setSavingToProfile] = useState(false);
  const [zoomViewerOpen, setZoomViewerOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const zoomScrollRef = useRef<HTMLDivElement>(null);
  const [previewBaseSize, setPreviewBaseSize] = useState({ w: 0, h: 0 });
  const [zoomViewport, setZoomViewport] = useState({ w: 0, h: 0 });

  const updateZoomViewport = useCallback(() => {
    const el = zoomScrollRef.current;
    if (!el) return;
    setZoomViewport({ w: el.clientWidth, h: el.clientHeight });
  }, []);

  const centerZoomScroll = useCallback(() => {
    const el = zoomScrollRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        el.scrollLeft = Math.max(0, (el.scrollWidth - el.clientWidth) / 2);
        el.scrollTop = Math.max(0, (el.scrollHeight - el.clientHeight) / 2);
      });
    });
  }, []);

  useEffect(() => {
    if (!zoomViewerOpen) return;
    updateZoomViewport();
    const t = window.setTimeout(centerZoomScroll, 60);
    window.addEventListener('resize', updateZoomViewport);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', updateZoomViewport);
    };
  }, [zoomViewerOpen, zoomScale, previewBaseSize, centerZoomScroll, updateZoomViewport]);

  const handleZoomPreviewLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    const container = zoomScrollRef.current;
    if (!container || !img.naturalWidth) return;
    updateZoomViewport();
    const pad = 32;
    const maxW = container.clientWidth - pad;
    const maxH = container.clientHeight - pad;
    const ratio = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight, 1);
    setPreviewBaseSize({
      w: Math.round(img.naturalWidth * ratio),
      h: Math.round(img.naturalHeight * ratio),
    });
    window.setTimeout(centerZoomScroll, 80);
  };

  const adjustZoom = (delta: number) => {
    setZoomScale((s) => Math.min(3, Math.max(1, Math.round((s + delta) * 10) / 10)));
    window.setTimeout(centerZoomScroll, 80);
  };

  const openZoomViewer = () => {
    if (!tryOnResult?.imageDataUrl) return;
    setPreviewBaseSize({ w: 0, h: 0 });
    setZoomScale(1);
    setZoomViewerOpen(true);
  };

  const closeZoomViewer = () => {
    setZoomViewerOpen(false);
    setZoomScale(1);
    setPreviewBaseSize({ w: 0, h: 0 });
  };

  // Sync module cache whenever result changes
  useEffect(() => {
    _cachedResult = tryOnResult;
  }, [tryOnResult]);

  // Load saved Design Studio dress (no new dress generation on this page)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (studioGeneratedDesign?.imageUrl) {
        setStudioDesignImage(studioGeneratedDesign.imageUrl);
        return;
      }
      const dbResult = await getLatestDesignResult(lastFabricBatchId);
      if (cancelled) return;
      if (dbResult) setStudioResult(dbResult);
      const stored = user?.id && dbResult?.id ? loadStudioDesignLocal(user.id, dbResult.id) : null;
      const url = stored?.imageUrl ?? dbResult?.generated_preview_url ?? null;
      if (url) setStudioDesignImage(url);
    })();
    return () => {
      cancelled = true;
    };
  }, [studioGeneratedDesign?.imageUrl, lastFabricBatchId, user?.id]);

  // ── Restore persisted try-on from localStorage on page refresh ────────────
  useEffect(() => {
    if (!user?.id || _cachedResult) return;
    const restored = parsePersistedTryOn(localStorage.getItem(TRYON_LS_KEY(user.id)));
    if (restored) {
      _cachedResult = restored;
      setTryOnResult(restored);
      setTryOnImageDataUrl(restored.imageDataUrl);
      console.info('[VirtualTryOn UI] Restored persisted try-on from localStorage', {
        imagePrefix: restored.imageDataUrl.slice(0, 48),
        isDataUrl: restored.imageDataUrl.startsWith('data:'),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // ── Image upload ──────────────────────────────────────────────────────────
  const handleImageChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setUserImage(ev.target?.result as string);
    reader.readAsDataURL(file);
  }, []);

  // ── Try-On ────────────────────────────────────────────────────────────────
  const handleTryOn = async () => {
    if (!userImage) {
      toast.error('Please upload your photo first.');
      return;
    }

    setIsProcessing(true);
    setStudioLoadError(null);

    try {
      let designImage = studioDesignImage ?? studioGeneratedDesign?.imageUrl ?? null;

      if (!designImage) {
        const dbResult = await getLatestDesignResult(lastFabricBatchId);
        if (!dbResult) {
          setStudioLoadError('No saved design found. Generate your dress in Design Studio first.');
          setIsProcessing(false);
          return;
        }
        setStudioResult(dbResult);
        const stored = user?.id ? loadStudioDesignLocal(user.id, dbResult.id) : null;
        designImage = stored?.imageUrl ?? dbResult.generated_preview_url ?? null;
      }

      if (!designImage) {
        setStudioLoadError(
          'No generated dress image found. Go to Design Studio and run feasibility to generate your dress.'
        );
        setIsProcessing(false);
        return;
      }

      const designDataUrl = designImage.startsWith('data:')
        ? designImage
        : await imageRefToDataUrl(designImage);

      console.info('[VirtualTryOn UI] Starting try-on', {
        userImagePrefix: userImage.slice(0, 48),
        userImageBase64Length: userImage.includes(',') ? userImage.split(',')[1]?.length : 0,
        garmentImagePrefix: designDataUrl.slice(0, 48),
        garmentImageBase64Length: designDataUrl.includes(',') ? designDataUrl.split(',')[1]?.length : 0,
        garmentSource: studioDesignImage ? 'studio-state' : 'db-or-context',
      });

      const photoMeta = await detectPhotoFraming(userImage);

      console.info('[VirtualTryOn UI] Photo framing detected', photoMeta);

      const result = await runVirtualTryOn(userImage, {
        kind: 'studio',
        designImageDataUrl: designDataUrl,
        photoFraming: photoMeta.framing,
        photoDimensions:
          photoMeta.width > 0 ? { width: photoMeta.width, height: photoMeta.height } : undefined,
      });

      const resultB64 = result.imageDataUrl.includes(',') ? result.imageDataUrl.split(',')[1] : '';
      const userB64 = userImage.includes(',') ? userImage.split(',')[1] : '';
      const renderingTryOnOutput = resultB64 !== userB64;

      console.info('[VirtualTryOn UI] Try-on complete — binding result to display', {
        resultImagePrefix: result.imageDataUrl.slice(0, 48),
        resultBase64Length: resultB64.length,
        userBase64Length: userB64.length,
        renderingTryOnOutput,
        isSameAsUserPhoto: resultB64 === userB64,
        captionPreview: result.caption?.slice(0, 80) ?? null,
      });

      if (!renderingTryOnOutput) {
        toast.error('Try-on returned your original photo. Please try again.');
        return;
      }

      setTryOnResult(result);
      setTryOnImageDataUrl(result.imageDataUrl);
      if (user?.id) {
        persistTryOnLocally(user.id, result);
        // Backup upload only — never swap the displayed image (avoids CDN/browser cache on fixed URLs)
        uploadTryOnBackup(result.imageDataUrl, user.id).then((remoteUrl) => {
          if (!remoteUrl || !user?.id) return;
          try {
            const raw = localStorage.getItem(TRYON_LS_KEY(user.id));
            if (!raw) return;
            const parsed = JSON.parse(raw) as PersistedTryOnV2;
            if (parsed.version === 2) {
              localStorage.setItem(
                TRYON_LS_KEY(user.id),
                JSON.stringify({ ...parsed, remoteUrl })
              );
            }
          } catch {
            /* ignore */
          }
          console.info('[VirtualTryOn UI] Remote backup stored (display unchanged)', {
            remoteUrlPrefix: remoteUrl.slice(0, 80),
          });
        });
      }
      toast.success('Try-on image generated!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Something went wrong.';
      toast.error(msg.slice(0, 140));
    } finally {
      setIsProcessing(false);
    }
  };

  // ── Delete (with confirmation) ─────────────────────────────────────────────
  const handleDeleteConfirmed = () => {
    if (user?.id) localStorage.removeItem(TRYON_LS_KEY(user.id));
    setTryOnResult(null);
    _cachedResult = null;
    setTryOnImageDataUrl(null);
    setShowDeleteConfirm(false);
    toast.success('Try-on image cleared.');
  };

  const handleSaveToProfile = async () => {
    if (!user?.id || !tryOnResult?.imageDataUrl) {
      toast.error('No try-on result to save.');
      return;
    }
    setSavingToProfile(true);
    try {
      await saveTryOnToUserProfile({
        userId: user.id,
        tryonOutput: tryOnResult.imageDataUrl,
        inputImage: userImage,
      });
      toast.success('Try-on saved to your profile.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save to profile';
      toast.error(msg);
    } finally {
      setSavingToProfile(false);
    }
  };

  // ──────────────────────────────────────────────────────────────────────────
  return (
    <div className="relative min-h-screen bg-[#8B1538] overflow-hidden">
      <AnimatedBackground />

      <div className="space-y-8 relative z-10 p-6 md:p-12">

        {/* ── Header ──────────────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="relative z-10">
          <div className="flex items-center gap-4 mb-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/dashboard/studio')}
              className="gap-2 text-white/90 hover:text-[#D4A017]"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Studio
            </Button>
          </div>
          <h1 className="text-4xl font-bold mb-3 flex items-center gap-3 text-white">
            <motion.div
              animate={{ rotateY: [0, 360] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            >
              <Shirt className="w-10 h-10 text-[#D4A017]" />
            </motion.div>
            Virtual Try-On Studio
          </h1>
          <p className="text-lg text-white/80 font-medium">
            Upload your photo and apply your saved Design Studio dress.
          </p>
        </motion.div>

        {/* ── Three-column grid ──────────────────────────────────────────── */}
        <div className="grid lg:grid-cols-3 gap-8 relative z-10">

          {/* ── Col 1: Photo upload ──────────────────────────────────────── */}
          <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }} className="h-full">
            <AnimatedCard variant="glass" hoverEffect="glow" className="h-full flex flex-col">
              <AnimatedCardHeader>
                <AnimatedCardTitle className="text-xl font-bold text-[#A31D45]">Upload Your Photo</AnimatedCardTitle>
              </AnimatedCardHeader>
              <AnimatedCardContent className="flex flex-1 flex-col min-h-0">
                {userImage ? (
                  <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="relative flex-1 min-h-[520px] w-full rounded-xl overflow-hidden bg-black/10"
                  >
                    <img
                      src={userImage}
                      alt="Your photo"
                      className="absolute inset-0 w-full h-full object-contain"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent pointer-events-none" />
                    <Button
                      variant="glass"
                      size="sm"
                      className="absolute bottom-3 right-3 z-10 text-white border-white/30"
                      onClick={() => setUserImage(null)}
                    >
                      Change Photo
                    </Button>
                  </motion.div>
                ) : (
                  <label className="flex flex-1 min-h-[520px] flex-col items-center justify-center w-full border-2 border-dashed border-white/30 rounded-xl cursor-pointer hover:border-[#D4A017]/60 transition-all duration-300 group">
                    <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 2, repeat: Infinity }}>
                      <Upload className="w-12 h-12 text-[#A31D45]/70 mb-3 group-hover:text-[#A31D45] transition-colors" />
                    </motion.div>
                    <p className="text-lg font-bold text-[#A31D45]">Upload Your Photo</p>
                    <p className="text-base text-[#A31D45]/80 mt-2 text-center px-4 font-medium">
                      Full-body photo with good lighting works best
                    </p>
                    <input type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
                  </label>
                )}

              </AnimatedCardContent>
            </AnimatedCard>
          </motion.div>

          {/* ── Col 2: Saved studio dress ─────────────────────────────────── */}
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <AnimatedCard variant="glass" hoverEffect="glow" className="h-full">
              <AnimatedCardHeader>
                <AnimatedCardTitle className="text-xl font-bold text-[#A31D45]">Your Saved Dress</AnimatedCardTitle>
              </AnimatedCardHeader>
              <AnimatedCardContent>
                <div className="mb-5 rounded-xl border-2 border-[#D4A017]/40 bg-white/40 p-4">
                  <div className="flex items-center gap-4">
                    {studioDesignImage ? (
                      <img
                        src={studioDesignImage}
                        alt="Saved studio dress"
                        className="w-24 h-24 object-cover rounded-xl shrink-0 border-2 border-[#D4A017]/50"
                      />
                    ) : (
                      <div className="w-24 h-24 rounded-xl bg-gradient-to-br from-[#D4A017]/30 to-[#8B1538]/40 flex items-center justify-center shrink-0">
                        <Wand2 className="w-10 h-10 text-[#A31D45]" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-lg font-bold text-[#A31D45] flex items-center gap-2">
                        <Star className="w-4 h-4 text-[#D4A017]" fill="currentColor" />
                        Design Studio Output
                      </p>
                      <p className="text-base text-[#A31D45]/80 mt-1 font-medium">
                        {studioDesignImage
                          ? 'This dress will be applied to your photo'
                          : 'Generate your dress in Design Studio first'}
                      </p>
                    </div>
                  </div>

                  {studioDesignImage && (
                    <img
                      src={studioDesignImage}
                      alt="Studio dress preview"
                      className="w-full h-40 object-contain rounded-lg bg-white/50 mt-4"
                    />
                  )}

                  {studioDesignImage && (
                    <p className="text-base text-[#A31D45]/90 mt-3 font-medium truncate">
                      {studioResult?.selected_design_names ||
                        studioGeneratedDesign?.attributes.dressType ||
                        'Dress ready for try-on'}
                    </p>
                  )}
                  {studioResult?.neckline && (
                    <p className="text-base text-[#A31D45]/70 mt-1">Neckline: {studioResult.neckline}</p>
                  )}
                </div>

                <AnimatePresence>
                  {studioLoadError && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mb-4 bg-red-50/80 border border-red-200 rounded-lg p-4 flex items-start gap-3"
                    >
                      <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-base text-red-700 font-medium">{studioLoadError}</p>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 h-auto p-0 mt-2 text-base font-semibold hover:text-red-800"
                          onClick={() => navigate('/dashboard/studio')}
                        >
                          Go to Studio <ChevronRight className="w-4 h-4 ml-1" />
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    variant="gold"
                    size="lg"
                    className="w-full text-base font-bold h-12"
                    onClick={handleTryOn}
                    disabled={!userImage || isProcessing || !studioDesignImage}
                  >
                    {isProcessing ? (
                      <motion.span
                        animate={{ opacity: [1, 0.5, 1] }}
                        transition={{ duration: 1, repeat: Infinity }}
                        className="flex items-center text-[#A31D45] text-base"
                      >
                        <Sparkles className="w-5 h-5 mr-2 animate-spin" />
                        Generating…
                      </motion.span>
                    ) : (
                      <span className="flex items-center text-[#A31D45] text-base">
                        <Wand2 className="w-5 h-5 mr-2" />
                        Generate Try-On Image
                      </span>
                    )}
                  </Button>
                </motion.div>
              </AnimatedCardContent>
            </AnimatedCard>
          </motion.div>

          {/* ── Col 3: Result ────────────────────────────────────────────── */}
          <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 }}>
            <AnimatedCard variant="glass" hoverEffect="glow" className="h-full">
              <AnimatedCardHeader>
                <AnimatedCardTitle className="text-xl font-bold text-[#A31D45]">Try-On Result</AnimatedCardTitle>
              </AnimatedCardHeader>
              <AnimatedCardContent>
                <AnimatePresence mode="wait">

                  {/* Loading */}
                  {isProcessing && (
                    <motion.div
                      key="loading"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex flex-col items-center justify-center h-72 gap-4"
                    >
                      <div className="relative">
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
                          className="w-16 h-16 rounded-full border-4 border-[#D4A017]/30 border-t-[#D4A017]"
                        />
                        <Sparkles className="absolute inset-0 m-auto w-6 h-6 text-[#D4A017]" />
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold text-[#A31D45]">Nano Banana is generating…</p>
                        <p className="text-base text-[#A31D45]/70 mt-2 font-medium">Creating your personalised try-on image</p>
                      </div>
                    </motion.div>
                  )}

                  {/* Result image */}
                  {!isProcessing && tryOnResult && (
                    <motion.div
                      key="result"
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      className="space-y-3"
                    >
                      {/* Image with overlays — click to zoom */}
                      <div
                        className="relative rounded-xl overflow-hidden shadow-lg cursor-pointer group bg-black/10"
                        onClick={openZoomViewer}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openZoomViewer();
                          }
                        }}
                        aria-label="Click to enlarge try-on result"
                      >
                        <img
                          key={tryOnResult.imageDataUrl.slice(0, 64)}
                          src={tryOnResult.imageDataUrl}
                          alt="AI virtual try-on"
                          className="w-full max-h-[520px] object-contain mx-auto"
                        />

                        <div className="absolute bottom-2 left-2 bg-black/55 backdrop-blur-sm text-white text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1.5 opacity-90 group-hover:opacity-100 transition-opacity">
                          <Maximize2 className="w-3 h-3" />
                          Click to enlarge
                        </div>

                        {/* AI badge */}
                        <div className="absolute top-2 left-2 bg-[#8B1538]/80 backdrop-blur-sm text-white text-sm font-bold px-3 py-1.5 rounded-full flex items-center gap-1.5">
                          <Sparkles className="w-3 h-3 text-[#D4A017]" />
                          AI Generated
                        </div>

                        {/* Delete X button */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowDeleteConfirm(true);
                          }}
                          className="absolute top-2 right-2 w-7 h-7 bg-black/50 hover:bg-red-600/80 backdrop-blur-sm rounded-full flex items-center justify-center transition-colors duration-200"
                          title="Delete image"
                        >
                          <X className="w-3.5 h-3.5 text-white" />
                        </button>

                        {/* Delete confirmation overlay */}
                        <AnimatePresence>
                          {showDeleteConfirm && (
                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              className="absolute inset-0 bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center gap-4 p-6"
                            >
                              <div className="w-12 h-12 rounded-full bg-red-500/20 border border-red-400/50 flex items-center justify-center">
                                <Trash2 className="w-6 h-6 text-red-400" />
                              </div>
                              <div className="text-center">
                                <p className="text-white font-bold text-base">Delete this image?</p>
                                <p className="text-white/70 text-sm mt-1">This cannot be undone.</p>
                              </div>
                              <div className="flex gap-3">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-white/80 hover:text-white border border-white/30 hover:border-white/60"
                                  onClick={() => setShowDeleteConfirm(false)}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  size="sm"
                                  className="bg-red-600 hover:bg-red-700 text-white border-0"
                                  onClick={handleDeleteConfirmed}
                                >
                                  <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                                  Yes, Delete
                                </Button>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      {/* Caption */}
                      {tryOnResult.caption && (
                        <div className="bg-white/40 rounded-lg p-4">
                          <p className="text-base text-[#5A0A1F] leading-relaxed italic font-medium">{tryOnResult.caption}</p>
                        </div>
                      )}

                      {/* Action buttons */}
                      <div className="flex flex-col sm:flex-row gap-2">
                        <Button
                          variant="outline"
                          size="default"
                          className="flex-1 text-base font-semibold text-[#A31D45] border-white/30 h-11"
                          onClick={handleTryOn}
                          disabled={!userImage || isProcessing}
                        >
                          <RefreshCw className="w-4 h-4 mr-2" />
                          Regenerate
                        </Button>
                        <Button
                          variant="gold"
                          size="default"
                          className="flex-1 text-base font-bold text-[#A31D45] h-11"
                          onClick={handleSaveToProfile}
                          disabled={savingToProfile}
                        >
                          <User className="w-4 h-4 mr-2" />
                          {savingToProfile ? 'Saving…' : 'Save to Profile'}
                        </Button>
                        <Button variant="outline" size="default" className="text-base font-semibold text-[#A31D45] border-white/30 h-11" asChild>
                          <a href={tryOnResult.imageDataUrl} download="stichmate-tryon.png" className="flex items-center">
                            <Download className="w-4 h-4 mr-2" />
                            Download
                          </a>
                        </Button>
                      </div>
                    </motion.div>
                  )}

                  {/* Empty state */}
                  {!isProcessing && !tryOnResult && (
                    <motion.div
                      key="empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex flex-col items-center justify-center h-72 text-center gap-4"
                    >
                      <motion.div
                        animate={{ y: [0, -12, 0], rotateY: [0, 180, 360] }}
                        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                      >
                        <Shirt className="w-16 h-16 text-[#A31D45]/40" />
                      </motion.div>
                      <div>
                        <p className="text-lg font-bold text-[#A31D45]/70">Your try-on image will appear here</p>
                        <p className="text-base text-[#A31D45]/50 mt-2 font-medium">
                          Powered by Gemini 2.5 Flash Image (Nano Banana)
                        </p>
                      </div>
                    </motion.div>
                  )}

                </AnimatePresence>
              </AnimatedCardContent>
            </AnimatedCard>
          </motion.div>

        </div>
      </div>

      {/* Zoom viewer — same pattern as Design Studio preview */}
      <AnimatePresence>
        {zoomViewerOpen && tryOnResult?.imageDataUrl && (() => {
          const scaledW =
            previewBaseSize.w > 0 ? Math.round(previewBaseSize.w * zoomScale) : 0;
          const scaledH =
            previewBaseSize.h > 0 ? Math.round(previewBaseSize.h * zoomScale) : 0;
          const canvasW = scaledW > 0 ? Math.max(scaledW, zoomViewport.w) : zoomViewport.w;
          const canvasH = scaledH > 0 ? Math.max(scaledH, zoomViewport.h) : zoomViewport.h;
          const offsetX = scaledW > 0 ? (canvasW - scaledW) / 2 : 0;
          const offsetY = scaledH > 0 ? (canvasH - scaledH) / 2 : 0;

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[90] bg-black/85 backdrop-blur-md p-2 sm:p-3"
              onClick={closeZoomViewer}
            >
              <div className="relative w-full h-full min-h-0" onClick={(e) => e.stopPropagation()}>
                <div className="absolute top-3 right-3 z-10 flex gap-2">
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    onClick={() => adjustZoom(-0.2)}
                    className="border-white/40 bg-black/50 text-white hover:bg-white/20 h-10 w-10"
                  >
                    <ZoomOut className="w-5 h-5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    onClick={() => adjustZoom(0.2)}
                    className="border-white/40 bg-black/50 text-white hover:bg-white/20 h-10 w-10"
                  >
                    <ZoomIn className="w-5 h-5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    onClick={closeZoomViewer}
                    className="border-white/40 bg-black/50 text-white hover:bg-white/20 h-10 w-10"
                  >
                    <X className="w-5 h-5" />
                  </Button>
                </div>

                <div
                  ref={zoomScrollRef}
                  className="h-[96vh] w-[98vw] max-w-[1800px] mx-auto overflow-auto rounded-2xl border border-white/25 bg-black/40"
                >
                  <div
                    className="relative"
                    style={
                      scaledW > 0 && scaledH > 0
                        ? { width: canvasW, height: canvasH, minWidth: '100%', minHeight: '100%' }
                        : { minWidth: '100%', minHeight: '100%' }
                    }
                  >
                    <img
                      src={tryOnResult.imageDataUrl}
                      alt="Zoomed virtual try-on"
                      onLoad={handleZoomPreviewLoad}
                      draggable={false}
                      style={
                        scaledW > 0
                          ? {
                              position: 'absolute',
                              left: offsetX,
                              top: offsetY,
                              width: scaledW,
                              height: scaledH,
                            }
                          : {
                              display: 'block',
                              margin: '0 auto',
                              maxHeight: '92vh',
                              maxWidth: '100%',
                              width: 'auto',
                              height: 'auto',
                            }
                      }
                      className="object-contain select-none"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
};

export default VirtualTryOn;
