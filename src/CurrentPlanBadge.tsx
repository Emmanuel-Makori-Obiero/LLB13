import { useEffect, useState } from "react";
import { Crown } from "lucide-react";
import { fetchPlanState, type PlanState } from "./lib/billing";

/** Compact current-plan indicator for the Home greeting card. */
export default function CurrentPlanBadge({ onOpen }: { onOpen: () => void }) {
  const [state, setState] = useState<PlanState | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const next = await fetchPlanState();
        if (!cancelled) setState(next);
      } catch {
        /* greeting card works without billing state */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!state) return null;
  const isPaid = state.state === "active" && state.plan_code && state.plan_code !== "free";
  const planName = state.plan_name ?? state.plan_code ?? "Free";
  const ends = state.ends_at ? new Date(state.ends_at).toLocaleDateString("en-KE") : null;

  return (
    <button
      type="button"
      className={`current-plan-badge${isPaid ? " paid" : ""}`}
      onClick={onOpen}
      aria-label={`Current plan: ${planName}${ends ? `, ends ${ends}` : ""}. Open subscription`}
    >
      <Crown size={15} />
      <span>
        <small>{isPaid ? "Your plan" : "Current plan"}</small>
        <strong>
          {planName}
          {isPaid && ends ? ` · until ${ends}` : !isPaid ? " · forever" : ""}
        </strong>
      </span>
      <span className="current-plan-badge-action">{isPaid ? "View" : "Upgrade"}</span>
    </button>
  );
}
