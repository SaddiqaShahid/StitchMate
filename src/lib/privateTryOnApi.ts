import { supabase } from '@/integrations/supabase/client';

export interface PrivateTryOnRecord {
  id: string;
  user_id: string;
  input_image: string | null;
  tryon_output: string;
  accessories_applied: string[] | null;
  created_at: string;
}

export interface SavePrivateTryOnInput {
  user_id: string;
  input_image?: string | null;
  tryon_output: string;
  accessories_applied?: string[] | null;
}

export async function savePrivateTryOnResult(input: SavePrivateTryOnInput): Promise<PrivateTryOnRecord> {
  const { data, error } = await (supabase as any)
    .from('tryon_results_private')
    .insert([
      {
        user_id: input.user_id,
        input_image: input.input_image ?? null,
        tryon_output: input.tryon_output,
        accessories_applied: input.accessories_applied ?? null,
      },
    ])
    .select()
    .single();

  if (error) throw error;
  return data as PrivateTryOnRecord;
}

export async function getPrivateTryOnResults(userId: string): Promise<PrivateTryOnRecord[]> {
  const { data, error } = await (supabase as any)
    .from('tryon_results_private')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as PrivateTryOnRecord[];
}
