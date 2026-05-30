import { supabase } from '@/integrations/supabase/client';

// ─── Types ────────────────────────────────────────────────────────────────────

export type OrderStatus =
  | 'posted_for_bidding'
  | 'bidding'
  | 'accepted'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type BidStatus = 'pending' | 'customer_countered' | 'accepted' | 'rejected';

export interface Order {
  id: string;
  user_id: string;
  fabric_batch_id: string | null;
  design_result_id: string | null;
  selected_design_names: string | null;
  design_description: string | null;
  neckline: string | null;
  tryon_image_data: string | null;
  fabric_summary: string | null;
  order_notes: string | null;
  order_source: 'AI_DESIGN' | 'MANUAL' | null;
  delivery_preference: string | null;
  preferred_delivery_date: string | null;
  status: OrderStatus;
  accepted_bid_id: string | null;
  created_at: string;
  updated_at: string;
  bids?: OrderBid[];
}

export interface OrderBid {
  id: string;
  order_id: string;
  tailor_id: string;
  tailor_name: string | null;
  tailor_shop_name: string | null;
  amount: number;
  estimated_days: number;
  message: string | null;
  status: BidStatus;
  counter_amount: number | null;
  counter_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConfirmedOrder {
  id: string;
  order_id: string;
  bid_id: string;
  user_id: string;
  tailor_id: string;
  tailor_name: string | null;
  tailor_shop_name: string | null;
  final_amount: number;
  selected_design_names: string | null;
  design_description: string | null;
  neckline: string | null;
  fabric_batch_id: string | null;
  fabric_summary: string | null;
  chest: number | null;
  waist: number | null;
  hips: number | null;
  garment_length: number | null;
  shoulder: number | null;
  sleeves: string | null;
  measurement_neckline: string | null;
  measurement_notes: string | null;
  logistics_type: string | null;
  delivery_address: string | null;
  payment_method: string | null;
  payment_status: string;
  status: string;
  preferred_delivery_date: string | null;
  estimated_delivery_date: string | null;
  created_at: string;
}

export interface PostOrderInput {
  user_id: string;
  fabric_batch_id?: string | null;
  design_result_id?: string | null;
  selected_design_names?: string | null;
  design_description?: string | null;
  neckline?: string | null;
  tryon_image_data?: string | null;
  fabric_summary?: string | null;
  order_notes?: string | null;
  order_source?: 'AI_DESIGN' | 'MANUAL';
  delivery_preference?: string;
  preferred_delivery_date?: string | null;
}

export interface SubmitBidInput {
  order_id: string;
  tailor_id: string;
  tailor_name?: string | null;
  tailor_shop_name?: string | null;
  amount: number;
  estimated_days: number;
  message?: string | null;
}

export interface CreateConfirmedOrderInput {
  order_id: string;
  bid_id: string;
  user_id: string;
  tailor_id: string;
  tailor_name?: string | null;
  tailor_shop_name?: string | null;
  final_amount: number;
  selected_design_names?: string | null;
  design_description?: string | null;
  neckline?: string | null;
  fabric_batch_id?: string | null;
  fabric_summary?: string | null;
  chest?: number | null;
  waist?: number | null;
  hips?: number | null;
  garment_length?: number | null;
  shoulder?: number | null;
  sleeves?: string | null;
  measurement_neckline?: string | null;
  measurement_notes?: string | null;
  logistics_type?: string | null;
  delivery_address?: string | null;
  payment_method?: string | null;
  preferred_delivery_date?: string | null;
}

// ─── Order functions ──────────────────────────────────────────────────────────

/** Post a new order to the marketplace. */
export async function postOrder(input: PostOrderInput): Promise<Order> {
  const payload = { ...input, status: 'posted_for_bidding' };

  const firstAttempt = await supabase
    .from('orders')
    .insert([payload])
    .select()
    .single();

  if (!firstAttempt.error) {
    return firstAttempt.data as Order;
  }

  // Backward compatibility: if DB is not migrated yet, retry without order_source.
  if (input.order_source && firstAttempt.error.message?.toLowerCase().includes('order_source')) {
    const { order_source: _removed, ...legacyPayload } = payload;
    const retry = await supabase
      .from('orders')
      .insert([legacyPayload])
      .select()
      .single();
    if (retry.error) throw retry.error;
    return retry.data as Order;
  }

  throw firstAttempt.error;
}

/** Fetch all orders for a customer, with their bids. */
export async function getUserOrders(userId: string): Promise<Order[]> {
  const { data: orders, error } = await supabase
    .from('orders')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  if (!orders || orders.length === 0) return [];

  const orderIds = orders.map((o: Order) => o.id);
  const { data: bids, error: bidsError } = await supabase
    .from('order_bids')
    .select('*')
    .in('order_id', orderIds)
    .order('created_at', { ascending: true });
  if (bidsError) throw bidsError;

  return orders.map((o: Order) => ({
    ...o,
    bids: (bids ?? []).filter((b: OrderBid) => b.order_id === o.id),
  }));
}

/** Fetch all orders that are open for bidding (for tailor marketplace). */
export async function getMarketplaceOrders(): Promise<Order[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .in('status', ['posted_for_bidding', 'bidding'])
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Order[];
}

/** Fetch a single order with all its bids. */
export async function getOrderWithBids(orderId: string): Promise<Order | null> {
  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single();
  if (error) return null;

  const { data: bids } = await supabase
    .from('order_bids')
    .select('*')
    .eq('order_id', orderId)
    .order('created_at', { ascending: true });

  return { ...order, bids: bids ?? [] } as Order;
}

// ─── Bid functions ────────────────────────────────────────────────────────────

/** Tailor submits a bid. Auto-updates order status to 'bidding'. */
export async function submitBid(input: SubmitBidInput): Promise<OrderBid> {
  const { data, error } = await supabase
    .from('order_bids')
    .insert([input])
    .select()
    .single();
  if (error) throw error;

  await supabase
    .from('orders')
    .update({ status: 'bidding', updated_at: new Date().toISOString() })
    .eq('id', input.order_id);

  return data as OrderBid;
}

/** Check if a tailor already has an active bid on an order. */
export async function getTailorBidForOrder(orderId: string, tailorId: string): Promise<OrderBid | null> {
  const { data } = await supabase
    .from('order_bids')
    .select('*')
    .eq('order_id', orderId)
    .eq('tailor_id', tailorId)
    .neq('status', 'rejected')
    .order('created_at', { ascending: false })
    .limit(1)
    .single();
  return (data as OrderBid) ?? null;
}

/** Fetch all bids submitted by a tailor (for tailor's view). */
export async function getTailorBids(tailorId: string): Promise<(OrderBid & { order?: Order })[]> {
  const { data: bids, error } = await supabase
    .from('order_bids')
    .select('*')
    .eq('tailor_id', tailorId)
    .neq('status', 'rejected')
    .order('created_at', { ascending: false });
  if (error) throw error;
  if (!bids || bids.length === 0) return [];

  const orderIds = [...new Set(bids.map((b: OrderBid) => b.order_id))];
  const { data: orders } = await supabase
    .from('orders')
    .select('*')
    .in('id', orderIds);

  return bids.map((b: OrderBid) => ({
    ...b,
    order: (orders ?? []).find((o: Order) => o.id === b.order_id),
  }));
}

/** Customer sends a counter-offer on a specific bid. */
export async function counterBid(
  bidId: string,
  counterAmount: number,
  counterMessage: string
): Promise<void> {
  const { error } = await supabase
    .from('order_bids')
    .update({
      status: 'customer_countered',
      counter_amount: counterAmount,
      counter_message: counterMessage,
      updated_at: new Date().toISOString(),
    })
    .eq('id', bidId);
  if (error) throw error;
}

/** Customer accepts a tailor bid. Updates both bid and order status. */
export async function acceptBid(bidId: string, orderId: string): Promise<void> {
  const { error: bidError } = await supabase
    .from('order_bids')
    .update({ status: 'accepted', updated_at: new Date().toISOString() })
    .eq('id', bidId);
  if (bidError) throw bidError;

  const { error: orderError } = await supabase
    .from('orders')
    .update({
      status: 'accepted',
      accepted_bid_id: bidId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', orderId);
  if (orderError) throw orderError;

  // Reject all other bids for this order
  await supabase
    .from('order_bids')
    .update({ status: 'rejected', updated_at: new Date().toISOString() })
    .eq('order_id', orderId)
    .neq('id', bidId);
}

/** Tailor accepts a customer counter-offer. Same flow as acceptBid. */
export async function acceptCounter(bidId: string, orderId: string): Promise<void> {
  await acceptBid(bidId, orderId);
}

/** Tailor rejects a bid (when they want to withdraw or respond to counter). */
export async function rejectBid(bidId: string): Promise<void> {
  const { error } = await supabase
    .from('order_bids')
    .update({ status: 'rejected', updated_at: new Date().toISOString() })
    .eq('id', bidId);
  if (error) throw error;
}

// ─── Confirmed Order functions ────────────────────────────────────────────────

/** After customer completes booking+payment, create confirmed order. */
export async function createConfirmedOrder(
  input: CreateConfirmedOrderInput
): Promise<ConfirmedOrder> {
  const { data, error } = await supabase
    .from('confirmed_orders')
    .insert([{ ...input, payment_status: 'paid', status: 'pending' }])
    .select()
    .single();
  if (error) throw error;

  // Update parent order status to confirmed
  await supabase
    .from('orders')
    .update({ status: 'confirmed', updated_at: new Date().toISOString() })
    .eq('id', input.order_id);

  return data as ConfirmedOrder;
}

/** Tailor fetches their confirmed/pending orders. */
export async function getTailorConfirmedOrders(tailorId: string): Promise<ConfirmedOrder[]> {
  const { data, error } = await supabase
    .from('confirmed_orders')
    .select('*')
    .eq('tailor_id', tailorId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as ConfirmedOrder[];
}

/** Customer fetches their confirmed orders. */
export async function getUserConfirmedOrders(userId: string): Promise<ConfirmedOrder[]> {
  const { data, error } = await supabase
    .from('confirmed_orders')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as ConfirmedOrder[];
}

/** Tailor updates status of a confirmed order (e.g., in_progress, completed). */
export async function updateConfirmedOrderStatus(
  confirmedOrderId: string,
  status: string
): Promise<void> {
  const { error } = await supabase
    .from('confirmed_orders')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', confirmedOrderId);
  if (error) throw error;
}

/** Fetch tailor's shop name from tailor_applications. */
export async function getTailorShopName(tailorId: string): Promise<string | null> {
  const { data } = await supabase
    .from('tailor_applications')
    .select('shop_name')
    .eq('user_id', tailorId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();
  return data?.shop_name ?? null;
}

/** Get order counts by status for a user (for dashboard stats). */
export async function getUserOrderStats(userId: string): Promise<{
  total: number;
  active: number;
  completed: number;
}> {
  const { data } = await supabase
    .from('orders')
    .select('status')
    .eq('user_id', userId);
  const all = data ?? [];
  return {
    total: all.length,
    active: all.filter((o: { status: string }) =>
      ['posted_for_bidding', 'bidding', 'accepted', 'confirmed', 'in_progress'].includes(o.status)
    ).length,
    completed: all.filter((o: { status: string }) => o.status === 'completed').length,
  };
}

/** Get tailor's order stats from confirmed_orders. */
export async function getTailorOrderStats(tailorId: string): Promise<{
  total: number;
  pending: number;
  completed: number;
}> {
  const { data } = await supabase
    .from('confirmed_orders')
    .select('status')
    .eq('tailor_id', tailorId);
  const all = data ?? [];
  return {
    total: all.length,
    pending: all.filter((o: { status: string }) =>
      ['pending', 'in_progress'].includes(o.status)
    ).length,
    completed: all.filter((o: { status: string }) => o.status === 'completed').length,
  };
}
