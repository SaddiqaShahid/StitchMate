import { supabase } from '@/integrations/supabase/client';
import type { DesignAttributes } from '@/lib/design-studio/types';

export type DesignFeasibilityResult = {
  id: string;
  feasible: boolean;
  reason: string;
  design_description: string | null;
  selected_design_ids: string[];
  selected_design_names: string | null;
  neckline: string | null;
  meas_card_text: string | null;
  fabric_batch_id: string | null;
  created_at: string;
  generated_preview_url?: string | null;
  refined_prompt?: string | null;
  design_attributes?: DesignAttributes | null;
};

export async function saveDesignResult(params: {
  fabric_batch_id: string | null;
  feasible: boolean;
  reason: string;
  design_description: string;
  selected_design_ids: string[];
  selected_design_names: string;
  neckline: string;
  meas_card_text: string | null;
  generated_preview_url?: string | null;
  refined_prompt?: string | null;
  design_attributes?: DesignAttributes | null;
}): Promise<DesignFeasibilityResult | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user?.id) return null;

  const row: Record<string, unknown> = {
    user_id: session.user.id,
    fabric_batch_id: params.fabric_batch_id,
    feasible: params.feasible,
    reason: params.reason,
    design_description: params.design_description || null,
    selected_design_ids: JSON.stringify(params.selected_design_ids),
    selected_design_names: params.selected_design_names || null,
    neckline: params.neckline || null,
    meas_card_text: params.meas_card_text || null,
  };

  if (params.generated_preview_url != null) row.generated_preview_url = params.generated_preview_url;
  if (params.refined_prompt != null) row.refined_prompt = params.refined_prompt;
  if (params.design_attributes != null) {
    row.design_attributes = JSON.stringify(params.design_attributes);
  }

  const { data, error } = await supabase
    .from('design_feasibility_results')
    .insert(row)
    .select()
    .single();

  if (error) {
    console.error('[designResultsApi] save error:', error);
    const fallbackRow = { ...row };
    delete fallbackRow.generated_preview_url;
    delete fallbackRow.refined_prompt;
    delete fallbackRow.design_attributes;
    const { data: data2, error: error2 } = await supabase
      .from('design_feasibility_results')
      .insert(fallbackRow)
      .select()
      .single();
    if (error2) {
      console.error('[designResultsApi] save fallback error:', error2);
      return null;
    }
    return rowToResult(data2 as Record<string, unknown>);
  }

  return rowToResult(data as Record<string, unknown>);
}

export async function updateDesignResultGeneration(
  id: string,
  params: {
    generated_preview_url?: string | null;
    refined_prompt?: string | null;
    design_attributes?: DesignAttributes | null;
  }
): Promise<boolean> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user?.id) return false;

  const patch: Record<string, unknown> = {};
  if (params.generated_preview_url != null) patch.generated_preview_url = params.generated_preview_url;
  if (params.refined_prompt != null) patch.refined_prompt = params.refined_prompt;
  if (params.design_attributes != null) {
    patch.design_attributes = JSON.stringify(params.design_attributes);
  }

  const { error } = await supabase
    .from('design_feasibility_results')
    .update(patch)
    .eq('id', id)
    .eq('user_id', session.user.id);

  if (error) {
    console.warn('[designResultsApi] update generation fields failed:', error.message);
    return false;
  }
  return true;
}

export async function getLatestDesignResult(
  fabricBatchId: string | null
): Promise<DesignFeasibilityResult | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user?.id) return null;

  let query = supabase
    .from('design_feasibility_results')
    .select('*')
    .eq('user_id', session.user.id)
    .order('created_at', { ascending: false })
    .limit(1);

  if (fabricBatchId) {
    query = query.eq('fabric_batch_id', fabricBatchId);
  }

  const { data, error } = await query.maybeSingle();
  if (error || !data) return null;

  return rowToResult(data as Record<string, unknown>);
}

function rowToResult(row: Record<string, unknown>): DesignFeasibilityResult {
  let ids: string[] = [];
  try {
    ids = JSON.parse(row.selected_design_ids as string ?? '[]');
  } catch {
    ids = [];
  }

  let design_attributes: DesignAttributes | null = null;
  if (row.design_attributes) {
    try {
      design_attributes =
        typeof row.design_attributes === 'string'
          ? (JSON.parse(row.design_attributes) as DesignAttributes)
          : (row.design_attributes as DesignAttributes);
    } catch {
      design_attributes = null;
    }
  }

  return {
    id: row.id as string,
    feasible: Boolean(row.feasible),
    reason: row.reason as string,
    design_description: (row.design_description as string) || null,
    selected_design_ids: ids,
    selected_design_names: (row.selected_design_names as string) || null,
    neckline: (row.neckline as string) || null,
    meas_card_text: (row.meas_card_text as string) || null,
    fabric_batch_id: (row.fabric_batch_id as string) || null,
    created_at: row.created_at as string,
    generated_preview_url: (row.generated_preview_url as string) || null,
    refined_prompt: (row.refined_prompt as string) || null,
    design_attributes,
  };
}
