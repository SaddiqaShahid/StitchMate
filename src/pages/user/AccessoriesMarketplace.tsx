import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  Search,
  ShoppingCart,
  Plus,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Hand,
  Paintbrush,
  SquareDashedMousePointer,
  Sparkles,
  ImageIcon,
  Wand2,
  Eye,
  EyeOff,
  Trash2,
  Layers,
  SlidersHorizontal,
  PanelRightClose,
  PanelRightOpen,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { useTranslation } from '@/hooks/useTranslation';
import { useDesign } from '@/contexts/DesignContext';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { runAccessoryOverlayLlm } from '@/lib/studioApi';

type CanvasTool = 'hand' | 'brush' | 'select';
type AddMode = 'quick' | 'reference';

interface CatalogItem {
  id: number;
  name: string;
  price: number;
  rating: number;
  category: string;
  imageUrl: string;
}

interface PlacedLayer {
  uid: string;
  catalogId: number;
  name: string;
  imageUrl: string;
  xPct: number;
  yPct: number;
  size: number;
  rotation: number;
  opacity: number;
  visible: boolean;
}

interface MaskBounds {
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
}

const DRAWER_TABS = [
  { id: 'lace', label: 'Laces' },
  { id: 'beads', label: 'Beads' },
  { id: 'buttons', label: 'Buttons' },
  { id: 'patches', label: 'Patches' },
] as const;

const TOAST_LLM_ID = 'accessory-overlay-llm';

function randomUid(): string {
  return `layer-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

const AccessoriesMarketplace: React.FC = () => {
  const t = useTranslation();
  const { selectedDesign, addAccessory } = useDesign();

  const [cart, setCart] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [highlightedCatalogId, setHighlightedCatalogId] = useState<number | null>(null);
  const [addMode, setAddMode] = useState<AddMode>('quick');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<string>('lace');

  const [canvasTool, setCanvasTool] = useState<CanvasTool>('brush');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [maskBounds, setMaskBounds] = useState<MaskBounds | null>(null);

  const [layers, setLayers] = useState<PlacedLayer[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);

  const [refAccessoryUrl, setRefAccessoryUrl] = useState<string | null>(null);
  const [refDressUrl, setRefDressUrl] = useState<string | null>(null);
  /** Composited dress + accessory from Gemini (canvas preview). */
  const [aiCanvasUrl, setAiCanvasUrl] = useState<string | null>(null);
  /** When true and aiCanvasUrl is set, main canvas shows the AI output instead of the original dress. */
  const [showAiPreview, setShowAiPreview] = useState(false);
  const [overlayGenerating, setOverlayGenerating] = useState(false);

  const imgRef = useRef<HTMLImageElement>(null);
  const brushCanvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const isDrawing = useRef(false);
  const selectStart = useRef<{ x: number; y: number } | null>(null);
  const [selectRect, setSelectRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const pointerDownScreen = useRef<{ x: number; y: number } | null>(null);
  const paintHappened = useRef(false);
  const panDrag = useRef<{ px: number; py: number; sx: number; sy: number } | null>(null);
  const layerDrag = useRef<{ uid: string; ox: number; oy: number; sx: number; sy: number } | null>(null);

  const dressSrc = selectedDesign?.image || '/images/shalwarkamez.jpg';
  const canvasDressSrc = showAiPreview && aiCanvasUrl ? aiCanvasUrl : dressSrc;
  const aiViewActive = showAiPreview && !!aiCanvasUrl;

  const accessories: CatalogItem[] = useMemo(
    () => [
      { id: 1, name: 'Brown Button', price: 250, rating: 4.8, category: 'buttons', imageUrl: '/images/a.jpg' },
      { id: 2, name: 'Vintage Button', price: 180, rating: 4.5, category: 'buttons', imageUrl: '/images/b.jpg' },
      { id: 3, name: 'Floral Embroidery', price: 450, rating: 4.9, category: 'embroidery', imageUrl: '/images/c.jpeg' },
      { id: 4, name: 'Heritage Motif', price: 280, rating: 4.8, category: 'embroidery', imageUrl: '/images/d.jpeg' },
      { id: 5, name: 'Crystal Blue Sequin', price: 350, rating: 4.7, category: 'sequins', imageUrl: '/images/e.jpeg' },
      { id: 6, name: 'Crystal Pink Sequin', price: 400, rating: 4.7, category: 'sequins', imageUrl: '/images/g.jpeg' },
      { id: 7, name: 'Gold Lace', price: 550, rating: 4.9, category: 'lace', imageUrl: '/images/m.jpg' },
      { id: 8, name: 'White Lace', price: 500, rating: 4.8, category: 'lace', imageUrl: '/images/h.jpeg' },
      { id: 9, name: 'Rose Pink Bead', price: 320, rating: 4.6, category: 'beads', imageUrl: '/images/i.JPG' },
      { id: 10, name: 'Pearl Bead', price: 360, rating: 4.7, category: 'beads', imageUrl: '/images/j.JPG' },
      { id: 11, name: 'Phulkari Patch', price: 420, rating: 4.9, category: 'patches', imageUrl: '/images/c.jpeg' },
      { id: 12, name: 'Mirror Work Patch', price: 480, rating: 4.8, category: 'patches', imageUrl: '/images/e.jpeg' },
    ],
    []
  );

  const categories = [
    { id: 'all', label: t('all') },
    { id: 'lace', label: t('lace') },
    { id: 'beads', label: t('beads') },
    { id: 'buttons', label: t('buttons') },
    { id: 'patches', label: 'Patches' },
    { id: 'embroidery', label: t('embroidery') },
    { id: 'sequins', label: t('sequins') },
  ];

  const filteredAccessories = useMemo(() => {
    let list =
      selectedCategory === 'all' ? accessories : accessories.filter((a) => a.category === selectedCategory);
    const q = searchQuery.trim().toLowerCase();
    if (q) list = list.filter((a) => a.name.toLowerCase().includes(q));
    return list;
  }, [accessories, selectedCategory, searchQuery]);

  const drawerItems = useMemo(
    () => accessories.filter((a) => a.category === drawerTab),
    [accessories, drawerTab]
  );

  const selectedLayer = layers.find((l) => l.uid === selectedLayerId) ?? null;

  const syncBrushCanvasSize = useCallback(() => {
    const img = imgRef.current;
    const canvas = brushCanvasRef.current;
    if (!img || !canvas) return;
    const w = img.clientWidth;
    const h = img.clientHeight;
    if (w === 0 || h === 0) return;
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }, []);

  useEffect(() => {
    syncBrushCanvasSize();
    const ro = new ResizeObserver(() => syncBrushCanvasSize());
    if (imgRef.current) ro.observe(imgRef.current);
    return () => ro.disconnect();
  }, [dressSrc, syncBrushCanvasSize]);

  const expandMaskFromPoint = useCallback((px: number, py: number, radius: number) => {
    const img = imgRef.current;
    if (!img || img.clientWidth === 0) return;
    const nx = (px / img.clientWidth) * 100;
    const ny = (py / img.clientHeight) * 100;
    const nr = (radius / img.clientWidth) * 100;
    setMaskBounds((prev) => {
      if (!prev) {
        return {
          leftPct: Math.max(0, nx - nr),
          topPct: Math.max(0, ny - nr),
          widthPct: Math.min(100, nx + nr) - Math.max(0, nx - nr),
          heightPct: Math.min(100, ny + nr) - Math.max(0, ny - nr),
        };
      }
      const left = Math.min(prev.leftPct, nx - nr);
      const top = Math.min(prev.topPct, ny - nr);
      const right = Math.max(prev.leftPct + prev.widthPct, nx + nr);
      const bottom = Math.max(prev.topPct + prev.heightPct, ny + nr);
      return {
        leftPct: Math.max(0, left),
        topPct: Math.max(0, top),
        widthPct: Math.min(100, right) - Math.max(0, left),
        heightPct: Math.min(100, bottom) - Math.max(0, top),
      };
    });
  }, []);

  const placementCenter = useCallback((): { xPct: number; yPct: number } => {
    if (maskBounds && maskBounds.widthPct > 0.5 && maskBounds.heightPct > 0.5) {
      return {
        xPct: maskBounds.leftPct + maskBounds.widthPct / 2,
        yPct: maskBounds.topPct + maskBounds.heightPct / 2,
      };
    }
    return { xPct: 50, yPct: 28 };
  }, [maskBounds]);

  const placeAccessory = useCallback(
    (item: CatalogItem) => {
      const { xPct, yPct } = placementCenter();
      const uid = randomUid();
      const layer: PlacedLayer = {
        uid,
        catalogId: item.id,
        name: item.name,
        imageUrl: item.imageUrl,
        xPct,
        yPct,
        size: 22,
        rotation: 0,
        opacity: 1,
        visible: true,
      };
      setLayers((prev) => [...prev, layer]);
      setSelectedLayerId(uid);
      addAccessory({
        id: item.id,
        name: item.name,
        price: item.price,
        category: item.category,
        image: item.imageUrl,
      });
      toast.success(`${item.name} placed on your dress`);
    },
    [addAccessory, placementCenter]
  );

  /** Quick Add / gallery: accessory image + current dress → Gemini → composited canvas preview. */
  const runCatalogThroughLlm = useCallback(
    async (item: CatalogItem, options?: { closeDrawer?: boolean }) => {
      if (options?.closeDrawer) setQuickAddOpen(false);
      setOverlayGenerating(true);
      toast.loading('Sending to AI — compositing on your dress…', { id: TOAST_LLM_ID });
      try {
        const result = await runAccessoryOverlayLlm({
          userDressImage: dressSrc,
          accessoryImage: item.imageUrl,
          mode: 'quick_add',
        });
        setAiCanvasUrl(result.imageDataUrl);
        setShowAiPreview(true);
        addAccessory({
          id: item.id,
          name: item.name,
          price: item.price,
          category: item.category,
          image: item.imageUrl,
        });
        toast.success('AI preview is on the canvas — use Original / AI to compare.', { id: TOAST_LLM_ID });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'AI overlay failed', { id: TOAST_LLM_ID });
        placeAccessory(item);
      } finally {
        setOverlayGenerating(false);
      }
    },
    [dressSrc, addAccessory, placeAccessory]
  );

  const toggleCart = (id: number) => {
    setCart((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const clearMask = () => {
    setMaskBounds(null);
    const c = brushCanvasRef.current;
    if (c) {
      const ctx = c.getContext('2d');
      ctx?.clearRect(0, 0, c.width, c.height);
    }
    setSelectRect(null);
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = -e.deltaY * 0.0015;
    setZoom((z) => Math.min(2.4, Math.max(0.55, z + delta)));
  };

  const getImageLocal = (clientX: number, clientY: number) => {
    const img = imgRef.current;
    if (!img) return null;
    const r = img.getBoundingClientRect();
    return {
      x: clientX - r.left,
      y: clientY - r.top,
      w: r.width,
      h: r.height,
    };
  };

  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (layerDrag.current) return;
    if (aiViewActive && canvasTool !== 'hand') return;
    pointerDownScreen.current = { x: e.clientX, y: e.clientY };
    paintHappened.current = false;

    const local = getImageLocal(e.clientX, e.clientY);
    if (!local || local.x < 0 || local.y < 0 || local.x > local.w || local.y > local.h) {
      if (canvasTool === 'hand') {
        panDrag.current = { px: e.clientX, py: e.clientY, sx: pan.x, sy: pan.y };
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
      }
      return;
    }

    if (canvasTool === 'hand') {
      panDrag.current = { px: e.clientX, py: e.clientY, sx: pan.x, sy: pan.y };
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }

    if (canvasTool === 'brush') {
      isDrawing.current = true;
      const canvas = brushCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(212, 160, 23, 0.35)';
      ctx.beginPath();
      ctx.arc(local.x, local.y, 14, 0, Math.PI * 2);
      ctx.fill();
      expandMaskFromPoint(local.x, local.y, 14);
      paintHappened.current = true;
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }

    if (canvasTool === 'select') {
      selectStart.current = { x: local.x, y: local.y };
      setSelectRect({ x: local.x, y: local.y, w: 0, h: 0 });
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    if (panDrag.current) {
      const d = panDrag.current;
      setPan({
        x: d.sx + (e.clientX - d.px),
        y: d.sy + (e.clientY - d.py),
      });
      return;
    }

    const local = getImageLocal(e.clientX, e.clientY);
    if (!local) return;

    if (canvasTool === 'brush' && isDrawing.current) {
      const canvas = brushCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!ctx || !canvas) return;
      ctx.fillStyle = 'rgba(212, 160, 23, 0.35)';
      ctx.beginPath();
      ctx.arc(local.x, local.y, 12, 0, Math.PI * 2);
      ctx.fill();
      expandMaskFromPoint(local.x, local.y, 12);
      paintHappened.current = true;
      return;
    }

    if (canvasTool === 'select' && selectStart.current) {
      const s = selectStart.current;
      const w = local.x - s.x;
      const h = local.y - s.y;
      setSelectRect({
        x: w >= 0 ? s.x : s.x + w,
        y: h >= 0 ? s.y : s.y + h,
        w: Math.abs(w),
        h: Math.abs(h),
      });
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent) => {
    panDrag.current = null;
    isDrawing.current = false;
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }

    if (canvasTool === 'select' && selectStart.current && imgRef.current) {
      const endLocal = getImageLocal(e.clientX, e.clientY);
      const img = imgRef.current;
      const iw = img.clientWidth;
      const ih = img.clientHeight;
      if (endLocal && iw > 0 && ih > 0) {
        const s = selectStart.current;
        const w = endLocal.x - s.x;
        const h = endLocal.y - s.y;
        const rx = w >= 0 ? s.x : s.x + w;
        const ry = h >= 0 ? s.y : s.y + h;
        const rw = Math.abs(w);
        const rh = Math.abs(h);
        if (rw > 4 && rh > 4) {
          setMaskBounds({
            leftPct: (rx / iw) * 100,
            topPct: (ry / ih) * 100,
            widthPct: (rw / iw) * 100,
            heightPct: (rh / ih) * 100,
          });
        }
      }
    }
    selectStart.current = null;
    setSelectRect(null);

    const start = pointerDownScreen.current;
    pointerDownScreen.current = null;
    const travel =
      start !== null ? Math.hypot(e.clientX - start.x, e.clientY - start.y) : 999;
    if (highlightedCatalogId !== null && !paintHappened.current && travel < 16) {
      const item = accessories.find((a) => a.id === highlightedCatalogId);
      if (item) {
        placeAccessory(item);
        setHighlightedCatalogId(null);
      }
    }
  };

  const updateSelectedLayer = (patch: Partial<PlacedLayer>) => {
    if (!selectedLayerId) return;
    setLayers((prev) => prev.map((l) => (l.uid === selectedLayerId ? { ...l, ...patch } : l)));
  };

  const applyReferenceStyle = async () => {
    if (!refAccessoryUrl || !refDressUrl) {
      toast.error('Upload both a reference accessory and a reference dress image.');
      return;
    }
    setOverlayGenerating(true);
    toast.loading('Sending reference images to AI…', { id: TOAST_LLM_ID });
    try {
      const result = await runAccessoryOverlayLlm({
        userDressImage: dressSrc,
        accessoryImage: refAccessoryUrl,
        referenceDressImage: refDressUrl,
        mode: 'reference_style',
      });
      setAiCanvasUrl(result.imageDataUrl);
      setShowAiPreview(true);
      toast.success('AI preview ready — use Original / AI to compare.', { id: TOAST_LLM_ID });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'AI overlay failed', { id: TOAST_LLM_ID });
    } finally {
      setOverlayGenerating(false);
    }
  };

  const glassPanel =
    'rounded-2xl border border-white/20 bg-gradient-to-br from-white/[0.12] to-white/[0.04] backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.15)]';

  return (
    <div className="relative min-h-[calc(100vh-6rem)] overflow-hidden rounded-3xl border border-[#D4A017]/25 bg-gradient-to-b from-[#6B0F2D]/90 via-[#5A0A1F] to-[#3D0615] shadow-[0_0_60px_rgba(212,160,23,0.12)]">
      <div className="pointer-events-none absolute inset-0 opacity-40">
        <AnimatedBackground />
      </div>

      <div className="relative z-10 flex flex-col gap-4 p-4 md:p-6 lg:h-[calc(100vh-7rem)] lg:min-h-[560px]">
        {/* Header row */}
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between shrink-0">
          <div>
            <h1 className="font-sans text-2xl md:text-3xl font-bold tracking-tight text-white flex items-center gap-3">
              <span
                className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#D4A017]/50 bg-gradient-to-br from-[#D4A017]/30 to-transparent shadow-[0_0_24px_rgba(212,160,23,0.35)]"
                aria-hidden
              >
                <Sparkles className="h-5 w-5 text-[#FFE8A3]" />
              </span>
              Accessory Overlay
            </h1>
            <p className="mt-1 text-sm font-sans text-[#FFD7E0]/80 max-w-xl">
              Paint a region, pick an accessory (Quick Add or gallery), or upload reference images — inputs are sent to the
              AI image model; the composited dress preview appears on the canvas. Toggle Original / AI to compare.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <ToggleGroup
              type="single"
              value={addMode}
              onValueChange={(v) => {
                if (v === 'quick' || v === 'reference') setAddMode(v);
              }}
              className={cn(glassPanel, 'p-1 gap-0')}
            >
              <ToggleGroupItem
                value="quick"
                className="rounded-xl px-4 py-2 text-xs font-semibold data-[state=on]:bg-gradient-to-r data-[state=on]:from-[#D4A017] data-[state=on]:to-[#E6B31E] data-[state=on]:text-[#5A0A1F] data-[state=on]:shadow-[0_0_20px_rgba(212,160,23,0.5)] text-white/80 border-0"
              >
                Quick Add
              </ToggleGroupItem>
              <ToggleGroupItem
                value="reference"
                className="rounded-xl px-4 py-2 text-xs font-semibold data-[state=on]:bg-gradient-to-r data-[state=on]:from-[#D4A017] data-[state=on]:to-[#E6B31E] data-[state=on]:text-[#5A0A1F] data-[state=on]:shadow-[0_0_20px_rgba(212,160,23,0.5)] text-white/80 border-0"
              >
                Reference Style
              </ToggleGroupItem>
            </ToggleGroup>

            <Button
              variant="gold"
              className="relative rounded-xl bg-gradient-to-r from-[#D4A017] to-[#E6B31E] text-[#5A0A1F] font-bold shadow-[0_0_24px_rgba(212,160,23,0.45)] hover:scale-[1.02] transition-transform"
            >
              <ShoppingCart className="w-4 h-4 mr-2" />
              {t('cart')}
              {cart.length > 0 && (
                <span className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#A31D45] text-[10px] font-bold text-white shadow-lg animate-pulse">
                  {cart.length}
                </span>
              )}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setRightPanelOpen((o) => !o)}
              className="rounded-xl border border-white/20 text-[#FFE8A3] hover:bg-white/10 shrink-0"
              aria-label={rightPanelOpen ? 'Hide layers panel' : 'Show layers panel'}
            >
              {rightPanelOpen ? <PanelRightClose className="h-5 w-5" /> : <PanelRightOpen className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Reference mode strip */}
        <AnimatePresence>
          {addMode === 'reference' && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className={cn(glassPanel, 'p-4 flex flex-col lg:flex-row lg:items-end gap-4 shrink-0')}
            >
              <div className="flex-1 grid sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-[#FFE8A3]/90 text-xs font-semibold font-sans flex items-center gap-2 mb-2">
                    <ImageIcon className="h-3.5 w-3.5" />
                    Reference accessory
                  </Label>
                  <label className="group flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#D4A017]/40 bg-black/20 px-3 py-3 cursor-pointer hover:border-[#D4A017]/70 hover:shadow-[0_0_20px_rgba(212,160,23,0.15)] transition-all overflow-hidden">
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const r = new FileReader();
                        r.onload = () => setRefAccessoryUrl(r.result as string);
                        r.readAsDataURL(f);
                        e.target.value = '';
                      }}
                    />
                    {refAccessoryUrl ? (
                      <>
                        <img
                          src={refAccessoryUrl}
                          alt="Reference accessory preview"
                          className="max-h-24 w-full object-contain rounded-lg shadow-md ring-1 ring-white/10"
                        />
                        <span className="text-[10px] font-sans text-[#D4A017]/90 group-hover:text-[#FFE8A3]">
                          Tap to replace
                        </span>
                      </>
                    ) : (
                      <div className="flex flex-col items-center gap-2 py-2">
                        <ImageIcon className="h-8 w-8 text-white/35" aria-hidden />
                        <span className="text-xs font-sans text-white/60 text-center px-2">Upload accessory photo</span>
                      </div>
                    )}
                  </label>
                </div>
                <div>
                  <Label className="text-[#FFE8A3]/90 text-xs font-semibold font-sans flex items-center gap-2 mb-2">
                    <ImageIcon className="h-3.5 w-3.5" />
                    Reference dress
                  </Label>
                  <label className="group flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#D4A017]/40 bg-black/20 px-3 py-3 cursor-pointer hover:border-[#D4A017]/70 hover:shadow-[0_0_20px_rgba(212,160,23,0.15)] transition-all overflow-hidden">
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const r = new FileReader();
                        r.onload = () => setRefDressUrl(r.result as string);
                        r.readAsDataURL(f);
                        e.target.value = '';
                      }}
                    />
                    {refDressUrl ? (
                      <>
                        <img
                          src={refDressUrl}
                          alt="Reference dress preview"
                          className="max-h-24 w-full object-contain rounded-lg shadow-md ring-1 ring-white/10"
                        />
                        <span className="text-[10px] font-sans text-[#D4A017]/90 group-hover:text-[#FFE8A3]">
                          Tap to replace
                        </span>
                      </>
                    ) : (
                      <div className="flex flex-col items-center gap-2 py-2">
                        <ImageIcon className="h-8 w-8 text-white/35" aria-hidden />
                        <span className="text-xs font-sans text-white/60 text-center px-2">Upload dress reference</span>
                      </div>
                    )}
                  </label>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <Button
                  type="button"
                  onClick={() => void applyReferenceStyle()}
                  disabled={overlayGenerating}
                  className="rounded-xl bg-gradient-to-r from-[#D4A017] to-amber-400 text-[#5A0A1F] font-bold shadow-[0_0_24px_rgba(212,160,23,0.4)] disabled:opacity-60"
                >
                  {overlayGenerating ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Wand2 className="w-4 h-4 mr-2" />
                  )}
                  Apply similar style
                </Button>
                <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-black/20 px-3 py-2">
                  <span className="text-[10px] uppercase tracking-wider text-white/50 font-sans">View</span>
                  <span className="text-xs font-sans text-white/70">Original</span>
                  <Switch
                    checked={showAiPreview}
                    onCheckedChange={setShowAiPreview}
                    disabled={!aiCanvasUrl}
                    className="data-[state=checked]:bg-[#D4A017]"
                  />
                  <span className="text-xs font-sans text-white/70">AI</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-1 min-h-0 gap-4 flex-col lg:flex-row">
          {/* Left — marketplace */}
          <aside
            className={cn(
              glassPanel,
              'flex flex-col w-full lg:w-[300px] xl:w-[320px] shrink-0 lg:max-h-none max-h-[280px] lg:max-h-full overflow-hidden'
            )}
          >
            <div className="p-4 border-b border-white/10">
              <p className="text-xs font-bold uppercase tracking-widest text-[#D4A017]/90 mb-3">Accessory gallery</p>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('searchAccessories')}
                  className="w-full h-10 pl-10 pr-3 rounded-xl bg-black/25 border border-white/15 text-sm text-white placeholder:text-white/40 focus:border-[#D4A017]/60 focus:ring-2 focus:ring-[#D4A017]/20 outline-none transition-all"
                />
              </div>
            </div>
            <div className="px-4 pt-3 pb-2 flex gap-1.5 flex-wrap">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-[11px] font-bold transition-all duration-300',
                    selectedCategory === cat.id
                      ? 'bg-gradient-to-r from-[#D4A017] to-[#E6B31E] text-[#5A0A1F] shadow-[0_0_16px_rgba(212,160,23,0.4)]'
                      : 'bg-white/10 text-white/75 hover:bg-white/15 border border-white/10'
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            <ScrollArea className="flex-1 min-h-0 px-3 pb-4">
              <div className="grid grid-cols-2 gap-3 pt-1 pr-2">
                {filteredAccessories.map((item, index) => (
                  <motion.button
                    key={item.id}
                    type="button"
                    layout
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.03 }}
                    onClick={() => setHighlightedCatalogId(item.id === highlightedCatalogId ? null : item.id)}
                    className={cn(
                      'text-left rounded-xl border overflow-hidden transition-all duration-300 group',
                      'bg-gradient-to-b from-white/[0.1] to-transparent hover:shadow-[0_0_28px_rgba(212,160,23,0.2)]',
                      highlightedCatalogId === item.id
                        ? 'border-[#D4A017] ring-2 ring-[#D4A017]/50 shadow-[0_0_24px_rgba(212,160,23,0.35)]'
                        : 'border-white/15 hover:border-[#D4A017]/40'
                    )}
                  >
                    <div className="relative h-24 bg-black/20 flex items-center justify-center overflow-hidden">
                      <img src={item.imageUrl} alt="" className="max-h-full max-w-full object-contain p-1" />
                      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity bg-gradient-to-t from-[#5A0A1F]/80 to-transparent pointer-events-none" />
                    </div>
                    <div className="p-2.5">
                      <p className="text-[11px] font-semibold text-white line-clamp-2 leading-tight">{item.name}</p>
                      <p className="text-xs font-bold text-[#FFE8A3] mt-1">Rs. {item.price}</p>
                      <div className="mt-2 flex gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 flex-1 text-[10px] font-bold rounded-lg border-[#D4A017]/50 text-[#FFE8A3] hover:bg-[#D4A017]/20"
                          disabled={overlayGenerating}
                          onClick={(e) => {
                            e.stopPropagation();
                            void runCatalogThroughLlm(item);
                          }}
                        >
                          {overlayGenerating ? (
                            <Loader2 className="w-3 h-3 mr-0.5 animate-spin shrink-0" />
                          ) : (
                            <Plus className="w-3 h-3 mr-0.5" />
                          )}
                          Add
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 rounded-lg text-white/60 hover:text-white"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCart(item.id);
                          }}
                        >
                          <ShoppingCart className={cn('w-3.5 h-3.5', cart.includes(item.id) && 'text-[#D4A017]')} />
                        </Button>
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>
            </ScrollArea>
            {highlightedCatalogId !== null && (
              <p className="px-4 pb-3 text-[10px] text-[#FFE8A3]/80 text-center">
                Tap the dress canvas to place the selected accessory.
              </p>
            )}
          </aside>

          {/* Center — canvas workspace */}
          <main className="flex-1 flex flex-col min-w-0 min-h-0 gap-3">
            <div
              className={cn(
                glassPanel,
                'flex flex-wrap items-center gap-2 px-3 py-2.5 shrink-0 justify-between'
              )}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] uppercase tracking-wider text-white/45 mr-1">Tools</span>
                {(
                  [
                    { id: 'brush' as const, icon: Paintbrush, label: 'Mask brush' },
                    { id: 'select' as const, icon: SquareDashedMousePointer, label: 'Select area' },
                    { id: 'hand' as const, icon: Hand, label: 'Pan' },
                  ] as const
                ).map((tool) => (
                  <Button
                    key={tool.id}
                    type="button"
                    size="sm"
                    variant={canvasTool === tool.id ? 'default' : 'ghost'}
                    onClick={() => setCanvasTool(tool.id)}
                    title={tool.label}
                    disabled={aiViewActive && tool.id !== 'hand'}
                    className={cn(
                      'h-9 rounded-xl border',
                      canvasTool === tool.id
                        ? 'bg-gradient-to-r from-[#D4A017] to-[#E6B31E] text-[#5A0A1F] border-transparent shadow-[0_0_16px_rgba(212,160,23,0.45)]'
                        : 'border-white/15 text-white/75 hover:bg-white/10 hover:text-white'
                    )}
                  >
                    <tool.icon className="w-4 h-4" />
                  </Button>
                ))}
                <div className="w-px h-6 bg-white/15 mx-1 hidden sm:block" />
                {aiCanvasUrl && (
                  <>
                    <div className="w-px h-6 bg-white/15 mx-1 hidden sm:block" />
                    <span className="text-[10px] uppercase tracking-wider text-white/45 font-sans hidden sm:inline">
                      Preview
                    </span>
                    <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/20 px-2 py-1">
                      <span className="text-[10px] font-sans text-white/65">Original</span>
                      <Switch
                        checked={showAiPreview}
                        onCheckedChange={setShowAiPreview}
                        className="scale-90 data-[state=checked]:bg-[#D4A017]"
                      />
                      <span className="text-[10px] font-sans text-white/65">AI</span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-9 rounded-xl text-[10px] text-[#FFE8A3]/90 hover:bg-white/10"
                      onClick={() => {
                        setAiCanvasUrl(null);
                        setShowAiPreview(false);
                      }}
                    >
                      Clear AI
                    </Button>
                  </>
                )}
                <div className="w-px h-6 bg-white/15 mx-1 hidden sm:block" />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-9 rounded-xl text-white/80 hover:bg-white/10"
                  onClick={() => setZoom((z) => Math.min(2.4, z + 0.12))}
                  title="Zoom in"
                >
                  <ZoomIn className="w-4 h-4" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-9 rounded-xl text-white/80 hover:bg-white/10"
                  onClick={() => setZoom((z) => Math.max(0.55, z - 0.12))}
                  title="Zoom out"
                >
                  <ZoomOut className="w-4 h-4" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-9 rounded-xl text-white/80 hover:bg-white/10"
                  onClick={resetView}
                  title="Reset view"
                >
                  <Maximize2 className="w-4 h-4" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-9 rounded-xl border-white/20 text-xs text-white/80"
                  onClick={clearMask}
                  disabled={aiViewActive}
                >
                  Clear mask
                </Button>
              </div>
              <div className="flex flex-col items-end gap-0.5">
                {aiViewActive && (
                  <span className="text-[9px] font-sans text-[#D4A017]/90 uppercase tracking-wide">AI output</span>
                )}
                <div className="text-[10px] text-white/40 font-mono">Zoom {(zoom * 100).toFixed(0)}%</div>
              </div>
            </div>

            <div
              ref={stageRef}
              className={cn(
                glassPanel,
                'flex-1 min-h-[320px] relative overflow-hidden flex items-center justify-center p-4 md:p-8'
              )}
              onWheel={handleWheel}
            >
              <div
                className="relative transition-transform duration-75 ease-out"
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: 'center center',
                }}
              >
                <div className="relative inline-block rounded-2xl shadow-[0_24px_80px_rgba(0,0,0,0.5),0_0_0_1px_rgba(212,160,23,0.15)]">
                  <img
                    ref={imgRef}
                    src={canvasDressSrc}
                    alt="Dress preview"
                    className="relative z-0 max-h-[min(62vh,560px)] w-auto max-w-full object-contain rounded-2xl select-none pointer-events-none"
                    draggable={false}
                    onLoad={syncBrushCanvasSize}
                  />

                  <div
                    className={cn(
                      'absolute inset-0 z-10 rounded-2xl touch-none',
                      aiViewActive ? 'pointer-events-none cursor-default' : 'cursor-crosshair'
                    )}
                    style={{ cursor: !aiViewActive && canvasTool === 'hand' ? 'grab' : undefined }}
                    onPointerDown={handleStagePointerDown}
                    onPointerMove={handleStagePointerMove}
                    onPointerUp={handleStagePointerUp}
                    onPointerCancel={handleStagePointerUp}
                  >
                    <canvas
                      ref={brushCanvasRef}
                      className="absolute left-0 top-0 pointer-events-none rounded-2xl"
                      aria-hidden
                    />

                    {!aiViewActive && selectRect && selectRect.w > 1 && selectRect.h > 1 && (
                      <div
                        className="absolute border-2 border-dashed border-[#D4A017] bg-[#D4A017]/10 rounded-lg pointer-events-none"
                        style={{
                          left: selectRect.x,
                          top: selectRect.y,
                          width: selectRect.w,
                          height: selectRect.h,
                        }}
                      />
                    )}

                    {!aiViewActive && maskBounds && (
                      <motion.div
                        layoutId="mask-glow"
                        className="absolute pointer-events-none rounded-xl border-2 border-[#FFE8A3]"
                        style={{
                          left: `${maskBounds.leftPct}%`,
                          top: `${maskBounds.topPct}%`,
                          width: `${maskBounds.widthPct}%`,
                          height: `${maskBounds.heightPct}%`,
                          boxShadow:
                            '0 0 20px rgba(212,160,23,0.6), 0 0 40px rgba(255,232,163,0.25), inset 0 0 20px rgba(212,160,23,0.15)',
                        }}
                        animate={{
                          boxShadow: [
                            '0 0 16px rgba(212,160,23,0.5), 0 0 32px rgba(255,232,163,0.2), inset 0 0 16px rgba(212,160,23,0.12)',
                            '0 0 28px rgba(212,160,23,0.75), 0 0 48px rgba(255,232,163,0.35), inset 0 0 24px rgba(212,160,23,0.2)',
                            '0 0 16px rgba(212,160,23,0.5), 0 0 32px rgba(255,232,163,0.2), inset 0 0 16px rgba(212,160,23,0.12)',
                          ],
                        }}
                        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                      />
                    )}

                    {!aiViewActive &&
                      layers.map((layer) => (
                      <motion.div
                        key={layer.uid}
                        role="presentation"
                        className={cn(
                          'absolute z-20 -translate-x-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing',
                          !layer.visible && 'opacity-0 pointer-events-none'
                        )}
                        style={{
                          left: `${layer.xPct}%`,
                          top: `${layer.yPct}%`,
                          width: `${layer.size}%`,
                          opacity: layer.opacity,
                          rotate: `${layer.rotation}deg`,
                        }}
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: layer.visible ? layer.opacity : 0 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedLayerId(layer.uid);
                          const img = imgRef.current;
                          if (!img) return;
                          const r = img.getBoundingClientRect();
                          layerDrag.current = {
                            uid: layer.uid,
                            ox: layer.xPct,
                            oy: layer.yPct,
                            sx: e.clientX,
                            sy: e.clientY,
                          };
                          const onMove = (ev: PointerEvent) => {
                            const d = layerDrag.current;
                            if (!d || d.uid !== layer.uid) return;
                            const dx = ((ev.clientX - d.sx) / r.width) * 100;
                            const dy = ((ev.clientY - d.sy) / r.height) * 100;
                            setLayers((prev) =>
                              prev.map((l) =>
                                l.uid === layer.uid ? { ...l, xPct: d.ox + dx, yPct: d.oy + dy } : l
                              )
                            );
                          };
                          const onUp = () => {
                            layerDrag.current = null;
                            window.removeEventListener('pointermove', onMove);
                            window.removeEventListener('pointerup', onUp);
                          };
                          window.addEventListener('pointermove', onMove);
                          window.addEventListener('pointerup', onUp);
                        }}
                      >
                        <div
                          className={cn(
                            'rounded-xl p-1 transition-shadow duration-300',
                            selectedLayerId === layer.uid
                              ? 'ring-2 ring-[#FFE8A3] shadow-[0_0_24px_rgba(212,160,23,0.55)]'
                              : 'ring-1 ring-white/20 hover:shadow-[0_0_20px_rgba(212,160,23,0.25)]'
                          )}
                        >
                          <img src={layer.imageUrl} alt="" className="w-full h-auto object-contain drop-shadow-lg" draggable={false} />
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>

              {addMode === 'quick' && (
                <Button
                  type="button"
                  size="lg"
                  onClick={() => setQuickAddOpen(true)}
                  disabled={overlayGenerating}
                  className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 h-14 w-14 rounded-2xl p-0 border-2 border-[#FFE8A3]/60 bg-gradient-to-br from-[#D4A017] to-[#A31D45] text-white shadow-[0_8px_32px_rgba(212,160,23,0.5),0_0_0_4px_rgba(212,160,23,0.15)] hover:scale-105 hover:shadow-[0_12px_40px_rgba(212,160,23,0.6)] transition-all disabled:opacity-50"
                  aria-label="Open quick add accessories"
                >
                  {overlayGenerating ? (
                    <Loader2 className="h-7 w-7 animate-spin" />
                  ) : (
                    <Plus className="h-7 w-7" strokeWidth={2.5} />
                  )}
                </Button>
              )}
            </div>
          </main>

          {/* Right — layers & properties */}
          <aside
            className={cn(
              glassPanel,
              'flex-col w-full xl:w-[300px] shrink-0 overflow-hidden',
              rightPanelOpen ? 'flex' : 'hidden'
            )}
          >
            <div className="p-4 border-b border-white/10 space-y-1">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#D4A017]" />
                <span className="text-sm font-bold font-sans text-white">Layers</span>
              </div>
              {aiViewActive && (
                <p className="text-[10px] font-sans text-[#D4A017]/90 leading-snug">
                  Showing AI composited preview — switch to Original to edit mask and manual layers.
                </p>
              )}
            </div>
            <ScrollArea className="flex-1 max-h-48 xl:max-h-none min-h-[120px]">
              <ul className="p-2 space-y-1.5">
                {layers.length === 0 && (
                  <li className="text-xs text-white/45 px-3 py-6 text-center">No accessories yet — add from the gallery or +</li>
                )}
                {layers.map((layer) => (
                  <li
                    key={layer.uid}
                    className={cn(
                      'flex items-center gap-2 rounded-xl px-2 py-2 border transition-all cursor-pointer',
                      selectedLayerId === layer.uid
                        ? 'bg-[#D4A017]/15 border-[#D4A017]/50 shadow-[0_0_16px_rgba(212,160,23,0.15)]'
                        : 'border-transparent hover:bg-white/5'
                    )}
                    onClick={() => setSelectedLayerId(layer.uid)}
                  >
                    <img src={layer.imageUrl} alt="" className="w-9 h-9 rounded-lg object-contain bg-black/20" />
                    <span className="flex-1 text-xs font-medium text-white/90 truncate">{layer.name}</span>
                    <button
                      type="button"
                      className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLayers((prev) => prev.map((l) => (l.uid === layer.uid ? { ...l, visible: !l.visible } : l)));
                      }}
                      aria-label={layer.visible ? 'Hide layer' : 'Show layer'}
                    >
                      {layer.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      className="p-1.5 rounded-lg text-white/50 hover:text-red-300 hover:bg-red-500/10"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLayers((prev) => prev.filter((l) => l.uid !== layer.uid));
                        if (selectedLayerId === layer.uid) setSelectedLayerId(null);
                      }}
                      aria-label="Delete layer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </ScrollArea>

            <div className="p-4 border-t border-white/10 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <SlidersHorizontal className="w-4 h-4 text-[#D4A017]" />
                Properties
              </div>
              {selectedLayer ? (
                <div className="space-y-4">
                  <div>
                    <Label className="text-[10px] uppercase tracking-wider text-white/50">Size</Label>
                    <Slider
                      value={[selectedLayer.size]}
                      min={8}
                      max={44}
                      step={1}
                      onValueChange={([v]) => updateSelectedLayer({ size: v })}
                      className="mt-2 [&_[role=slider]]:bg-[#D4A017]"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] uppercase tracking-wider text-white/50">Rotation</Label>
                    <Slider
                      value={[selectedLayer.rotation]}
                      min={-180}
                      max={180}
                      step={1}
                      onValueChange={([v]) => updateSelectedLayer({ rotation: v })}
                      className="mt-2 [&_[role=slider]]:bg-[#D4A017]"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] uppercase tracking-wider text-white/50">Opacity</Label>
                    <Slider
                      value={[selectedLayer.opacity * 100]}
                      min={10}
                      max={100}
                      step={1}
                      onValueChange={([v]) => updateSelectedLayer({ opacity: v / 100 })}
                      className="mt-2 [&_[role=slider]]:bg-[#D4A017]"
                    />
                  </div>
                </div>
              ) : (
                <p className="text-xs text-white/45">Select a layer to adjust size, rotation, and opacity.</p>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Quick Add bottom drawer */}
      <Sheet open={quickAddOpen} onOpenChange={setQuickAddOpen}>
        <SheetContent
          side="bottom"
          className={cn(
            'max-h-[85vh] rounded-t-3xl border-t border-[#D4A017]/40',
            'bg-gradient-to-b from-[#5A0A1F]/98 to-[#3D0615]/98 backdrop-blur-2xl text-white',
            '[&>button]:text-white [&>button]:hover:bg-white/10'
          )}
        >
          <SheetHeader className="text-left space-y-1 pb-2">
            <SheetTitle className="text-[#FFE8A3] font-sans text-xl font-bold">Quick add</SheetTitle>
            <SheetDescription className="text-white/60 text-sm font-sans">
              Pick an item — your dress and the accessory are sent to the AI; the composited preview replaces the canvas
              (toggle Original / AI in the toolbar).
            </SheetDescription>
          </SheetHeader>

          <div className="flex gap-2 overflow-x-auto pb-4 pt-2 scrollbar-thin">
            {DRAWER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDrawerTab(tab.id)}
                className={cn(
                  'px-5 py-2.5 rounded-full text-sm font-bold whitespace-nowrap transition-all',
                  drawerTab === tab.id
                    ? 'bg-gradient-to-r from-[#D4A017] to-[#E6B31E] text-[#5A0A1F] shadow-[0_0_20px_rgba(212,160,23,0.45)]'
                    : 'bg-white/10 text-white/80 hover:bg-white/15 border border-white/10'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <ScrollArea className="h-[min(50vh,420px)] pr-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 pb-8">
              {drawerItems.map((item) => (
                <motion.button
                  key={item.id}
                  type="button"
                  layout
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  disabled={overlayGenerating}
                  onClick={() => void runCatalogThroughLlm(item, { closeDrawer: true })}
                  className={cn(
                    'rounded-2xl border border-white/15 bg-white/5 p-3 text-left',
                    'hover:border-[#D4A017]/50 hover:shadow-[0_0_28px_rgba(212,160,23,0.25)] transition-all'
                  )}
                >
                  <div className="aspect-square rounded-xl bg-black/25 flex items-center justify-center mb-2 overflow-hidden">
                    <img src={item.imageUrl} alt="" className="max-h-full max-w-full object-contain" />
                  </div>
                  <p className="text-xs font-semibold text-white line-clamp-2">{item.name}</p>
                  <p className="text-xs text-[#FFE8A3] font-bold mt-1">Rs. {item.price}</p>
                </motion.button>
              ))}
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default AccessoriesMarketplace;
