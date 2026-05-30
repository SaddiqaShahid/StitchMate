import { getPrivateTryOnResults, savePrivateTryOnResult } from '@/lib/privateTryOnApi';

const LS_KEY = (userId: string) => `stichmate_profile_tryons_${userId}`;

export type ProfileTryOnItem = {
  id: string;
  tryon_output: string;
  input_image: string | null;
  created_at: string;
};

export async function saveTryOnToUserProfile(params: {
  userId: string;
  tryonOutput: string;
  inputImage?: string | null;
}): Promise<ProfileTryOnItem> {
  let record: ProfileTryOnItem;

  try {
    const saved = await savePrivateTryOnResult({
      user_id: params.userId,
      input_image: params.inputImage ?? null,
      tryon_output: params.tryonOutput,
    });
    record = {
      id: saved.id,
      tryon_output: saved.tryon_output,
      input_image: saved.input_image,
      created_at: saved.created_at,
    };
  } catch {
    record = {
      id: `local-${Date.now()}`,
      tryon_output: params.tryonOutput,
      input_image: params.inputImage ?? null,
      created_at: new Date().toISOString(),
    };
  }

  try {
    const existing = getLocalProfileTryOns(params.userId);
    const next = [record, ...existing.filter((x) => x.id !== record.id)].slice(0, 24);
    localStorage.setItem(LS_KEY(params.userId), JSON.stringify(next));
  } catch {
    /* quota */
  }

  return record;
}

export function getLocalProfileTryOns(userId: string): ProfileTryOnItem[] {
  try {
    const raw = localStorage.getItem(LS_KEY(userId));
    if (!raw) return [];
    return JSON.parse(raw) as ProfileTryOnItem[];
  } catch {
    return [];
  }
}

export async function getUserProfileTryOns(userId: string): Promise<ProfileTryOnItem[]> {
  const local = getLocalProfileTryOns(userId);
  try {
    const fromDb = await getPrivateTryOnResults(userId);
    if (fromDb.length === 0) return local;
    const merged = new Map<string, ProfileTryOnItem>();
    for (const item of fromDb) {
      merged.set(item.id, {
        id: item.id,
        tryon_output: item.tryon_output,
        input_image: item.input_image,
        created_at: item.created_at,
      });
    }
    for (const item of local) {
      if (!merged.has(item.id)) merged.set(item.id, item);
    }
    return Array.from(merged.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  } catch {
    return local;
  }
}
