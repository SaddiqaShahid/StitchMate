import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Image as ImageIcon,
  ArrowRight,
  Palette,
  ArrowLeft,
  Loader2,
  Layers,
  X,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { useDesign } from '@/contexts/DesignContext';
import { toast } from 'sonner';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from '@/hooks/useTranslation';
import {
  getAllDesignTemplates,
  getDesignTemplateById,
  getDesignTemplatesByIds,
  getTemplatesByCategory,
  type DesignTemplateCategory,
} from '@/lib/designTemplateLoader';
import { CategoryTabs } from '@/components/design-studio/CategoryTabs';
import { TemplateGrid } from '@/components/design-studio/TemplateGrid';
import { DesignPreviewPanel } from '@/components/design-studio/DesignPreviewPanel';
import { AnalysisPanel } from '@/components/design-studio/AnalysisPanel';
import { studioStyles } from '@/components/design-studio/studioStyles';
import { getUserFabrics, userFabricPieceToSmart } from '@/lib/fabricUploadApi';
import { checkFeasibility } from '@/lib/studioApi';
import {
  saveDesignResult,
  getLatestDesignResult,
  updateDesignResultGeneration,
  type DesignFeasibilityResult,
} from '@/lib/designResultsApi';
import { generateStudioDesign } from '@/lib/design-studio/designGenerationPipeline';
import {
  loadStudioDesignLocal,
  saveStudioDesignLocal,
  uploadStudioDesignImage,
} from '@/lib/design-studio/studioDesignStorage';
import { useAuth } from '@/contexts/AuthContext';
import { useWorkflow } from '@/contexts/WorkflowContext';
import WorkflowProgressBar from '@/components/workflow/WorkflowProgressBar';
import { useProject } from '@/contexts/ProjectContext';

type SelectionRect = { x: number; y: number; width: number; height: number };

const FabricToDesignStudio: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const t = useTranslation();
  const { user } = useAuth();
  const { markStepComplete } = useWorkflow();

  useEffect(() => {
    const id = location.hash.replace(/^#/, '');
    if (!id || location.pathname !== '/dashboard/studio') return;
    requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, [location.pathname, location.hash]);
  const [loadingFabrics, setLoadingFabrics] = useState(true);
  const [designPrompt, setDesignPrompt] = useState('');
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [referencePreview, setReferencePreview] = useState<string | null>(null);
  const [selectedBuiltinIds, setSelectedBuiltinIds] = useState<Set<string>>(new Set());
  const [selectedNeckline, setSelectedNeckline] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [savingPhase, setSavingPhase] = useState<'checking' | 'generating' | null>(null);
  const [feasibilityError, setFeasibilityError] = useState<{ reason: string } | null>(null);
  const [feasibilitySuccess, setFeasibilitySuccess] = useState<{ reason: string } | null>(null);
  const [savedResult, setSavedResult] = useState<DesignFeasibilityResult | null>(null);
  const [showingPreviousResult, setShowingPreviousResult] = useState(false);
  const [zoomViewerOpen, setZoomViewerOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editPrompt, setEditPrompt] = useState('');
  const [selectionRect, setSelectionRect] = useState<SelectionRect | null>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionStart, setSelectionStart] = useState<{ x: number; y: number } | null>(null);
  const [activeCategory, setActiveCategory] = useState<DesignTemplateCategory>('dresses');
  const [generatedPreviewImage, setGeneratedPreviewImage] = useState<string | null>(null);

  const referenceInputRef = useRef<HTMLInputElement>(null);
  const editCanvasRef = useRef<HTMLDivElement>(null);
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
    setPreviewBaseSize({ w: 0, h: 0 });
    setZoomScale(1);
    setZoomViewerOpen(true);
  };

  const closeZoomViewer = () => {
    setZoomViewerOpen(false);
    setZoomScale(1);
    setPreviewBaseSize({ w: 0, h: 0 });
  };

  const {
    smartFabricPieces,
    setSmartFabricPieces,
    lastFabricBatchId,
    setLastFabricBatchId,
    setUploadedFabric,
    setDesignPreferenceId,
    uploadMethod,
    setUploadMethod,
    measCardExtractedText,
    setMeasCardExtractedText,
    setLastFeasibilityResult,
    setLastDesignSelections,
    setSelectedDesign,
    setStudioGeneratedDesign,
    fabricGeminiSummary,
  } = useDesign();

  const { saveCurrentVersion } = useProject();

  const effectiveBatchId = useMemo(() => {
    if (lastFabricBatchId) return lastFabricBatchId;
    const fromPiece = smartFabricPieces.find((p) => p.batchId)?.batchId;
    return fromPiece ?? null;
  }, [lastFabricBatchId, smartFabricPieces]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingFabrics(true);
      try {
        const { pieces, latestBatch } = await getUserFabrics();
        if (cancelled) return;
        const smart = pieces.map((p) => userFabricPieceToSmart(p));
        let batchId: string | null = null;
        // Only overwrite context if DB actually returned pieces
        if (smart.length > 0) {
          setSmartFabricPieces(smart);
          batchId = smart[0]?.batchId ?? null;
          setLastFabricBatchId((prev) => prev ?? batchId);
        }

        // Restore upload method + OCR text from the DB batch (survives page refresh)
        if (latestBatch) {
          if (latestBatch.upload_method) setUploadMethod(latestBatch.upload_method);
          if (latestBatch.meas_card_extracted_text !== undefined)
            setMeasCardExtractedText(latestBatch.meas_card_extracted_text);
        }

        // Load previous feasibility result for this batch
        const prev = await getLatestDesignResult(batchId);
        if (!cancelled && prev) {
          setSavedResult(prev);
          setShowingPreviousResult(true);
        }
      } catch (e) {
        if (!cancelled) {
          const msg = e instanceof Error ? e.message : 'Something went wrong';
          toast.error(msg);
        }
      } finally {
        if (!cancelled) setLoadingFabrics(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!savedResult || !user?.id) return;
    const stored = loadStudioDesignLocal(user.id, savedResult.id);
    const previewUrl = stored?.imageUrl ?? savedResult.generated_preview_url ?? null;
    if (!previewUrl) return;

    setGeneratedPreviewImage(previewUrl);
    if (stored) {
      setStudioGeneratedDesign(stored);
    } else if (savedResult.refined_prompt) {
      setStudioGeneratedDesign({
        imageUrl: previewUrl,
        refinedPrompt: savedResult.refined_prompt,
        rawPrompt: savedResult.refined_prompt,
        attributes: savedResult.design_attributes ?? {},
        feasibilityResultId: savedResult.id,
        fabricBatchId: savedResult.fabric_batch_id,
        savedAt: savedResult.created_at,
      });
    }
    setSelectedDesign({
      id: `feasibility-${savedResult.id}`,
      name: savedResult.selected_design_names?.split(',')[0]?.trim() || 'Studio design',
      style: savedResult.selected_design_ids.join(', '),
      neckline: savedResult.neckline || '',
      image: previewUrl,
      accessories: [],
    });
  }, [savedResult?.id, user?.id, setStudioGeneratedDesign, setSelectedDesign]);

  const toggleBuiltin = (id: string) => {
    const template = getDesignTemplateById(id);
    setSelectedBuiltinIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        if (template?.category === 'necklines') setSelectedNeckline('');
      } else {
        next.add(id);
        if (template?.category === 'necklines') setSelectedNeckline(template.labelEn);
      }
      return next;
    });
  };

  const allTemplates = useMemo(() => getAllDesignTemplates(), []);
  const categoryTemplates = useMemo(
    () => getTemplatesByCategory(activeCategory),
    [activeCategory, allTemplates]
  );
  const categoryCounts = useMemo(
    () => ({
      dresses: getTemplatesByCategory('dresses').length,
      sleeves: getTemplatesByCategory('sleeves').length,
      bottoms: getTemplatesByCategory('bottoms').length,
      necklines: getTemplatesByCategory('necklines').length,
    }),
    [allTemplates]
  );

  const handleReferencePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !f.type.startsWith('image/')) {
      toast.error(t('fabricUploadImagesOnly'));
      return;
    }
    setReferencePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(f);
    });
    setReferenceFile(f);
  };

  const clearReference = () => {
    if (referencePreview) URL.revokeObjectURL(referencePreview);
    setReferencePreview(null);
    setReferenceFile(null);
    if (referenceInputRef.current) referenceInputRef.current.value = '';
  };

  const resultPreviewImage = generatedPreviewImage;

  const studioWorkflowStep = useMemo((): 2 | 3 | 4 => {
    if (saving || savingPhase) return 3;
    if (showingPreviousResult && savedResult && resultPreviewImage) return 4;
    if (showingPreviousResult && savedResult) return 3;
    return 2;
  }, [saving, savingPhase, savedResult, showingPreviousResult, resultPreviewImage]);

  const handleDownloadPreview = () => {
    if (!resultPreviewImage) return;
    const link = document.createElement('a');
    link.href = resultPreviewImage;
    link.download = 'stitchmate-design-preview.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  /** Pushes the current studio preview into DesignContext so Accessory Overlay canvas uses it. */
  const handleTryAccessoryOverlay = () => {
    if (!resultPreviewImage) {
      toast.error('Generate a design preview first, then try accessory overlay.');
      return;
    }
    const label =
      savedResult?.selected_design_names?.trim() ||
      (designPrompt.trim() ? designPrompt.trim().slice(0, 48) : 'Your design');
    setSelectedDesign({
      id: savedResult?.id ? `feasibility-${savedResult.id}` : 'studio-preview',
      name: label,
      style: Array.from(selectedBuiltinIds).join(', ') || 'custom',
      neckline: selectedNeckline || '',
      image: resultPreviewImage,
      accessories: [],
    });
    navigate('/dashboard/marketplace');
  };

  const getRelativePoint = (e: React.MouseEvent<HTMLDivElement>) => {
    const bounds = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(e.clientX - bounds.left, bounds.width)),
      y: Math.max(0, Math.min(e.clientY - bounds.top, bounds.height)),
    };
  };

  const handleSelectStart = (e: React.MouseEvent<HTMLDivElement>) => {
    const p = getRelativePoint(e);
    setIsSelecting(true);
    setSelectionStart(p);
    setSelectionRect({ x: p.x, y: p.y, width: 0, height: 0 });
  };

  const handleSelectMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isSelecting || !selectionStart) return;
    const p = getRelativePoint(e);
    const x = Math.min(selectionStart.x, p.x);
    const y = Math.min(selectionStart.y, p.y);
    const width = Math.abs(p.x - selectionStart.x);
    const height = Math.abs(p.y - selectionStart.y);
    setSelectionRect({ x, y, width, height });
  };

  const handleSelectEnd = () => {
    setIsSelecting(false);
    setSelectionStart(null);
  };

  const handleApplyEditPrompt = () => {
    if (!editPrompt.trim()) {
      toast.error('Please enter an edit prompt.');
      return;
    }
    if (!selectionRect || selectionRect.width < 8 || selectionRect.height < 8) {
      toast.error('Please drag to select an image area first.');
      return;
    }
    const editInstruction = `Edit selected area: ${editPrompt.trim()}`;
    setDesignPrompt((prev) => (prev ? `${prev}\n${editInstruction}` : editInstruction));
    toast.success('Edit prompt added. Click "Re-generate" to apply changes.');
    setEditModalOpen(false);
  };

  const handleContinue = async () => {
    if (!effectiveBatchId) {
      toast.error(t('designStudioNoBatch'));
      return;
    }
    const hasPrompt = designPrompt.trim().length > 0;
    if (!hasPrompt && !referenceFile && selectedBuiltinIds.size === 0) {
      toast.error('Please select at least one garment style or describe your design.');
      return;
    }

    setFeasibilityError(null);
    setFeasibilitySuccess(null);
    setSaving(true);
    setSavingPhase('checking');

    try {
      const fabricPayload = smartFabricPieces.map((p) => ({
        label: p.label ?? p.geminiSuggestedLabel ?? null,
        length: p.measurements?.length ?? null,
        width: p.measurements?.width ?? null,
        unit: p.measurements?.unit ?? 'inches',
        notes: p.notes ?? null,
      }));

      const check = await checkFeasibility({
        fabric_pieces: fabricPayload,
        design_description: designPrompt.trim(),
        selected_design_ids: Array.from(selectedBuiltinIds),
        neckline: selectedNeckline || null,
        meas_card_text: measCardExtractedText || null,
      });

      if (check.feasible) {
        setFeasibilitySuccess({ reason: check.reason });
      } else {
        setFeasibilityError({ reason: check.reason });
      }

      // Save to DB regardless of feasibility
      const selectedNames = getDesignTemplatesByIds(Array.from(selectedBuiltinIds))
        .map((d) => d.labelEn)
        .join(', ');

      const saved = await saveDesignResult({
        fabric_batch_id: effectiveBatchId,
        feasible: check.feasible,
        reason: check.reason,
        design_description: designPrompt.trim(),
        selected_design_ids: Array.from(selectedBuiltinIds),
        selected_design_names: selectedNames,
        neckline: selectedNeckline,
        meas_card_text: measCardExtractedText || null,
      });
      if (saved) {
        setSavedResult(saved);
        setShowingPreviousResult(true);
        markStepComplete(2);
        markStepComplete(3);
      }

      if (check.feasible) {
        setSavingPhase('generating');
        setGeneratedPreviewImage(null);
        try {
          const { design, imageDataUrl } = await generateStudioDesign({
            userPrompt: designPrompt.trim(),
            selectedDesignIds: Array.from(selectedBuiltinIds),
            selectedNeckline,
            smartFabricPieces,
            measCardExtractedText,
            fabricGeminiSummary,
            referenceImageDataUrl: referencePreview,
            feasibilityReason: check.reason,
            feasibilityResultId: saved?.id,
            fabricBatchId: effectiveBatchId,
          });

          let persistedUrl = imageDataUrl;
          if (user?.id && saved?.id) {
            const uploaded = await uploadStudioDesignImage(imageDataUrl, user.id, saved.id);
            if (uploaded) persistedUrl = uploaded;
            await updateDesignResultGeneration(saved.id, {
              generated_preview_url: persistedUrl,
              refined_prompt: design.refinedPrompt,
              design_attributes: design.attributes,
            });
            saveStudioDesignLocal(user.id, { ...design, imageUrl: persistedUrl }, saved.id);
          }

          setGeneratedPreviewImage(persistedUrl);
          setStudioGeneratedDesign({ ...design, imageUrl: persistedUrl });
          setSelectedDesign({
            id: saved?.id ? `feasibility-${saved.id}` : 'studio-preview',
            name: selectedNames.split(',')[0]?.trim() || 'Studio design',
            style: Array.from(selectedBuiltinIds).join(', '),
            neckline: selectedNeckline,
            image: persistedUrl,
            accessories: [],
          });
          markStepComplete(4);
          toast.success('Dress design generated in Design Studio.');
        } catch (previewErr) {
          console.warn('[studio] design generation failed:', previewErr);
          toast.message('Feasibility saved. Design generation failed — try Re-generate.');
        }
      } else {
        setGeneratedPreviewImage(null);
        setStudioGeneratedDesign(null);
      }

      setLastFeasibilityResult({ feasible: check.feasible, reason: check.reason });
      setLastDesignSelections({
        prompt: designPrompt.trim(),
        builtinIds: Array.from(selectedBuiltinIds),
        neckline: selectedNeckline,
        measCardText: measCardExtractedText || null,
      });

      try {
        await saveCurrentVersion('design_feasibility');
      } catch {
        /* project tables may not be migrated yet */
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('errorGeneric'));
    } finally {
      setSaving(false);
      setSavingPhase(null);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#8B1538] overflow-hidden">
      <style>{studioStyles}</style>
      <WorkflowProgressBar currentStep={studioWorkflowStep} />
      <AnimatedBackground />

      <div className="relative z-10 max-w-[1600px] mx-auto px-4 md:px-8 py-6 md:py-10 space-y-6">
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
          <div className="flex items-center gap-4 flex-wrap">
            <Button variant="ghost" size="sm" asChild className="gap-2 text-white/90 hover:text-[#D4A017]">
              <Link to="/dashboard">
                <ArrowLeft className="w-4 h-4" />
                {t('backToDashboard')}
              </Link>
            </Button>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-white flex items-center gap-3">
            <motion.div animate={{ rotateY: [0, 360] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}>
              <Palette className="w-8 h-8 text-[#D4A017]" />
            </motion.div>
            {t('fabricToDesignStudio')}
          </h1>
          <p className="text-white/70 max-w-2xl">{t('designStudioSubtitle')}</p>
        </motion.div>

        {/* Fabrics strip — full width */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-white/20 bg-white/10 backdrop-blur-md p-4 md:p-5"
        >
          <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#D4A017]" />
              <h2 className="text-lg font-bold text-white">{t('designStudioYourFabrics')}</h2>
            </div>
            <Button variant="secondary" size="sm" asChild>
              <Link to="/dashboard/fabric-upload">{t('designStudioGoUpload')}</Link>
            </Button>
          </div>
          {loadingFabrics ? (
            <div className="flex items-center gap-2 text-white/80 py-4 justify-center">
              <Loader2 className="w-5 h-5 animate-spin" />
              {t('loading')}
            </div>
          ) : smartFabricPieces.length === 0 ? (
            <p className="text-white/70 text-sm text-center py-3">{t('designStudioNoFabrics')}</p>
          ) : (
            <div className="flex gap-3 overflow-x-auto studio-scrollbar pb-1">
              {smartFabricPieces.map((piece) => (
                <div key={piece.id} className="shrink-0 w-28 rounded-xl overflow-hidden border border-white/25 bg-white/10">
                  <img src={piece.imageUrl} alt="" className="w-full h-24 object-cover" />
                  <p className="text-[10px] font-semibold text-white p-1.5 line-clamp-1">
                    {piece.label || piece.geminiSuggestedLabel || t('fabricUploadLabelPh')}
                  </p>
                </div>
              ))}
            </div>
          )}
          {uploadMethod === 'card' && measCardExtractedText && (
            <pre className="mt-3 text-xs text-white/80 whitespace-pre-wrap font-sans max-h-24 overflow-y-auto studio-scrollbar rounded-lg bg-white/5 p-3 border border-white/10">
              {measCardExtractedText}
            </pre>
          )}
        </motion.section>

        {/* Split layout */}
        <div className="grid lg:grid-cols-2 gap-6 lg:gap-8 items-start">
          {/* LEFT — form & templates (full height — page scrolls, not this column) */}
          <div className="lg:pr-2">
            <motion.section
              id="workflow-design-preference"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="scroll-mt-24 rounded-3xl border border-white/20 bg-white/10 backdrop-blur-xl p-6 md:p-8 shadow-xl space-y-6"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#D4A017]/20 flex items-center justify-center">
                  <span className="text-[#D4A017] font-bold">2</span>
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">{t('describeYourDesign')}</h2>
                  <p className="text-xs text-white/55 mt-0.5">{t('designStudioSelectionHint')}</p>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-white">{t('designDescription')}</Label>
                <Textarea
                  placeholder={`${t('egElegantSalwarKameez')} (optional)`}
                  value={designPrompt}
                  onChange={(e) => setDesignPrompt(e.target.value)}
                  className="min-h-[100px] bg-white/90 border-0"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-white">{t('referenceImageOptional')}</Label>
                <div
                  onClick={() => referenceInputRef.current?.click()}
                  className="border-2 border-dashed border-white/35 rounded-2xl p-5 text-center cursor-pointer hover:border-[#D4A017]/60 transition-all bg-white/5"
                >
                  <input ref={referenceInputRef} type="file" accept="image/*" onChange={handleReferencePick} className="hidden" />
                  {referencePreview ? (
                    <div className="relative inline-block">
                      <img src={referencePreview} alt="" className="w-36 h-36 object-cover mx-auto rounded-xl" />
                      <Button type="button" variant="secondary" size="sm" className="mt-2" onClick={(e) => { e.stopPropagation(); clearReference(); }}>
                        {t('delete')}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-2 text-white/75 py-4">
                      <ImageIcon className="w-5 h-5" />
                      <span>{t('uploadReferenceImage')}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <Label className="text-white text-base">{t('designStudioBuiltinDesigns')}</Label>
                <CategoryTabs active={activeCategory} onChange={setActiveCategory} counts={categoryCounts} />
                <TemplateGrid
                  templates={categoryTemplates}
                  selectedIds={selectedBuiltinIds}
                  onToggle={toggleBuiltin}
                  getLabel={(template) => (template.labelKey ? t(template.labelKey) : template.labelEn)}
                  imageOnly={activeCategory === 'necklines' || activeCategory === 'sleeves'}
                />
              </div>

              <div id="workflow-feasibility" className="scroll-mt-24 pt-2">
                <Button
                  type="button"
                  onClick={() => void handleContinue()}
                  disabled={saving || loadingFabrics || !effectiveBatchId}
                  className="w-full h-14 text-base md:text-lg bg-gradient-to-r from-[#D4A017] to-amber-600 hover:opacity-90 text-[#5A0A1F] font-bold tracking-wide shadow-[0_0_28px_rgba(212,160,23,0.5)] rounded-2xl"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      {savingPhase === 'generating' ? 'Generating preview…' : 'Checking feasibility…'}
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 mr-2" />
                      {t('designStudioSaveRunFeasibility')}
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </>
                  )}
                </Button>
              </div>
            </motion.section>
          </div>

          {/* RIGHT — sticky preview & analysis */}
          <div className="lg:sticky lg:top-6 lg:self-start space-y-0">
            <DesignPreviewPanel
              resultImage={generatedPreviewImage}
              isGenerating={saving}
              designPrompt={designPrompt}
              onZoom={() => generatedPreviewImage && openZoomViewer()}
              onDownload={handleDownloadPreview}
              onRegenerate={() => void handleContinue()}
              onZoomIn={() => {
                if (!zoomViewerOpen) openZoomViewer();
                else adjustZoom(0.2);
              }}
              onZoomOut={() => {
                if (!zoomViewerOpen) openZoomViewer();
                else adjustZoom(-0.2);
              }}
              onFullscreen={() => generatedPreviewImage && openZoomViewer()}
            />
            <AnalysisPanel
              saving={saving}
              savingPhase={savingPhase}
              feasibilityError={feasibilityError}
              savedResult={savedResult}
              showingResult={showingPreviousResult}
              smartFabricPieces={smartFabricPieces}
              onDismissError={() => setFeasibilityError(null)}
              onTryAnother={() => {
                setShowingPreviousResult(false);
                setSavedResult(null);
                setFeasibilityError(null);
                setGeneratedPreviewImage(null);
                setStudioGeneratedDesign(null);
              }}
              onRegenerate={() => void handleContinue()}
              onEdit={() => setEditModalOpen(true)}
              onPostDesign={() => navigate('/dashboard/order-workspace?mode=ai')}
              onTryOn={() => navigate('/dashboard/tryon')}
              onAccessoryOverlay={handleTryAccessoryOverlay}
              onAskAI={() => navigate('/dashboard/chatbot', { state: { fromDesignStudio: true } })}
            />
          </div>
        </div>
      </div>

      {/* Modals — unchanged */}
            <AnimatePresence>
              {editModalOpen && resultPreviewImage && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[95] bg-black/80 backdrop-blur-sm p-4 md:p-8"
                  onClick={() => setEditModalOpen(false)}
                >
                  <motion.div
                    initial={{ scale: 0.96, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.96, opacity: 0 }}
                    className="max-w-5xl mx-auto h-full rounded-2xl border border-white/25 bg-[#5A0A1F]/85 p-4 md:p-6 flex flex-col gap-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-white font-bold text-lg">Select Area &amp; Edit</h3>
                      <Button type="button" variant="ghost" onClick={() => setEditModalOpen(false)} className="text-white/80 hover:text-white">
                        <X className="w-4 h-4" />
                      </Button>
                    </div>

                    <div
                      ref={editCanvasRef}
                      className="relative flex-1 min-h-[260px] rounded-xl overflow-hidden border border-white/25 bg-black/20 cursor-crosshair"
                      onMouseDown={handleSelectStart}
                      onMouseMove={handleSelectMove}
                      onMouseUp={handleSelectEnd}
                      onMouseLeave={handleSelectEnd}
                    >
                      <img
                        src={resultPreviewImage}
                        alt="Edit target"
                        draggable={false}
                        className="w-full h-full object-contain select-none"
                      />
                      {selectionRect && (
                        <div
                          className="absolute border-2 border-[#D4A017] bg-[#D4A017]/20 pointer-events-none"
                          style={{
                            left: selectionRect.x,
                            top: selectionRect.y,
                            width: selectionRect.width,
                            height: selectionRect.height,
                          }}
                        />
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label className="text-white">Edit command prompt</Label>
                      <Textarea
                        value={editPrompt}
                        onChange={(e) => setEditPrompt(e.target.value)}
                        placeholder="e.g. Add golden embroidery on this selected sleeve area and keep fabric texture realistic."
                        className="min-h-[92px] bg-white/90"
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3 justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setSelectionRect(null)}
                        className="border-white/35 bg-white/10 text-white hover:bg-white/20"
                      >
                        Clear Selection
                      </Button>
                      <Button
                        type="button"
                        onClick={handleApplyEditPrompt}
                        className="bg-gradient-to-r from-[#D4A017] to-amber-500 hover:opacity-90 text-[#5A0A1F] font-semibold"
                      >
                        Apply Edit Prompt
                      </Button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {zoomViewerOpen && resultPreviewImage && (() => {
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
                  <div
                    className="relative w-full h-full min-h-0"
                    onClick={(e) => e.stopPropagation()}
                  >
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
                          src={resultPreviewImage}
                          alt="Zoomed dress design preview"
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

export default FabricToDesignStudio;
