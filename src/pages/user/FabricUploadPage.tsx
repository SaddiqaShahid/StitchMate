import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { createWorker } from "tesseract.js";
import {
  Upload,
  X,
  ImageIcon,
  Ruler,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  Pencil,
  Trash2,
  RefreshCw,
  ClipboardList,
  ScanLine,
  Plus,
  FolderOpen,
  FolderPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { AnimatedBackground } from "@/components/animations/AnimatedBackground";
import { useDesign } from "@/contexts/DesignContext";
import {
  uploadFabricBatchAndAnalyze,
  type PieceMetaInput,
} from "@/lib/fabricUploadApi";
import { useProject } from "@/contexts/ProjectContext";
import { DesignProjectsSidebar } from "@/components/projects/DesignProjectsSidebar";
import { toast } from "sonner";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";
import { FABRIC_PIECE_LABELS } from "@/constants/fabricPieceLabels";
import { useWorkflow } from "@/contexts/WorkflowContext";
import WorkflowProgressBar from "@/components/workflow/WorkflowProgressBar";

type MeasMode = "none" | "manual" | "card" | "label-only";

type LocalPiece = {
  key: string;
  file: File | null;
  preview: string | null;
  label: string;
  length: string;
  width: string;
  unit: string;
  notes: string;
  saved: boolean;
  measMode: MeasMode;
  measCardFile: File | null;
  measCardPreview: string | null;
};

function newKey() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}


/* ── Garment label selector (Popover + 3-col grid) ── */
interface GarmentLabelSelectorProps {
  value: string;
  onChange: (val: string) => void;
}

const GarmentLabelSelector: React.FC<GarmentLabelSelectorProps> = ({
  value,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState("");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "w-full flex items-center justify-between rounded-md border border-input bg-white/80 px-3 py-2.5 text-sm transition-colors",
            "hover:bg-white focus:outline-none focus:ring-2 focus:ring-[#D4A017]/50 focus:ring-offset-2",
            !value && "text-muted-foreground",
          )}
        >
          <span className="truncate">{value || "Select garment part"}</span>
          <ChevronDown className="w-4 h-4 shrink-0 text-muted-foreground ml-2" />
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="p-3 bg-white border border-[#D4A017]/20 shadow-xl"
        style={{ width: "var(--radix-popover-trigger-width)", minWidth: "280px" }}
      >
        <p className="text-[10px] font-bold text-[#5A0A1F]/50 uppercase tracking-widest mb-2.5">
          Select garment part
        </p>
        <div className="grid grid-cols-3 gap-1.5 max-h-52 overflow-y-auto pr-0.5">
          {FABRIC_PIECE_LABELS.map((lbl) => (
            <button
              key={lbl}
              type="button"
              onClick={() => {
                onChange(lbl);
                setOpen(false);
              }}
              className={cn(
                "text-xs px-2 py-2 rounded-lg text-center border transition-all duration-150 leading-tight",
                value === lbl
                  ? "bg-[#8B1538] text-white border-[#8B1538] font-semibold shadow-sm"
                  : "bg-white border-[#8B1538]/15 text-[#5A0A1F] hover:bg-[#D4A017]/10 hover:border-[#D4A017]/40",
              )}
            >
              {lbl}
            </button>
          ))}
        </div>
        <div className="mt-3 pt-3 border-t border-[#8B1538]/10">
          <p className="text-xs text-[#7D1432]/60 mb-1.5">Or type a custom label</p>
          <div className="flex gap-2">
            <input
              type="text"
              className="flex-1 min-w-0 text-sm rounded-md border border-input bg-white/80 px-3 py-1.5 outline-none focus:ring-2 focus:ring-[#D4A017]/40"
              placeholder="e.g. Waistcoat lining"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && custom.trim()) {
                  onChange(custom.trim());
                  setCustom("");
                  setOpen(false);
                }
              }}
            />
            <Button
              type="button"
              size="sm"
              disabled={!custom.trim()}
              className="bg-[#8B1538] hover:bg-[#A31D45] text-white shrink-0"
              onClick={() => {
                if (custom.trim()) {
                  onChange(custom.trim());
                  setCustom("");
                  setOpen(false);
                }
              }}
            >
              Add
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};

/* ── Main page ── */
const FabricUploadPage: React.FC = () => {
  const t = useTranslation();
  const { markStepComplete, resetWorkflow } = useWorkflow();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const overallInputRef = useRef<HTMLInputElement>(null);
  /* per-piece file inputs — keyed by piece.key */
  const pieceImgRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const pieceMeasCardRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const globalMeasCardInputRef = useRef<HTMLInputElement>(null);

  const [pieces, setPieces] = useState<LocalPiece[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [globalMeasCard, setGlobalMeasCard] = useState<{
    file: File;
    preview: string;
    extractedText: string | null;
    extracting: boolean;
  } | null>(null);
  const [globalMeasMethod, setGlobalMeasMethod] = useState<"none" | "manual" | "card">("none");

  const isValidNum = (v: string) => v === "" || /^\d*\.?\d*$/.test(v);

  const [overallLength, setOverallLength] = useState("");
  const [overallWidth, setOverallWidth] = useState("");
  const [overallUnit, setOverallUnit] = useState("inches");
  const [overallNotes, setOverallNotes] = useState("");
  const [overallFile, setOverallFile] = useState<File | null>(null);
  const [overallPreview, setOverallPreview] = useState<string | null>(null);

  const {
    setSmartFabricPieces,
    setLastFabricBatchId,
    setFabricGeminiSummary,
    setUploadedFabric,
    setUploadMethod,
    setMeasCardExtractedText,
    resetDesignFlow,
    smartFabricPieces,
    lastFabricBatchId,
  } = useDesign();

  const {
    ready: projectsReady,
    projects,
    activeProject,
    latestVersionNumber,
    saving: projectSaving,
    selectProject,
    saveCurrentVersion,
    startNewProject,
    renameProject,
    duplicateProject,
    deleteProject,
    refreshProjects,
  } = useProject();

  // ── Project gate (driven by ProjectContext + design state) ────────────────
  type GateState = "checking" | "gate" | "upload";
  const [gateState, setGateState] = useState<GateState>("checking");
  const [showNewProjectConfirm, setShowNewProjectConfirm] = useState(false);
  const [newProjectLoading, setNewProjectLoading] = useState(false);

  useEffect(() => {
    if (!projectsReady) {
      setGateState("checking");
      return;
    }
    if (smartFabricPieces.length > 0 && lastFabricBatchId) {
      setGateState("gate");
    } else {
      setGateState("upload");
    }
  }, [projectsReady, smartFabricPieces.length, lastFabricBatchId, activeProject?.id]);

  const handleStartNewProject = async () => {
    setNewProjectLoading(true);
    try {
      await startNewProject({ name: `Project ${projects.length + 1}` });
      resetDesignFlow();
      resetWorkflow();
      setShowNewProjectConfirm(false);
      setGateState("upload");
      toast.success("New project started — previous workspace saved as a new version.");
      await refreshProjects();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not start new project");
    } finally {
      setNewProjectLoading(false);
    }
  };
  // ─────────────────────────────────────────────────────────────────────────

  const addFiles = useCallback(
    (fileList: FileList | File[]) => {
      const arr = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
      if (!arr.length) {
        toast.error(t("fabricUploadImagesOnly"));
        return;
      }
      setPieces((prev) => {
        const next = [...prev];
        for (const file of arr) {
          next.push({
            key: newKey(),
            file,
            preview: URL.createObjectURL(file),
            label: "",
            length: "",
            width: "",
            unit: "inches",
            notes: "",
            saved: false,
            measMode: globalMeasCard ? "label-only" : globalMeasMethod === "manual" ? "manual" : globalMeasMethod === "card" ? "label-only" : "none",
            measCardFile: null,
            measCardPreview: null,
          });
        }
        return next;
      });
    },
    [t, globalMeasCard, globalMeasMethod],
  );

  /* Run Tesseract OCR on the measurement card image */
  const runOcr = async (file: File, preview: string) => {
    setGlobalMeasCard({ file, preview, extractedText: null, extracting: true });
    try {
      const worker = await createWorker("eng");
      const { data: { text } } = await worker.recognize(file);
      await worker.terminate();
      const cleaned = text.trim();
      setGlobalMeasCard((prev) =>
        prev ? { ...prev, extractedText: cleaned || "No text found", extracting: false } : prev
      );
    } catch {
      setGlobalMeasCard((prev) =>
        prev ? { ...prev, extractedText: "Could not extract text from image", extracting: false } : prev
      );
    }
  };

  /* Apply global measurement method to all pending (unsaved, none-mode) pieces */
  const applyGlobalMethod = (method: "manual" | "card") => {
    setGlobalMeasMethod(method);
    setPieces((prev) =>
      prev.map((p) => {
        if (!p.saved) {
          if (method === "card") {
            // switching to card: clear manual measurements
            return { ...p, measMode: "label-only", length: "", width: "", unit: "inches" };
          } else {
            // switching to manual: clear any card data
            if (p.measCardPreview) URL.revokeObjectURL(p.measCardPreview);
            return { ...p, measMode: "manual", measCardFile: null, measCardPreview: null };
          }
        }
        return p;
      })
    );
    if (method === "manual") {
      setGlobalMeasCard(null);
    }
  };

  const removePiece = (key: string) => {
    setPieces((prev) => {
      const p = prev.find((x) => x.key === key);
      if (p?.preview) URL.revokeObjectURL(p.preview);
      const next = prev.filter((x) => x.key !== key);
      if (next.length === 0) {
        setGlobalMeasMethod("none");
        setGlobalMeasCard(null);
      }
      return next;
    });
  };

  /* allows updating any field including file/preview */
  const updatePiece = (key: string, patch: Partial<Omit<LocalPiece, "key">>) => {
    setPieces((prev) => prev.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  };

  const swapPieceImage = (key: string, file: File) => {
    setPieces((prev) =>
      prev.map((p) => {
        if (p.key !== key) return p;
        if (p.preview) URL.revokeObjectURL(p.preview);
        return { ...p, file, preview: URL.createObjectURL(file) };
      }),
    );
  };

  const deletePieceImage = (key: string) => {
    setPieces((prev) =>
      prev.map((p) => {
        if (p.key !== key) return p;
        if (p.preview) URL.revokeObjectURL(p.preview);
        return { ...p, file: null, preview: null };
      }),
    );
  };

  const swapPieceMeasCard = (key: string, file: File) => {
    setPieces((prev) =>
      prev.map((p) => {
        if (p.key !== key) return p;
        if (p.measCardPreview) URL.revokeObjectURL(p.measCardPreview);
        return { ...p, measCardFile: file, measCardPreview: URL.createObjectURL(file) };
      }),
    );
  };

  const deletePieceMeasCard = (key: string) => {
    setPieces((prev) =>
      prev.map((p) => {
        if (p.key !== key) return p;
        if (p.measCardPreview) URL.revokeObjectURL(p.measCardPreview);
        return { ...p, measCardFile: null, measCardPreview: null };
      }),
    );
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
  };

  const handleOverallFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !f.type.startsWith("image/")) return;
    setOverallPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(f);
    });
    setOverallFile(f);
  };

  const clearOverallFile = () => {
    if (overallPreview) URL.revokeObjectURL(overallPreview);
    setOverallPreview(null);
    setOverallFile(null);
    if (overallInputRef.current) overallInputRef.current.value = "";
  };

  const handleSubmit = async () => {
    const withFiles = pieces.filter((p) => p.file !== null);
    if (!withFiles.length) {
      toast.error(t("fabricUploadAddOne"));
      return;
    }
    setSubmitting(true);
    try {
      const files = withFiles.map((p) => p.file as File);
      const piecesMeta: PieceMetaInput[] = withFiles.map((p) => ({
        label: p.label,
        length: p.measMode === "manual" ? p.length : "",
        width: p.measMode === "manual" ? p.width : "",
        unit: p.measMode === "manual" ? p.unit : "inches",
        notes: p.notes,
      }));
      const uploadMethod = globalMeasMethod === "card" ? "card" : "manual";
      const { data, smartPieces } = await uploadFabricBatchAndAnalyze({
        files,
        piecesMeta,
        overallMeasurementImage: globalMeasCard?.file ?? overallFile,
        uploadMethod,
        measCardExtractedText: globalMeasCard?.extractedText ?? null,
      });

      setSmartFabricPieces(smartPieces);
      setLastFabricBatchId(data.batch_id);
      setFabricGeminiSummary(data.gemini_summary || null);
      if (smartPieces[0]?.imageUrl) setUploadedFabric(smartPieces[0].imageUrl);

      // Store upload method + OCR text for the Design Studio display
      setUploadMethod(uploadMethod);
      setMeasCardExtractedText(globalMeasCard?.extractedText ?? null);

      if (data.ok) {
        toast.success(t("fabricUploadSuccess"));
      } else {
        toast.warning(t("fabricUploadSavedGeminiIssue"), {
          description: data.gemini_error || t("fabricUploadCheckKey"),
        });
      }

      // Navigate to Design Studio
      markStepComplete(1);
      try {
        await saveCurrentVersion("fabric_upload");
        toast.success("Workspace saved as a new version");
        await refreshProjects();
      } catch {
        /* version save optional if tables missing */
      }
      navigate("/dashboard/studio");
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("fabricUploadFailed");
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#8B1538] overflow-hidden">
      <WorkflowProgressBar currentStep={1} />
      <div className="pointer-events-none absolute inset-0 opacity-50">
        <AnimatedBackground />
      </div>

      <div className="relative z-10 flex flex-col md:flex-row min-h-screen px-4 md:px-6 py-8 gap-4 md:gap-0">
        {projectsReady && (
          <DesignProjectsSidebar
            projects={projects}
            activeProjectId={activeProject?.id ?? null}
            latestVersionNumber={latestVersionNumber}
            saving={projectSaving}
            onSelect={(id) =>
              void selectProject(id).catch((e) => toast.error(e instanceof Error ? e.message : "Failed to switch project"))
            }
            onNewProject={() => setShowNewProjectConfirm(true)}
            onRename={(id, name) => void renameProject(id, name).then(() => toast.success("Renamed")).catch((e) => toast.error(e instanceof Error ? e.message : "Failed"))}
            onDuplicate={(id) =>
              void duplicateProject(id)
                .then(() => {
                  toast.success("Project duplicated");
                  return refreshProjects();
                })
                .catch((e) => toast.error(e instanceof Error ? e.message : "Failed"))
            }
            onDelete={(id) =>
              void deleteProject(id)
                .then(() => {
                  toast.success("Project deleted");
                  return refreshProjects();
                })
                .catch((e) => toast.error(e instanceof Error ? e.message : "Failed"))
            }
            newProjectLoading={newProjectLoading}
          />
        )}

        <div className="flex-1 min-w-0 flex flex-col">
          {gateState === "checking" && (
            <div className="flex flex-1 items-center justify-center py-24">
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="w-10 h-10 animate-spin text-[#D4A017]" />
                <p className="text-white/80 font-medium">Loading projects & workspace…</p>
              </div>
            </div>
          )}

          {gateState === "gate" && (
            <div className="flex flex-1 items-center justify-center py-8">
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-2xl rounded-2xl bg-[#8B1538]/95 border border-[#D4A017]/30 shadow-2xl p-8 space-y-6 backdrop-blur-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <FolderOpen className="w-7 h-7 text-[#D4A017] shrink-0" />
                    <div>
                      <h2 className="text-xl font-bold text-white">Active workspace</h2>
                      <p className="text-sm text-white/60 mt-0.5">
                        {activeProject?.name ?? "Project"} · {smartFabricPieces.length} fabric
                        {smartFabricPieces.length !== 1 ? "s" : ""} ·{" "}
                        {latestVersionNumber !== null ? `v${latestVersionNumber}` : "no versions yet"}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="border-[#D4A017]/50 bg-transparent text-[#FFE8A3] hover:bg-white/10 hover:text-[#FFE8A3]"
                    disabled={projectSaving}
                    onClick={() =>
                      void saveCurrentVersion("manual_save")
                        .then(() => toast.success("New version saved"))
                        .catch((e) => toast.error(e instanceof Error ? e.message : "Save failed"))
                    }
                  >
                    Save version
                  </Button>
                </div>

                <div className="flex gap-2 overflow-x-auto pb-1">
                  {smartFabricPieces.map((p) => (
                    <img
                      key={p.id}
                      src={p.imageUrl}
                      alt={p.label ?? "fabric"}
                      className="w-20 h-20 rounded-xl object-cover shrink-0 border-2 border-white/20"
                    />
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <Button
                    className="flex-1 bg-[#D4A017] hover:bg-[#C49010] text-[#5A0A1F] font-semibold"
                    onClick={() => navigate("/dashboard/studio")}
                  >
                    <FolderOpen className="w-4 h-4 mr-2" />
                    Continue to design studio
                  </Button>
                  <Button
                    variant="outline"
                    className="flex-1 border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
                    onClick={() => setShowNewProjectConfirm(true)}
                  >
                    <FolderPlus className="w-4 h-4 mr-2" />
                    Start new project
                  </Button>
                </div>

                <AnimatePresence>
                  {showNewProjectConfirm && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      className="rounded-xl bg-white/10 border border-white/20 p-5 space-y-4"
                    >
                      <div className="flex items-start gap-3">
                        <AlertCircle className="w-5 h-5 text-[#D4A017] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-white font-semibold text-sm">Start a new project?</p>
                          <p className="text-white/60 text-xs mt-1">
                            Your current workspace will be saved as a new version on this project, then you&apos;ll get a fresh project to upload new fabrics. Nothing is deleted.
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
                          onClick={() => setShowNewProjectConfirm(false)}
                          disabled={newProjectLoading}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          className="flex-1 bg-[#D4A017] hover:bg-[#C49010] text-[#5A0A1F] font-semibold"
                          onClick={() => void handleStartNewProject()}
                          disabled={newProjectLoading}
                        >
                          {newProjectLoading ? (
                            <>
                              <Loader2 className="w-3 h-3 mr-2 animate-spin" />
                              Starting…
                            </>
                          ) : (
                            "Create new project"
                          )}
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </div>
          )}

          {gateState === "upload" && (
      <div className="relative z-10 max-w-6xl mx-auto w-full space-y-8">

        {/* Hidden file input — shared by both drop zones */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = "";
          }}
        />

        {/* Header card — drop zone lives inside when no images yet */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl bg-white/15 backdrop-blur-md border border-white/30 p-6 md:p-8 shadow-xl"
        >
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white flex items-center gap-2">
                <Sparkles className="w-8 h-8 text-[#D4A017]" />
                {t("fabricUploadTitle")}
              </h1>
              <p className="text-white/80 mt-2 max-w-2xl">
                {t("fabricUploadSubtitle")}
              </p>
            </div>
            <Button
              asChild
              variant="outline"
              className="border-white/40 bg-transparent text-white shrink-0 hover:bg-white/10 hover:text-white"
            >
              <Link to="/dashboard/studio" state={{ fromFabricUpload: true }}>
                {t("fabricUploadGoStudio")} <ArrowRight className="w-4 h-4 ml-1" />
              </Link>
            </Button>
          </div>

          {/* Drop zone — only shown inside header when no images uploaded yet */}
          {pieces.length === 0 && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === "Enter" && fileInputRef.current?.click()}
              className={cn(
                "mt-6 rounded-2xl border-2 border-dashed p-10 text-center transition-all cursor-pointer",
                dragOver
                  ? "border-[#D4A017] bg-[#D4A017]/10"
                  : "border-white/30 bg-white/10 hover:border-[#D4A017]/60 hover:bg-[#D4A017]/5",
              )}
            >
              <Upload className="w-12 h-12 mx-auto text-[#D4A017] mb-3" />
              <p className="text-lg font-semibold text-white">
                {t("fabricUploadDropTitle")}
              </p>
              <p className="text-sm text-white/75 mt-1">
                {t("fabricUploadDropHint")}
              </p>
            </motion.div>
          )}
        </motion.div>

        {/* Per-piece cards */}
        <AnimatePresence mode="popLayout">
          {pieces.map((p, index) => (
            <motion.div
              key={p.key}
              layout
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={cn(
                "rounded-2xl backdrop-blur shadow-lg",
                p.saved
                  ? "bg-white/60 backdrop-blur-md border border-[#D4A017]/25 shadow-xl p-4 md:p-5"
                  : "bg-white/70 border border-[#D4A017]/20 p-4 md:p-6",
              )}
            >
              {p.saved ? (
                /* ── Saved summary — same compact layout for all modes ── */
                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  <div className="shrink-0 w-24 h-24 rounded-xl overflow-hidden border border-[#D4A017]/25">
                    {p.preview ? (
                      <img src={p.preview} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-[#f5f5f5] flex items-center justify-center">
                        <ImageIcon className="w-6 h-6 text-[#D4A017]/40" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span className="font-bold text-[#5A0A1F]">
                        {p.label ? `${p.label} saved` : "Fabric saved"}
                      </span>
                      <span className="text-[10px] text-[#7D1432]/50 bg-[#D4A017]/10 rounded-full px-2 py-0.5 font-medium">
                        #{index + 1}
                      </span>
                    </div>
                    {/* Show measurements only for manual mode */}
                    {p.measMode === "manual" && (p.length || p.width) && (
                      <p className="text-sm text-[#7D1432]/70 mt-0.5 flex items-center gap-1">
                        <Ruler className="w-3 h-3 shrink-0" />
                        {[p.length, p.width].filter(Boolean).join(" × ")} {p.unit}
                      </p>
                    )}
                    {p.notes && (
                      <p className="text-xs text-[#7D1432]/60 mt-1 line-clamp-2">{p.notes}</p>
                    )}
                  </div>

                  <div className="flex sm:flex-col gap-2 shrink-0">
                    <Button type="button" size="sm" variant="outline"
                      className="border-[#D4A017]/40 text-[#5A0A1F] hover:bg-[#D4A017]/10"
                      onClick={() => updatePiece(p.key, { saved: false })}>
                      <Pencil className="w-3.5 h-3.5 mr-1.5" /> Edit
                    </Button>
                    <Button type="button" size="sm" variant="outline"
                      className="border-red-300 text-red-600 hover:bg-red-50"
                      onClick={() => removePiece(p.key)}>
                      <Trash2 className="w-3.5 h-3.5 mr-1.5" /> Delete
                    </Button>
                  </div>
                </div>
              ) : (
                /* ── Form state ── */
                <div className="flex flex-col md:flex-row gap-5">

                  {/* ── Left: fabric image + change/delete ── */}
                  <div className="shrink-0 mx-auto md:mx-0">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      ref={(el) => { pieceImgRefs.current[p.key] = el; }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) swapPieceImage(p.key, f);
                        e.target.value = "";
                      }}
                    />
                    {p.preview ? (
                      <div className="flex flex-col items-center gap-2">
                        <div className="relative w-36 h-36 rounded-xl overflow-hidden border border-[#8B1538]/20 bg-[#f5f5f5]">
                          <img src={p.preview} alt="" className="w-full h-full object-cover" />
                          <span className="absolute bottom-1 left-1 text-[10px] bg-black/60 text-white px-1.5 py-0.5 rounded">
                            #{index + 1}
                          </span>
                        </div>
                        <div className="flex gap-1.5 w-36">
                          <Button type="button" size="sm" variant="outline"
                            className="flex-1 text-xs border-[#D4A017]/40 text-[#5A0A1F] hover:bg-[#D4A017]/10 px-2"
                            onClick={() => pieceImgRefs.current[p.key]?.click()}>
                            <RefreshCw className="w-3 h-3 mr-1" /> Change
                          </Button>
                          <Button type="button" size="sm" variant="outline"
                            className="text-xs border-red-200 text-red-500 hover:bg-red-50 px-2"
                            onClick={() => deletePieceImage(p.key)}>
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div role="button" tabIndex={0}
                        onClick={() => pieceImgRefs.current[p.key]?.click()}
                        onKeyDown={(e) => e.key === "Enter" && pieceImgRefs.current[p.key]?.click()}
                        className="w-36 h-36 rounded-xl border-2 border-dashed border-[#8B1538]/25 flex flex-col items-center justify-center cursor-pointer hover:border-[#D4A017] hover:bg-[#D4A017]/5 transition-colors">
                        <ImageIcon className="w-8 h-8 text-[#D4A017]/50 mb-1.5" />
                        <p className="text-xs font-medium text-[#5A0A1F]/60 text-center px-2 leading-tight">Add Image</p>
                      </div>
                    )}
                  </div>

                  {/* ── Right: measurement method choice / forms ── */}
                  <div className="flex-1 min-w-0">

                    {p.measMode === "none" && (
                      /* Waiting for global method selection */
                      <div className="h-full flex items-center justify-center">
                        <p className="text-sm text-[#7D1432]/50 italic">
                          Select a measurement method above to continue
                        </p>
                      </div>
                    )}

                    {/* ── label-only mode (measurement card already uploaded globally) ── */}
                    {p.measMode === "label-only" && (
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center gap-2 bg-[#D4A017]/10 border border-[#D4A017]/30 rounded-xl px-3 py-2">
                          <ScanLine className="w-4 h-4 text-[#D4A017] shrink-0" />
                          <p className="text-xs text-[#5A0A1F]/80 font-medium">
                            Measurements covered by your uploaded card
                          </p>
                        </div>
                        <div>
                          <Label className="text-[#5A0A1F]">{t("fabricUploadLabel")}</Label>
                          <p className="text-xs text-[#7D1432]/75 mt-0.5 mb-1.5">
                            {t("fabricUploadLabelCustomHint")}
                          </p>
                          <GarmentLabelSelector
                            value={p.label}
                            onChange={(v) => updatePiece(p.key, { label: v })}
                          />
                        </div>
                        <div className="flex justify-end">
                          <Button type="button"
                            className="bg-gradient-to-r from-[#8B1538] to-[#A31D45] text-white px-8"
                            onClick={() => {
                              if (!p.file) {
                                toast.error("Please add a fabric image before saving this piece.");
                                return;
                              }
                              updatePiece(p.key, { saved: true });
                            }}>
                            <CheckCircle2 className="w-4 h-4 mr-2" /> Done
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* ── manual / card forms ── */}
                    {(p.measMode === "manual" || p.measMode === "card") && (
                      <div className="flex flex-col gap-3">
                        {/* Back link — resets global method */}
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              setGlobalMeasMethod("none");
                              setGlobalMeasCard(null);
                              setPieces((prev) => prev.map((x) =>
                                !x.saved ? {
                                  ...x,
                                  measMode: "none",
                                  length: "", width: "", unit: "inches",
                                  measCardFile: null, measCardPreview: null,
                                } : x
                              ));
                            }}
                            className="flex items-center gap-1 text-xs text-[#7D1432]/70 hover:text-[#8B1538] transition-colors mb-1"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" /> Change method
                          </button>
                        </div>

                        {/* Garment label — manual mode only */}
                        {p.measMode === "manual" && (
                          <div>
                            <Label className="text-[#5A0A1F]">{t("fabricUploadLabel")}</Label>
                            <p className="text-xs text-[#7D1432]/75 mt-0.5 mb-1.5">
                              {t("fabricUploadLabelCustomHint")}
                            </p>
                            <GarmentLabelSelector
                              value={p.label}
                              onChange={(v) => updatePiece(p.key, { label: v })}
                            />
                          </div>
                        )}

                        {/* Length / Width / Unit — manual only */}
                        {p.measMode === "manual" && (
                          <div className="flex gap-3 items-end">
                            <div className="flex-1 min-w-0">
                              <Label className="text-[#5A0A1F] block">{t("fabricUploadLength")}</Label>
                              <Input
                                className={`mt-1 bg-white/80 w-full ${!isValidNum(p.length) ? "border-red-400 focus-visible:ring-red-400" : ""}`}
                                type="text" inputMode="decimal"
                                placeholder="e.g. 20" value={p.length}
                                onChange={(e) => updatePiece(p.key, { length: e.target.value })} />
                              {!isValidNum(p.length) && (
                                <p className="text-xs text-red-500 mt-0.5">Numbers only</p>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <Label className="text-[#5A0A1F] block">{t("fabricUploadWidth")}</Label>
                              <Input
                                className={`mt-1 bg-white/80 w-full ${!isValidNum(p.width) ? "border-red-400 focus-visible:ring-red-400" : ""}`}
                                type="text" inputMode="decimal"
                                placeholder="e.g. 12" value={p.width}
                                onChange={(e) => updatePiece(p.key, { width: e.target.value })} />
                              {!isValidNum(p.width) && (
                                <p className="text-xs text-red-500 mt-0.5">Numbers only</p>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <Label className="text-[#5A0A1F] block">{t("fabricUploadUnit")}</Label>
                              <Select value={p.unit} onValueChange={(v) => updatePiece(p.key, { unit: v })}>
                                <SelectTrigger className="mt-1 bg-white/80"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="inches">inches</SelectItem>
                                  <SelectItem value="meters">meters</SelectItem>
                                  <SelectItem value="cm">cm</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        )}

                        {/* Measurement card upload — card mode only (no label selector) */}
                        {p.measMode === "card" && (
                          <div>
                            <Label className="text-[#5A0A1F] mb-1.5 block">Measurement Card Photo</Label>
                            <p className="text-xs text-[#7D1432]/70 mb-2">
                              All garment categories are read from the card — no need to select them manually.
                            </p>
                            <input type="file" accept="image/*" className="hidden"
                              ref={(el) => { pieceMeasCardRefs.current[p.key] = el; }}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) swapPieceMeasCard(p.key, f);
                                e.target.value = "";
                              }}
                            />
                            {p.measCardPreview ? (
                              <div className="relative inline-block">
                                <img src={p.measCardPreview} alt="Measurement card"
                                  className="h-48 max-w-full rounded-xl border border-[#D4A017]/30 object-cover" />
                                <div className="absolute top-2 right-2 flex gap-1">
                                  <button type="button"
                                    className="bg-white/90 border border-[#D4A017]/30 rounded-full p-1 hover:bg-white transition-colors"
                                    onClick={() => pieceMeasCardRefs.current[p.key]?.click()}>
                                    <RefreshCw className="w-3 h-3 text-[#5A0A1F]" />
                                  </button>
                                  <button type="button"
                                    className="bg-white/90 border border-red-200 rounded-full p-1 hover:bg-red-50 transition-colors"
                                    onClick={() => deletePieceMeasCard(p.key)}>
                                    <X className="w-3 h-3 text-red-500" />
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div role="button" tabIndex={0}
                                onClick={() => pieceMeasCardRefs.current[p.key]?.click()}
                                onKeyDown={(e) => e.key === "Enter" && pieceMeasCardRefs.current[p.key]?.click()}
                                className="border-2 border-dashed border-[#8B1538]/25 rounded-xl p-8 text-center cursor-pointer hover:border-[#D4A017] hover:bg-[#D4A017]/5 transition-colors">
                                <ScanLine className="w-10 h-10 mx-auto text-[#D4A017]/60 mb-2" />
                                <p className="text-sm font-medium text-[#5A0A1F]/70">Tap to upload measurement card</p>
                                <p className="text-xs text-[#7D1432]/55 mt-1">Photo of your measurement sheet</p>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Notes */}
                        <div>
                          <Label className="text-[#5A0A1F]">{t("fabricUploadNotes")}</Label>
                          <Textarea className="mt-1 bg-white/80 min-h-[64px]"
                            placeholder={t("fabricUploadNotesPh")} value={p.notes}
                            onChange={(e) => updatePiece(p.key, { notes: e.target.value })} />
                        </div>

                        {/* Done */}
                        <div className="flex justify-end">
                          <Button type="button"
                            className="bg-gradient-to-r from-[#8B1538] to-[#A31D45] text-white px-8"
                            onClick={() => {
                              if (!p.file) {
                                toast.error("Please add a fabric image before saving this piece.");
                                return;
                              }
                              if (p.measMode === "manual") {
                                if (!p.length.trim() || !p.width.trim()) {
                                  toast.error("Please enter both length and width before saving.");
                                  return;
                                }
                                if (!isValidNum(p.length) || !isValidNum(p.width)) {
                                  toast.error("Length and width must be numbers only.");
                                  return;
                                }
                              }
                              if (p.measMode === "card") {
                                if (!p.measCardFile) {
                                  toast.error("Please upload a measurement card image before saving.");
                                  return;
                                }
                                setGlobalMeasCard({ file: p.measCardFile, preview: p.measCardPreview! });
                              }
                              updatePiece(p.key, { saved: true });
                            }}>
                            <CheckCircle2 className="w-4 h-4 mr-2" /> Done
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {/* ── Method selector + card upload — single AnimatePresence so they cross-fade in place ── */}
        <AnimatePresence mode="wait">
          {pieces.length > 0 && globalMeasMethod === "none" && (
            <motion.div
              key="method-selector"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="rounded-3xl bg-white/60 backdrop-blur-md border border-[#D4A017]/25 p-6 shadow-xl"
            >
              <p className="text-base font-bold text-[#5A0A1F] mb-1">How would you like to add measurements?</p>
              <p className="text-xs text-[#7D1432]/70 mb-5">Choose once — this applies to all your fabric pieces.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => applyGlobalMethod("manual")}
                  className="flex items-center gap-4 rounded-2xl border-2 border-[#D4A017]/30 bg-white/70 hover:border-[#D4A017] hover:bg-[#D4A017]/5 transition-all p-5 text-left cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-full bg-[#8B1538]/10 flex items-center justify-center shrink-0">
                    <ClipboardList className="w-6 h-6 text-[#8B1538]" />
                  </div>
                  <div>
                    <p className="font-bold text-[#5A0A1F]">Enter Manually</p>
                    <p className="text-xs text-[#7D1432]/65 mt-0.5 leading-tight">
                      Type length, width &amp; unit for each piece
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => applyGlobalMethod("card")}
                  className="flex items-center gap-4 rounded-2xl border-2 border-[#D4A017]/30 bg-white/70 hover:border-[#D4A017] hover:bg-[#D4A017]/5 transition-all p-5 text-left cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-full bg-[#8B1538]/10 flex items-center justify-center shrink-0">
                    <ScanLine className="w-6 h-6 text-[#8B1538]" />
                  </div>
                  <div>
                    <p className="font-bold text-[#5A0A1F]">Upload Measurement Card</p>
                    <p className="text-xs text-[#7D1432]/65 mt-0.5 leading-tight">
                      One photo covers all pieces — just pick labels per piece
                    </p>
                  </div>
                </button>
              </div>
            </motion.div>
          )}

          {globalMeasMethod === "card" && !globalMeasCard && (
            <motion.div
              key="card-upload"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="rounded-3xl bg-white/60 backdrop-blur-md border border-[#D4A017]/25 p-6 shadow-xl"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <ScanLine className="w-5 h-5 text-[#D4A017]" />
                  <h2 className="text-lg font-bold text-[#5A0A1F]">Upload Measurement Card</h2>
                </div>
                <button
                  type="button"
                  className="flex items-center gap-1 text-xs text-[#7D1432]/70 hover:text-[#8B1538] transition-colors"
                  onClick={() => {
                    setGlobalMeasMethod("none");
                    setPieces((prev) => prev.map((x) => !x.saved ? { ...x, measMode: "none" } : x));
                  }}
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Change method
                </button>
              </div>
              <p className="text-xs text-[#7D1432]/70 mb-4">
                Upload one measurement card — all garment categories are read from it automatically.
              </p>
              <input
                ref={globalMeasCardInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) runOcr(f, URL.createObjectURL(f));
                  e.target.value = "";
                }}
              />
              <div
                role="button"
                tabIndex={0}
                onClick={() => globalMeasCardInputRef.current?.click()}
                onKeyDown={(e) => e.key === "Enter" && globalMeasCardInputRef.current?.click()}
                className="border-2 border-dashed border-[#8B1538]/25 rounded-2xl p-10 text-center cursor-pointer hover:border-[#D4A017] hover:bg-[#D4A017]/5 transition-colors"
              >
                <ScanLine className="w-12 h-12 mx-auto text-[#D4A017]/60 mb-3" />
                <p className="text-base font-semibold text-[#5A0A1F]/80">Tap to upload measurement card</p>
                <p className="text-xs text-[#7D1432]/55 mt-1">Photo of your measurement sheet</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* "Add Another Fabric Image" button — appears below piece cards once the last piece is fully saved */}
        <AnimatePresence>
          {pieces.length > 0 && pieces[pieces.length - 1].saved && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-3 py-4 rounded-2xl border-2 border-dashed border-[#8B1538]/25 bg-white/40 hover:border-[#D4A017] hover:bg-[#D4A017]/5 transition-all group"
              >
                <div className="w-8 h-8 rounded-full bg-[#8B1538]/10 flex items-center justify-center group-hover:bg-[#D4A017]/20 transition-colors">
                  <Plus className="w-4 h-4 text-[#8B1538] group-hover:text-[#D4A017] transition-colors" />
                </div>
                <span className="text-sm font-semibold text-[#5A0A1F]/70 group-hover:text-[#5A0A1F] transition-colors">
                  Add Another Fabric Image
                </span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* OR divider + Product measurement card — disabled for now, re-enable by changing false to true */}
        {false && (
          <>
            <div className="flex items-center gap-4">
              <div className="flex-1 h-0.5 bg-[#8B1538]/35" />
              <span className="text-xl font-extrabold tracking-normal text-[#8B1538] bg-white/70 border border-[#8B1538]/25 rounded-full w-14 h-9 flex items-center justify-center shadow-sm shrink-0">
                OR
              </span>
              <div className="flex-1 h-0.5 bg-[#8B1538]/35" />
            </div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="rounded-2xl bg-white/60 backdrop-blur border border-[#8B1538]/15 p-6 shadow-md"
            >
              <h2 className="text-lg font-bold text-[#5A0A1F] flex items-center gap-2 mb-4">
                <ImageIcon className="w-5 h-5 text-[#D4A017]" />
                Upload Product Measurement Card
              </h2>
              <p className="text-sm text-[#7D1432]/85 mb-4">
                {t("fabricUploadOverallDesc")}
              </p>
              <div className="grid sm:grid-cols-3 gap-3 mb-4">
                <div>
                  <Label>{t("fabricUploadLength")}</Label>
                  <Input className="mt-1 bg-white/80" value={overallLength}
                    onChange={(e) => setOverallLength(e.target.value)} placeholder="—" />
                </div>
                <div>
                  <Label>{t("fabricUploadWidth")}</Label>
                  <Input className="mt-1 bg-white/80" value={overallWidth}
                    onChange={(e) => setOverallWidth(e.target.value)} placeholder="—" />
                </div>
                <div>
                  <Label>{t("fabricUploadUnit")}</Label>
                  <Select value={overallUnit} onValueChange={setOverallUnit}>
                    <SelectTrigger className="mt-1 bg-white/80"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="inches">inches</SelectItem>
                      <SelectItem value="meters">meters</SelectItem>
                      <SelectItem value="cm">cm</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="mb-4">
                <Label>{t("fabricUploadOverallNotes")}</Label>
                <Textarea className="mt-1 bg-white/80" value={overallNotes}
                  onChange={(e) => setOverallNotes(e.target.value)}
                  placeholder={t("fabricUploadOverallNotesPh")} />
              </div>
              <div className="flex items-center gap-3 my-5">
                <div className="flex-1 h-px bg-[#8B1538]/20" />
                <span className="text-sm font-bold tracking-widest text-[#5A0A1F]/50 px-2">
                  {t("or").toUpperCase()}
                </span>
                <div className="flex-1 h-px bg-[#8B1538]/20" />
              </div>
              <div>
                <Label className="text-[#5A0A1F]">{t("fabricUploadOverallImage")}</Label>
                <input ref={overallInputRef} type="file" accept="image/*"
                  className="hidden" onChange={handleOverallFile} />
                {overallPreview ? (
                  <div className="mt-2 relative inline-block">
                    <img src={overallPreview} alt="Measurement sheet"
                      className="h-40 max-w-full rounded-xl border border-[#D4A017]/30 object-cover" />
                    <button type="button"
                      className="absolute top-2 right-2 bg-black/60 rounded-full p-1 hover:bg-black/80 transition-colors"
                      onClick={clearOverallFile}>
                      <X className="w-3.5 h-3.5 text-white" />
                    </button>
                  </div>
                ) : (
                  <div role="button" tabIndex={0}
                    onClick={() => overallInputRef.current?.click()}
                    onKeyDown={(e) => e.key === "Enter" && overallInputRef.current?.click()}
                    className="mt-2 border-2 border-dashed border-[#8B1538]/25 rounded-xl p-6 text-center cursor-pointer hover:border-[#D4A017] hover:bg-[#D4A017]/5 transition-colors">
                    <ImageIcon className="w-8 h-8 mx-auto text-[#D4A017]/60 mb-2" />
                    <p className="text-sm font-medium text-[#5A0A1F]/70">{t("fabricUploadChooseMeasImage")}</p>
                    <p className="text-xs text-[#7D1432]/55 mt-1">Upload a photo of your measurement card or sheet</p>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}

        {/* Global Measurement Card — shown at bottom once uploaded */}
        <AnimatePresence>
          {globalMeasCard && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="rounded-3xl bg-white/60 backdrop-blur-md border border-[#D4A017]/25 p-6 shadow-xl"
            >
              <div className="flex items-center gap-2 mb-4">
                <ScanLine className="w-5 h-5 text-[#D4A017]" />
                <h2 className="text-lg font-bold text-[#5A0A1F]">Measurement Card</h2>
                <button
                  type="button"
                  className="ml-auto flex items-center gap-1 text-xs text-red-500 hover:text-red-700 transition-colors"
                  onClick={() => setGlobalMeasCard(null)}
                >
                  <X className="w-3.5 h-3.5" /> Remove
                </button>
              </div>

              <div className="flex flex-col md:flex-row gap-6">
                <div className="shrink-0">
                  <img
                    src={globalMeasCard.preview}
                    alt="Measurement card"
                    className="h-64 max-w-sm w-full rounded-2xl border border-[#D4A017]/30 object-cover shadow-md"
                  />
                </div>
                <div className="flex-1 flex flex-col gap-3 justify-center">
                  <p className="text-xs font-semibold text-[#5A0A1F]/60 uppercase tracking-wide flex items-center gap-1">
                    <ScanLine className="w-3.5 h-3.5" /> Extracted Measurements
                  </p>
                  <div className={`rounded-xl border ${globalMeasCard.extractedText ? "border-[#D4A017]/30 bg-white/70" : "border-dashed border-[#8B1538]/20 bg-[#f9f5f0]/60"} p-5 min-h-[100px]`}>
                    {globalMeasCard.extracting ? (
                      <div className="flex flex-col items-center justify-center h-full gap-2">
                        <Loader2 className="w-6 h-6 text-[#D4A017] animate-spin" />
                        <p className="text-xs text-[#7D1432]/60 text-center">Reading text from image…</p>
                      </div>
                    ) : globalMeasCard.extractedText ? (
                      <pre className="text-sm text-[#5A0A1F] whitespace-pre-wrap font-sans leading-relaxed">
                        {globalMeasCard.extractedText}
                      </pre>
                    ) : (
                      <p className="text-xs text-[#7D1432]/45 italic text-center">
                        No text extracted yet
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Submit */}
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between pb-12">
          <div className="flex items-center gap-2 text-sm text-white/85">
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#D4A017]" />
                {t("fabricUploadAnalyzing")}
              </>
            ) : pieces.length === 0 ? (
              <>
                <AlertCircle className="w-4 h-4 text-amber-400" />
                {t("fabricUploadWaitingFiles")}
              </>
            ) : pieces.some(p => !p.saved) ? (
              <>
                <AlertCircle className="w-4 h-4 text-amber-400" />
                Complete all pieces before submitting
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-white">{pieces.filter(p => p.saved).length} {t("fabricUploadPiecesReady")}</span>
              </>
            )}
          </div>
          <Button
            type="button"
            size="lg"
            disabled={submitting || pieces.length === 0 || pieces.some(p => !p.saved)}
            className="bg-gradient-to-r from-[#8B1538] to-[#A31D45] text-white min-w-[220px]"
            onClick={handleSubmit}
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {t("fabricUploadSubmitting")}
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                {t("fabricUploadSubmit")}
              </>
            )}
          </Button>
        </div>
      </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default FabricUploadPage;
