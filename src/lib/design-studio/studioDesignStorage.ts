import { supabase } from '@/integrations/supabase/client';
import type { StudioGeneratedDesign } from './types';

const LS_PREFIX = 'stichmate_studio_design_v1';

export function studioDesignStorageKey(userId: string, resultId?: string): string {
  return resultId ? `${LS_PREFIX}_${userId}_${resultId}` : `${LS_PREFIX}_${userId}_latest`;
}

export function saveStudioDesignLocal(
  userId: string,
  design: StudioGeneratedDesign,
  resultId?: string
): void {
  try {
    localStorage.setItem(studioDesignStorageKey(userId, resultId), JSON.stringify(design));
    localStorage.setItem(studioDesignStorageKey(userId), JSON.stringify(design));
  } catch {
    /* quota */
  }
}

export function loadStudioDesignLocal(
  userId: string,
  resultId?: string
): StudioGeneratedDesign | null {
  try {
    const raw =
      (resultId && localStorage.getItem(studioDesignStorageKey(userId, resultId))) ||
      localStorage.getItem(studioDesignStorageKey(userId));
    if (!raw) return null;
    return JSON.parse(raw) as StudioGeneratedDesign;
  } catch {
    return null;
  }
}

/** Upload generated dress preview to Supabase Storage; returns public URL or null. */
export async function uploadStudioDesignImage(
  dataUrl: string,
  userId: string,
  resultId: string
): Promise<string | null> {
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const ext = blob.type.includes('png') ? 'png' : 'jpg';
    const path = `${userId}/studio-designs/${resultId}.${ext}`;

    const { error } = await supabase.storage
      .from('fabric-images')
      .upload(path, blob, { upsert: true, contentType: blob.type });

    if (error) {
      console.warn('[studioDesignStorage] upload failed:', error.message);
      return null;
    }

    const { data } = supabase.storage.from('fabric-images').getPublicUrl(path);
    return data.publicUrl;
  } catch (err) {
    console.warn('[studioDesignStorage] upload error:', err);
    return null;
  }
}
