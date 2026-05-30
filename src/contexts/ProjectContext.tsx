import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  ReactNode,
} from 'react';
import { useDesign } from '@/contexts/DesignContext';
import {
  type ProjectRow,
  type ProjectVersionData,
  listProjects,
  getActiveProject,
  setActiveProject as apiSetActiveProject,
  createProject,
  updateProject,
  deleteProject as apiDeleteProject,
  saveProjectVersion,
  getLatestVersion,
  duplicateProject as apiDuplicateProject,
  ensureActiveProject,
  snapshotFromDesignState,
  bootstrapProjectFromLegacyBatch,
} from '@/lib/projectsApi';
import { getUserFabrics, userFabricPieceToSmart } from '@/lib/fabricUploadApi';

interface ProjectContextValue {
  ready: boolean;
  projects: ProjectRow[];
  activeProject: ProjectRow | null;
  latestVersionNumber: number | null;
  lastSavedAt: string | null;
  saving: boolean;
  refreshProjects: () => Promise<void>;
  selectProject: (projectId: string) => Promise<void>;
  /** Saves current design state as a new version (append-only). */
  saveCurrentVersion: (label?: string) => Promise<void>;
  /** Creates new project, sets active, clears local design state (caller may resetDesignFlow). */
  startNewProject: (options?: { name?: string }) => Promise<ProjectRow>;
  renameProject: (projectId: string, name: string) => Promise<void>;
  duplicateProject: (projectId: string) => Promise<ProjectRow>;
  deleteProject: (projectId: string) => Promise<void>;
  /** Apply latest version from project into DesignContext (after fetch fabrics). */
  hydrateFromProject: (projectId: string) => Promise<ProjectVersionData | null>;
}

const ProjectContext = createContext<ProjectContextValue | undefined>(undefined);

export function ProjectProvider({ children }: { children: ReactNode }) {
  const design = useDesign();
  const [ready, setReady] = useState(false);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [activeProject, setActiveProjectState] = useState<ProjectRow | null>(null);
  const [latestVersionNumber, setLatestVersionNumber] = useState<number | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const bootstrapDone = useRef(false);
  const lastHydratedProjectId = useRef<string | null>(null);

  const refreshProjects = useCallback(async () => {
    let list = await listProjects();
    // Repair: rows exist but none marked active (e.g. after manual SQL or failed activation)
    if (list.length > 0 && !list.some((p) => p.is_active)) {
      await apiSetActiveProject(list[0].id);
      list = await listProjects();
    }
    setProjects(list);
    const active = list.find((p) => p.is_active) ?? null;
    setActiveProjectState(active);
    if (active) {
      const v = await getLatestVersion(active.id);
      setLatestVersionNumber(v?.version_number ?? null);
      setLastSavedAt(v?.data?.savedAt ?? v?.created_at ?? null);
    } else {
      setLatestVersionNumber(null);
      setLastSavedAt(null);
    }
  }, []);

  /** Initial bootstrap: legacy fabric → project row if needed */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (bootstrapDone.current) return;
      try {
        const { pieces, latestBatch } = await getUserFabrics();
        if (cancelled) return;
        if (pieces.length > 0 && latestBatch) {
          const smart = pieces.map((p) => userFabricPieceToSmart(p));
          await bootstrapProjectFromLegacyBatch({
            batchId: latestBatch.id,
            pieces: smart,
            uploadMethod: latestBatch.upload_method,
            measCardExtractedText: latestBatch.meas_card_extracted_text,
          });
        }
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) {
          bootstrapDone.current = true;
          try {
            await ensureActiveProject();
            await refreshProjects();
          } catch (e) {
            console.warn('[ProjectContext] bootstrap ensureActiveProject failed', e);
          }
          setReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshProjects]);

  const applyVersionToDesign = useCallback(
    (data: ProjectVersionData) => {
      design.setSmartFabricPieces(data.smartFabricPieces ?? []);
      design.setLastFabricBatchId(data.lastFabricBatchId ?? data.fabricBatchId);
      design.setUploadedFabric(data.uploadedFabric);
      design.setFabricGeminiSummary(data.fabricGeminiSummary);
      design.setUploadMethod(data.uploadMethod ?? null);
      design.setMeasCardExtractedText(data.measCardExtractedText ?? null);
      design.setDesignPreferenceId(data.designPreferenceId);
      design.setLastFeasibilityResult(data.lastFeasibilityResult);
      design.setLastDesignSelections(data.lastDesignSelections);
      design.setGeneratedDesigns(data.generatedDesigns ?? []);
      design.setSelectedDesign(data.selectedDesign ?? null);
      design.replaceSelectedAccessories(data.selectedAccessories ?? []);
      design.setWorkflowStep((data.workflowStep || 'fabric') as typeof design.workflowStep);
      design.setUserImage(data.userImage ?? null);
      design.setTryOnImageDataUrl(data.tryOnImageDataUrl ?? null);
    },
    [design]
  );

  const hydrateFromProject = useCallback(
    async (projectId: string): Promise<ProjectVersionData | null> => {
      const ver = await getLatestVersion(projectId);
      if (!ver) return null;
      const data: ProjectVersionData = {
        ...ver.data,
        smartFabricPieces: [...(ver.data.smartFabricPieces ?? [])],
      };
      if (data.fabricBatchId && data.smartFabricPieces.length === 0) {
        const { getFabricsByBatchId } = await import('@/lib/fabricUploadApi');
        const pieces = await getFabricsByBatchId(data.fabricBatchId);
        data.smartFabricPieces = pieces.map((p) => userFabricPieceToSmart(p));
      }
      applyVersionToDesign(data);
      setLatestVersionNumber(ver.version_number);
      setLastSavedAt(data.savedAt ?? ver.created_at);
      return data;
    },
    [applyVersionToDesign]
  );

  const selectProject = useCallback(
    async (projectId: string) => {
      lastHydratedProjectId.current = projectId;
      await apiSetActiveProject(projectId);
      await refreshProjects();
      await hydrateFromProject(projectId);
    },
    [hydrateFromProject, refreshProjects]
  );

  const saveCurrentVersion = useCallback(
    async (label?: string) => {
      let active = activeProject ?? (await getActiveProject());
      if (!active) {
        active = await ensureActiveProject();
        await refreshProjects();
      }
      setSaving(true);
      try {
        const snap = snapshotFromDesignState(
          {
            uploadedFabric: design.uploadedFabric,
            smartFabricPieces: design.smartFabricPieces,
            lastFabricBatchId: design.lastFabricBatchId,
            fabricGeminiSummary: design.fabricGeminiSummary,
            uploadMethod: design.uploadMethod,
            measCardExtractedText: design.measCardExtractedText,
            designPreferenceId: design.designPreferenceId,
            lastFeasibilityResult: design.lastFeasibilityResult,
            lastDesignSelections: design.lastDesignSelections,
            generatedDesigns: design.generatedDesigns,
            selectedDesign: design.selectedDesign,
            selectedAccessories: design.selectedAccessories,
            workflowStep: design.workflowStep,
            userImage: design.userImage,
            tryOnImageDataUrl: design.tryOnImageDataUrl,
          },
          label
        );
        const row = await saveProjectVersion(active.id, snap);
        setLatestVersionNumber(row.version_number);
        setLastSavedAt(snap.savedAt);
        await refreshProjects();
      } finally {
        setSaving(false);
      }
    },
    [activeProject, design, refreshProjects]
  );

  const startNewProject = useCallback(
    async (options?: { name?: string }) => {
      const active = activeProject ?? (await getActiveProject());
      if (active) {
        try {
          await saveCurrentVersion('auto_before_new_project');
        } catch {
          /* still create new project */
        }
      }
      const created = await createProject(options?.name);
      await apiSetActiveProject(created.id);
      await refreshProjects();
      return created;
    },
    [activeProject, saveCurrentVersion, refreshProjects]
  );

  const renameProject = useCallback(
    async (projectId: string, name: string) => {
      await updateProject(projectId, { name: name.trim() || 'Untitled Project' });
      await refreshProjects();
    },
    [refreshProjects]
  );

  const duplicateProjectFn = useCallback(
    async (projectId: string) => {
      const copy = await apiDuplicateProject(projectId);
      await refreshProjects();
      return copy;
    },
    [refreshProjects]
  );

  const deleteProjectFn = useCallback(
    async (projectId: string) => {
      const wasActive = activeProject?.id === projectId;
      await apiDeleteProject(projectId);
      await refreshProjects();
      if (wasActive) {
        const list = await listProjects();
        if (list.length > 0) {
          await apiSetActiveProject(list[0].id);
          await hydrateFromProject(list[0].id);
        }
      }
      await refreshProjects();
    },
    [activeProject?.id, hydrateFromProject, refreshProjects]
  );

  useEffect(() => {
    if (!ready || !activeProject) return;
    if (lastHydratedProjectId.current === activeProject.id) return;
    lastHydratedProjectId.current = activeProject.id;
    void hydrateFromProject(activeProject.id);
  }, [ready, activeProject?.id, hydrateFromProject]);

  const value = useMemo<ProjectContextValue>(
    () => ({
      ready,
      projects,
      activeProject,
      latestVersionNumber,
      lastSavedAt,
      saving,
      refreshProjects,
      selectProject,
      saveCurrentVersion,
      startNewProject,
      renameProject,
      duplicateProject: duplicateProjectFn,
      deleteProject: deleteProjectFn,
      hydrateFromProject,
    }),
    [
      ready,
      projects,
      activeProject,
      latestVersionNumber,
      lastSavedAt,
      saving,
      refreshProjects,
      selectProject,
      saveCurrentVersion,
      startNewProject,
      renameProject,
      duplicateProjectFn,
      deleteProjectFn,
      hydrateFromProject,
    ]
  );

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProject() {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error('useProject must be used within ProjectProvider');
  return ctx;
}
