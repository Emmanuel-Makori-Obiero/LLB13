// LawHub billing via CyberNet Payments (M-Pesa STK push).
// Backend: Supabase Edge Functions cybernet-checkout / cybernet-status,
// tables billing_plans / manual_payments / subscriptions (RLS own-read).
// Prices are always resolved server-side; this client only sends plan_code.
import { supabase } from "../data/repository";

export interface BillingPlan {
  code: string;
  name: string;
  price_kes: number;
  duration: string | null;
  limits: Record<string, { limit: number; period: string }>;
  library_full_access: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface PlanState {
  state: string; // active | free | grace | expired | none ...
  plan_code: string | null;
  plan_name: string | null;
  ends_at: string | null;
  limits: Record<string, { limit: number; period: string }> | null;
  library_full_access: boolean;
  has_pending_payment: boolean;
}

export interface CheckoutResult {
  status: "stk_sent" | "already_pending" | "dispatch_unknown" | string;
  payment_id?: string;
  order_id?: string;
  reference?: string | null;
  gateway_status?: string;
  amount_kes?: number;
  currency?: string;
  error?: string;
  http_status?: number;
}

export interface PaymentStatusResult {
  status: "completed" | "failed" | "cancelled" | "pending" | string;
  payment_id?: string;
  gateway_status?: string;
  result?: unknown;
  error?: string;
}

const FUNCTION_BASE = `${import.meta.env.VITE_SUPABASE_URL as string}/functions/v1`;

async function functionFetch<T>(
  name: string,
  payload: Record<string, unknown>,
): Promise<T> {
  if (!supabase)
    throw new Error("Billing is not configured on this deployment.");
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Please sign in before paying.");
  const res = await fetch(`${FUNCTION_BASE}/${name}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok && !body.status) {
    throw new Error(
      (body.error as string) ?? `Payment service error (${res.status}).`,
    );
  }
  return body as T;
}

/** Normalise a Kenyan phone to 07XXXXXXXX / 01XXXXXXXX for display + API. */
export function normalizeKePhone(raw: string): string | null {
  const d = (raw ?? "").replace(/[^0-9]/g, "");
  if (/^07\d{8}$/.test(d) || /^01\d{8}$/.test(d)) return d;
  if (/^254[17]\d{8}$/.test(d)) return "0" + d.slice(3);
  if (/^7\d{8}$/.test(d)) return "0" + d;
  if (/^1\d{8}$/.test(d)) return "0" + d;
  return null;
}

export async function fetchBillingPlans(): Promise<BillingPlan[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("billing_plans")
    .select(
      "code, name, price_kes, duration, limits, library_full_access, is_active, sort_order",
    )
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as BillingPlan[];
}

export async function fetchPlanState(): Promise<PlanState | null> {
  if (!supabase) return null;
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data, error } = await supabase.rpc("billing_plan_state", {
    p_user: auth.user.id,
  });
  if (error) throw new Error(error.message);
  return data as PlanState;
}

/** Start an M-Pesa STK push. Server resolves the price from the plan code. */
export async function startCyberNetCheckout(args: {
  plan_code: string;
  phone: string;
  promo_code?: string;
}): Promise<CheckoutResult> {
  const phone = normalizeKePhone(args.phone);
  if (!phone)
    throw new Error("Enter a valid Kenyan M-Pesa number, e.g. 0712345678.");
  return functionFetch<CheckoutResult>("cybernet-checkout", {
    plan_code: args.plan_code,
    phone,
    ...(args.promo_code ? { promo_code: args.promo_code } : {}),
  });
}

export async function fetchPaymentStatus(
  paymentId: string,
): Promise<PaymentStatusResult> {
  return functionFetch<PaymentStatusResult>("cybernet-status", {
    payment_id: paymentId,
  });
}

/**
 * Poll cybernet-status until a terminal state. Intervals follow CyberNet's
 * guidance (5s, 10s, 20s, then 30s). Stops early if `isCancelled()` flips.
 */
export async function pollPaymentStatus(
  paymentId: string,
  opts: {
    onUpdate?: (s: PaymentStatusResult) => void;
    isCancelled?: () => boolean;
    maxAttempts?: number;
  } = {},
): Promise<PaymentStatusResult> {
  const delays = [
    5000, 10000, 20000, 30000, 30000, 30000, 30000, 30000, 30000, 30000, 30000,
    30000,
  ];
  const max = Math.min(opts.maxAttempts ?? delays.length, delays.length);
  let last: PaymentStatusResult = { status: "pending", payment_id: paymentId };
  for (let i = 0; i < max; i += 1) {
    if (opts.isCancelled?.()) return last;
    await new Promise((r) => setTimeout(r, delays[i]));
    if (opts.isCancelled?.()) return last;
    try {
      last = await fetchPaymentStatus(paymentId);
    } catch (e) {
      last = {
        status: "pending",
        payment_id: paymentId,
        error: e instanceof Error ? e.message : "status check failed",
      };
    }
    opts.onUpdate?.(last);
    if (["completed", "failed", "cancelled"].includes(last.status)) return last;
  }
  return last;
}

export function formatKes(amount: number): string {
  return `KSh ${amount.toLocaleString("en-KE")}`;
}

export function describeDuration(plan: BillingPlan): string {
  if (plan.code === "free") return "Free forever";
  const d = (plan.duration ?? "").toLowerCase();
  if (d.includes("14")) return "14 days of full access";
  if (d.includes("mon")) {
    const n = parseInt(d, 10);
    return `${Number.isFinite(n) && n > 1 ? n : 1} month${n > 1 ? "s" : ""} of full access`;
  }
  if (d.includes("year")) return "1 year of full access";
  return plan.name;
}

/** Ends the signed-in user's paid plan immediately. No refund is issued. */
export async function cancelMyPlan(): Promise<void> {
  if (!supabase) throw new Error("Billing is not available right now.");
  const { error } = await supabase.rpc("billing_cancel_my_plan");
  if (error) throw new Error("Could not cancel the plan. Please try again.");
}
