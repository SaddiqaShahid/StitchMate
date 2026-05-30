/**
 * Design projects + version history — Supabase (PostgreSQL + RLS).
 */
import { supabase } from '@/integrations/supabase/client';
import type { SmartFabricPiece, Design, Accessory } from '@/contexts/DesignContext';

export type ProjectRow = {
  id: string;
  user_id: string;
  name: string;
  thumbnail: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ProjectVersionRow = {
  id: string;
  project_id: string;
  version_number: number;
  data: ProjectVersionData;
  created_at: string;
};

/** Serializable design workspace snapshot (append-only versions). */
export type ProjectVersionData = {
  fabricBatchId: string | null;
  smartFabricPieces: SmartFabricPiece[];
  uploadedFabric: string | null;
  lastFabricBatchId: string | null;
  fabricGeminiSummary: string | null;
  uploadMethod: 'manual' | 'card' | null;
  measCardExtractedText: string | null;
  designPreferenceId: string | null;
  lastFeasibilityResult: { feasible: boolean; reason: string } | null;
  lastDesignSelections: {
    prompt: string;
    builtinIds: string[];
    neckline: string;
    measCardText: string | null;
  } | null;
  generatedDesigns: Design[];
  selectedDesign: Design | null;
  selectedAccessories: Accessory[];
  workflowStep: string;
  userImage: string | null;
  tryOnImageDataUrl: string | null;
  /** Optional label for debugging / future UI */
  label?: string;
  savedAt: string;
};

export function emptyVersionData(): ProjectVersionData {
  return {
    fabricBatchId: null,
    smartFabricPieces: [],
    uploadedFabric: null,
    lastFabricBatchId: null,
    fabricGeminiSummary: null,
    uploadMethod: null,
    measCardExtractedText: null,
    designPreferenceId: null,
    lastFeasibilityResult: null,
    lastDesignSelections: null,
    generatedDesigns: [],
    selectedDesign: null,
    selectedAccessories: [],
    workflowStep: 'fabric',
    userImage: null,
    tryOnImageDataUrl: null,
    savedAt: new Date().toISOString(),
  };
}

export type DesignStateSlice = {
  uploadedFabric: string | null;
  smartFabricPieces: SmartFabricPiece[];
  lastFabricBatchId: string | null;
  fabricGeminiSummary: string | null;
  uploadMethod: 'manual' | 'card' | null;
  measCardExtractedText: string | null;
  designPreferenceId: string | null;
  lastFeasibilityResult: { feasible: boolean; reason: string } | null;
  lastDesignSelections: {
    prompt: string;
    builtinIds: string[];
    neckline: string;
    measCardText: string | null;
  } | null;
  generatedDesigns: Design[];
  selectedDesign: Design | null;
  selectedAccessories: Accessory[];
  workflowStep: string;
  userImage: string | null;
  tryOnImageDataUrl: string | null;
};

export function snapshotFromDesignState(
  slice: DesignStateSlice,
  label?: string
): ProjectVersionData {
  const batchId = slice.lastFabricBatchId;
  return {
    fabricBatchId: batchId,
    smartFabricPieces: slice.smartFabricPieces,
    uploadedFabric: slice.uploadedFabric,
    lastFabricBatchId: batchId,
    fabricGeminiSummary: slice.fabricGeminiSummary,
    uploadMethod: slice.uploadMethod,
    measCardExtractedText: slice.measCardExtractedText,
    designPreferenceId: slice.designPreferenceId,
    lastFeasibilityResult: slice.lastFeasibilityResult,
    lastDesignSelections: slice.lastDesignSelections,
    generatedDesigns: slice.generatedDesigns,
    selectedDesign: slice.selectedDesign,
    selectedAccessories: slice.selectedAccessories,
    workflowStep: slice.workflowStep,
    userImage: slice.userImage,
    tryOnImageDataUrl: slice.tryOnImageDataUrl,
    label,
    savedAt: new Date().toISOString(),
  };
}

function thumbnailFromData(data: ProjectVersionData): string | null {
  if (data.selectedDesign?.image) return data.selectedDesign.image;
  const first = data.smartFabricPieces[0]?.imageUrl;
  return first ?? data.uploadedFabric ?? null;
}

async function requireUserId(): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error('You must be signed in to manage projects.');
  return user.id;
}

export async function listProjects(): Promise<ProjectRow[]> {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as ProjectRow[];
}

export async function getActiveProject(): Promise<ProjectRow | null> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('user_id', userId)
    .eq('is_active', true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as ProjectRow) ?? null;
}

export async function setActiveProject(projectId: string): Promise<void> {
  const userId = await requireUserId();
  const { error: e1 } = await supabase.from('projects').update({ is_active: false }).eq('user_id', userId);
  if (e1) throw new Error(e1.message);
  const { error: e2 } = await supabase
    .from('projects')
    .update({ is_active: true })
    .eq('id', projectId)
    .eq('user_id', userId);
  if (e2) throw new Error(e2.message);
}

export async function createProject(name?: string): Promise<ProjectRow> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from('projects')
    .insert({
      user_id: userId,
      name: name?.trim() || 'Untitled Project',
      is_active: false,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as ProjectRow;
}

export async function updateProject(
  projectId: string,
  patch: { name?: string; thumbnail?: string | null }
): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase
    .from('projects')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', projectId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function deleteProject(projectId: string): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase.from('projects').delete().eq('id', projectId).eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function getLatestVersion(projectId: string): Promise<ProjectVersionRow | null> {
  const { data, error } = await supabase
    .from('project_versions')
    .select('*')
    .eq('project_id', projectId)
    .order('version_number', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    ...data,
    data: data.data as ProjectVersionData,
  } as ProjectVersionRow;
}

export async function listVersions(projectId: string): Promise<ProjectVersionRow[]> {
  const { data, error } = await supabase
    .from('project_versions')
    .select('*')
    .eq('project_id', projectId)
    .order('version_number', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    ...row,
    data: row.data as ProjectVersionData,
  })) as ProjectVersionRow[];
}

/** Append-only: always inserts the next version_number. */
export async function saveProjectVersion(
  projectId: string,
  data: ProjectVersionData,
  options?: { thumbnail?: string | null }
): Promise<ProjectVersionRow> {
  const latest = await getLatestVersion(projectId);
  const nextNum = (latest?.version_number ?? 0) + 1;
  const thumb = options?.thumbnail ?? thumbnailFromData(data);

  const { data: row, error } = await supabase
    .from('project_versions')
    .insert({
      project_id: projectId,
      version_number: nextNum,
      data: { ...data, savedAt: new Date().toISOString() },
    })
    .select()
    .single();
  if (error) throw new Error(error.message);

  if (thumb) {
    await updateProject(projectId, { thumbnail: thumb });
  }

  return {
    ...row,
    data: row.data as ProjectVersionData,
  } as ProjectVersionRow;
}

/**
 * Ensure there is an active project; create one and optionally attach legacy fabric batch.
 */
export async function ensureActiveProject(): Promise<ProjectRow> {
  let active = await getActiveProject();
  if (active) return active;
  const all = await listProjects();
  if (all.length > 0) {
    await setActiveProject(all[0].id);
    const again = await getActiveProject();
    if (again) return again;
  }
  const created = await createProject('My first project');
  await setActiveProject(created.id);
  const fin = await getActiveProject();
  if (!fin) throw new Error('Could not activate new project');
  return fin;
}

export async function duplicateProject(sourceProjectId: string): Promise<ProjectRow> {
  const userId = await requireUserId();
  const { data: src, error: e0 } = await supabase
    .from('projects')
    .select('*')
    .eq('id', sourceProjectId)
    .eq('user_id', userId)
    .single();
  if (e0 || !src) throw new Error('Project not found');

  const copy = await createProject(`${src.name} (copy)`);
  const versions = await listVersions(sourceProjectId);
  for (const v of versions.sort((a, b) => a.version_number - b.version_number)) {
    await supabase.from('project_versions').insert({
      project_id: copy.id,
      version_number: v.version_number,
      data: v.data,
    });
  }
  if (src.thumbnail) await updateProject(copy.id, { thumbnail: src.thumbnail });
  return copy;
}

/** If user has fabric in DB but no projects row yet, create project + v1 snapshot. */
export async function bootstrapProjectFromLegacyBatch(params: {
  batchId: string;
  pieces: SmartFabricPiece[];
  uploadMethod: 'manual' | 'card' | null;
  measCardExtractedText: string | null;
}): Promise<ProjectRow | null> {
  const existing = await listProjects();
  if (existing.length > 0) return null;

  const proj = await createProject('Imported project');
  await setActiveProject(proj.id);
  const data = snapshotFromDesignState(
    {
      uploadedFabric: params.pieces[0]?.imageUrl ?? null,
      smartFabricPieces: params.pieces,
      lastFabricBatchId: params.batchId,
      fabricGeminiSummary: null,
      uploadMethod: params.uploadMethod,
      measCardExtractedText: params.measCardExtractedText,
      designPreferenceId: null,
      lastFeasibilityResult: null,
      lastDesignSelections: null,
      generatedDesigns: [],
      selectedDesign: null,
      selectedAccessories: [],
      workflowStep: 'fabric',
      userImage: null,
      tryOnImageDataUrl: null,
    },
    'bootstrap_from_legacy_fabric'
  );
  await saveProjectVersion(proj.id, data);
  return getActiveProject().then((a) => a ?? proj);
}
