/**
 * fabricUploadApi.ts
 *
 * Saves fabric images + metadata directly to your existing Supabase schema:
 *   - Images      → Supabase Storage bucket "fabric-images"
 *   - Fabric data → public.Fabric table (fabric_image, length, width, user_id)
 *   - Label, unit, notes, batch grouping, upload method → stored as JSON
 *     in the existing "additional_measuremnets" column (typo kept to match DB)
 *
 * No backend server required.
 */

import { supabase } from '@/integrations/supabase/client';
import type { SmartFabricPiece } from '@/contexts/DesignContext';

// ─── Public types (kept compatible with existing callers) ──────────────────

export type PieceMetaInput = {
  label: string;
  length: string;
  width: string;
  unit: string;
  notes: string;
};

export type UserFabricPieceApi = {
  id: string;
  batch_id: string;
  image_url: string;
  label: string | null;
  measurements: { length?: number | null; width?: number | null; unit?: string | null };
  notes?: string | null;
  upload_timestamp?: string | null;
  gemini_suggested_label?: string | null;
  gemini_mapping?: Record<string, unknown> | null;
};

export type UploadAndAnalyzeResponse = {
  ok: boolean;
  batch_id: string;
  gemini_summary: string | null;
  gemini_error?: string | null;
  pieces: UserFabricPieceApi[];
};

export type GetUserFabricsResponse = {
  pieces: UserFabricPieceApi[];
  latestBatch?: {
    id: string;
    upload_method: 'manual' | 'card' | null;
    meas_card_extracted_text: string | null;
  } | null;
};

// Shape stored inside the "additional_measuremnets" JSON column
interface StoredMeta {
  label?: string | null;
  unit?: string;
  notes?: string | null;
  batch_id: string;
  upload_method?: 'manual' | 'card';
  meas_card_extracted_text?: string | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────

function parseMeta(raw: string | null | undefined): StoredMeta {
  try {
    return JSON.parse(raw ?? '{}') as StoredMeta;
  } catch {
    return { batch_id: '' };
  }
}

function rowToApiPiece(row: Record<string, unknown>): UserFabricPieceApi {
  const meta = parseMeta(row.additional_measuremnets as string | null);
  return {
    id: String(row.id),
    batch_id: meta.batch_id ?? '',
    image_url: (row.fabric_image as string) ?? '',
    label: meta.label ?? null,
    measurements: {
      length: (row.length as number | null) ?? null,
      width: (row.width as number | null) ?? null,
      unit: meta.unit ?? 'inches',
    },
    notes: meta.notes ?? null,
    upload_timestamp: (row.created_at as string | null) ?? null,
    gemini_suggested_label: null,
    gemini_mapping: null,
  };
}

export function userFabricPieceToSmart(
  p: UserFabricPieceApi,
  batchFallback?: string
): SmartFabricPiece {
  return {
    id: p.id,
    batchId: p.batch_id || batchFallback,
    imageUrl: p.image_url,
    label: p.label,
    measurements: p.measurements || {},
    notes: p.notes ?? null,
    geminiSuggestedLabel: p.gemini_suggested_label ?? null,
    geminiMapping: p.gemini_mapping ?? null,
    uploadTimestamp: p.upload_timestamp ?? null,
  };
}


/** Optional Gemini analysis — only runs if VITE_GEMINI_API_KEY is set. */
async function tryGeminiAnalysis(files: File[]): Promise<string | null> {
  const key = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  if (!key) return null;

  try {
    const imageParts = await Promise.all(
      files.map(async (file) => {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () =>
            resolve((reader.result as string).split(',')[1] ?? '');
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        return { inline_data: { mime_type: file.type || 'image/jpeg', data: base64 } };
      })
    );

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                ...imageParts,
                {
                  text: 'These are fabric pieces for a tailoring project. Briefly identify each fabric type, colour, and pattern in one short sentence per piece.',
                },
              ],
            },
          ],
        }),
      }
    );

    if (!res.ok) return null;
    const json = await res.json();
    return (json?.candidates?.[0]?.content?.parts?.[0]?.text as string) ?? null;
  } catch {
    return null;
  }
}

// ─── Upload fabric batch ───────────────────────────────────────────────────

export async function uploadFabricBatchAndAnalyze(params: {
  files: File[];
  piecesMeta: PieceMetaInput[];
  overallMeasurementImage?: File | null;
  uploadMethod?: 'manual' | 'card';
  measCardExtractedText?: string | null;
}): Promise<{ data: UploadAndAnalyzeResponse; smartPieces: SmartFabricPiece[] }> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    throw new Error('Not signed in. Please log in again.');
  }

  const authUserId = session.user.id;

  // Generate a single UUID for this upload session so all pieces are grouped
  const batchId = crypto.randomUUID();

  const pieces: UserFabricPieceApi[] = [];

  for (let i = 0; i < params.files.length; i++) {
    const file = params.files[i];
    const meta = params.piecesMeta[i] ?? {
      label: '',
      length: '',
      width: '',
      unit: 'inches',
      notes: '',
    };

    // Upload image to storage (path: authUserId/batchId/index.ext)
    const ext = file.name.split('.').pop()?.toLowerCase() ?? 'jpg';
    const storagePath = `${authUserId}/${batchId}/${i}.${ext}`;

    const { error: storageError } = await supabase.storage
      .from('fabric-images')
      .upload(storagePath, file, { upsert: true, contentType: file.type });

    if (storageError) {
      throw new Error(`Image ${i + 1} upload failed: ${storageError.message}`);
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from('fabric-images').getPublicUrl(storagePath);

    // Pack all extra metadata into the existing additional_measuremnets column
    const storedMeta: StoredMeta = {
      label: meta.label.trim() || null,
      unit: meta.unit || 'inches',
      notes: meta.notes.trim() || null,
      batch_id: batchId,
      upload_method: params.uploadMethod ?? 'manual',
      meas_card_extracted_text: params.measCardExtractedText ?? null,
    };

    const { data: row, error: insertError } = await supabase
      .from('Fabric')
      .insert({
        user_id: authUserId,
        fabric_image: publicUrl,
        length: meta.length !== '' ? parseFloat(meta.length) : null,
        width: meta.width !== '' ? parseFloat(meta.width) : null,
        additional_measuremnets: JSON.stringify(storedMeta),
      })
      .select()
      .single();

    if (insertError || !row) {
      throw new Error(insertError?.message ?? 'Failed to save fabric piece');
    }

    pieces.push(rowToApiPiece(row as Record<string, unknown>));
  }

  // Optional Gemini AI analysis (non-blocking — failure does not abort the save)
  const geminiSummary = await tryGeminiAnalysis(params.files).catch(() => null);

  const smartPieces = pieces.map((p) => userFabricPieceToSmart(p, batchId));

  return {
    data: {
      ok: true,
      batch_id: batchId,
      gemini_summary: geminiSummary,
      pieces,
    },
    smartPieces,
  };
}

// ─── Fetch user's latest batch from Fabric table ──────────────────────────

export async function getUserFabrics(): Promise<GetUserFabricsResponse> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) throw new Error('Not signed in. Please log in again.');

  const authUserId = session.user.id;

  const { data: rows, error } = await supabase
    .from('Fabric')
    .select('*')
    .eq('user_id', authUserId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  if (!rows || rows.length === 0) return { pieces: [], latestBatch: null };

  // Find the most recent batch_id from the first (newest) row
  const latestBatchId = parseMeta(
    (rows[0] as Record<string, unknown>).additional_measuremnets as string | null
  ).batch_id;

  // Keep only pieces belonging to that batch
  const latestRows = latestBatchId
    ? rows.filter((r) => parseMeta((r as Record<string, unknown>).additional_measuremnets as string | null).batch_id === latestBatchId)
    : [rows[0]];

  // Extract batch-level metadata from the first piece
  const firstMeta = parseMeta(
    (latestRows[0] as Record<string, unknown>).additional_measuremnets as string | null
  );

  return {
    pieces: latestRows.map((r) => rowToApiPiece(r as Record<string, unknown>)),
    latestBatch: {
      id: latestBatchId || '',
      upload_method: (firstMeta.upload_method as 'manual' | 'card' | null) ?? null,
      meas_card_extracted_text: firstMeta.meas_card_extracted_text ?? null,
    },
  };
}

// ─── Patch a single piece ─────────────────────────────────────────────────

export async function patchFabricPiece(
  pieceId: string,
  body: {
    label?: string | null;
    length?: number | null;
    width?: number | null;
    unit?: string | null;
    notes?: string | null;
  }
): Promise<UserFabricPieceApi> {
  // Fetch current row to merge JSON metadata
  const { data: existing, error: fetchError } = await supabase
    .from('Fabric')
    .select('*')
    .eq('id', pieceId)
    .single();

  if (fetchError || !existing) throw new Error(fetchError?.message ?? 'Piece not found');

  const currentMeta = parseMeta(
    (existing as Record<string, unknown>).additional_measuremnets as string | null
  );

  const updatedMeta: StoredMeta = {
    ...currentMeta,
    label: body.label !== undefined ? body.label : currentMeta.label,
    unit: body.unit !== undefined ? (body.unit ?? 'inches') : (currentMeta.unit ?? 'inches'),
    notes: body.notes !== undefined ? body.notes : currentMeta.notes,
  };

  const { data: updated, error: updateError } = await supabase
    .from('Fabric')
    .update({
      length: body.length !== undefined ? body.length : (existing as Record<string, unknown>).length,
      width: body.width !== undefined ? body.width : (existing as Record<string, unknown>).width,
      additional_measuremnets: JSON.stringify(updatedMeta),
    })
    .eq('id', pieceId)
    .select()
    .single();

  if (updateError || !updated) throw new Error(updateError?.message ?? 'Failed to update piece');
  return rowToApiPiece(updated as Record<string, unknown>);
}

// ─── Fetch fabrics for a specific batch ──────────────────────────────────

/**
 * Returns all Fabric rows that belong to the given batch_id.
 * Used by the Virtual Try-On page to retrieve the correct fabric images.
 */
export async function getFabricsByBatchId(batchId: string): Promise<UserFabricPieceApi[]> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) throw new Error('Not signed in.');

  const { data: rows, error } = await supabase
    .from('Fabric')
    .select('*')
    .eq('user_id', session.user.id)
    .like('additional_measuremnets', `%"batch_id":"${batchId}"%`)
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);
  if (!rows || rows.length === 0) return [];

  return rows.map((r) => rowToApiPiece(r as Record<string, unknown>));
}

// ─── Delete an entire batch ───────────────────────────────────────────────

/**
 * Deletes all Fabric rows that belong to the given batch.
 * Since additional_measuremnets is a text column (not jsonb), we match
 * by searching for the batch_id string inside the JSON text.
 */
export async function deleteFabricBatch(batchId: string): Promise<void> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) throw new Error('Not signed in.');

  const { error } = await supabase
    .from('Fabric')
    .delete()
    .eq('user_id', session.user.id)
    .like('additional_measuremnets', `%"batch_id":"${batchId}"%`);

  if (error) throw new Error(error.message);
}
