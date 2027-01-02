import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Crown,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import {
  cancelMyPlan,
  describeDuration,
  fetchBillingPlans,
  fetchPaymentStatus,
  fetchPlanState,
  formatKes,
  normalizeKePhone,
  pollPaymentStatus,
  startCyberNetCheckout,
  type BillingPlan,
  type PaymentStatusResult,
  type PlanState,
} from "./lib/billing";

type Phase =
  | "loading"
  | "ready"
  | "sending"
  | "awaiting_approval"
  | "completed"
  | "failed"
  | "error";

const LIMIT_LABELS: Record<string, string> = {
  ai_question: "AI questions",
  image: "Image generation",
  video: "Video generation",
  podcast: "Podcasts",
  exam_review: "Exam reviews",
  notes_review: "Notes reviews",
  transcription_seconds: "Transcription",
};

function limitLine(
  key: string,
  value: { limit: number; period: string },
): string {
  const label = LIMIT_LABELS[key] ?? key.replace(/_/g, " ");
  if (key === "transcription_seconds")
    return `${label}: ${Math.round(value.limit / 60)} min / ${value.period}`;
  return `${label}: ${value.limit} / ${value.period}`;
}

function planTagline(plan: BillingPlan): string {
  if (plan.code === "free")
    return "Start free — upgrade any time for full access";
  if (plan.code === "2w") return "Perfect for catching up before a deadline";
  if (plan.code === "1m") return "A full month of revision and practice";
  if (plan.code === "4m") return "Cover a whole semester without stopping";
  if (plan.code === "1y") return "The best value for the full academic year";
  return describeDuration(plan);
}

function isPopular(plan: BillingPlan): boolean {
  return plan.code === "1m";
}

const FAQS: { q: string; a: string }[] = [
  {
    q: "How do I pay?",
    a: "Choose a plan, enter your M-Pesa number, and press Subscribe. We send an M-Pesa prompt to your phone — enter your PIN to approve. Your plan activates immediately after payment is confirmed.",
  },
  {
    q: "Which plan should I choose?",
    a: "Start on Free if you only need a little help. 2 weeks suits a quick catch-up, 1 month covers a full revision cycle, 4 months covers a semester, and 1 year gives the best value across the academic year. You can renew or upgrade any time.",
  },
  {
    q: "What do I get with Premium?",
    a: "Higher daily and weekly limits on AI questions, image and video generation, podcasts, exam and notes reviews, and transcription — plus full access to the entire LawHub Library.",
  },
  {
    q: "I paid but my plan is not active yet. What should I do?",
    a: "Wait a moment for M-Pesa confirmation, then press “Check payment status” on this page. If it still doesn't activate after a few minutes, contact support with your M-Pesa receipt code.",
  },
];

export function SubscriptionCheckout({
  onActivated,
}: {
  onActivated?: () => void;
}) {
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [planState, setPlanState] = useState<PlanState | null>(null);
  const [selectedCode, setSelectedCode] = useState<string>("");
  const [phone, setPhone] = useState("");
  const [promo, setPromo] = useState("");
  const [phase, setPhase] = useState<Phase>("loading");
  const [notice, setNotice] = useState<string>("");
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number>(0);
  const cancelledRef = useRef(false);

  const selected = plans.find((p) => p.code === selectedCode) ?? null;
  const paidPlans = plans.filter((p) => p.price_kes > 0);
  const freePlan = plans.find((p) => p.price_kes === 0) ?? null;
  const displayPlans = [...(freePlan ? [freePlan] : []), ...paidPlans];

  const refreshState = useCallback(async () => {
    try {
      setPlanState(await fetchPlanState());
    } catch {
      /* state refresh is best-effort; checkout flow surfaces real errors */
    }
  }, []);

  useEffect(() => {
    cancelledRef.current = false;
    (async () => {
      try {
        const [planRows] = await Promise.all([
          fetchBillingPlans(),
          refreshState(),
        ]);
        setPlans(planRows);
        const preferred =
          planRows.find((p) => p.code === "1m") ??
          planRows.find((p) => p.price_kes > 0);
        if (preferred) setSelectedCode(preferred.code);
        setPhase("ready");
      } catch (e) {
        setNotice(
          e instanceof Error ? e.message : "Could not load subscription plans.",
        );
        setPhase("error");
      }
    })();
    return () => {
      cancelledRef.current = true;
    };
  }, [refreshState]);

  const watchPayment = useCallback(
    async (id: string) => {
      setPhase("awaiting_approval");
      const final = await pollPaymentStatus(id, {
        isCancelled: () => cancelledRef.current,
        onUpdate: (s: PaymentStatusResult) => {
          if (s.status === "completed") setPhase("completed");
        },
      });
      if (cancelledRef.current) return;
      if (final.status === "completed") {
        setPhase("completed");
        setNotice("Payment confirmed. Your subscription is now active.");
        await refreshState();
        onActivated?.();
      } else if (final.status === "failed" || final.status === "cancelled") {
        setPhase("failed");
        setNotice(
          final.status === "cancelled"
            ? "The payment prompt was cancelled. No charge was made — you can try again when ready."
            : "The payment did not complete. No charge was made — please check your M-Pesa message and try again.",
        );
      } else {
        setPhase("ready");
        setNotice(
          "Still waiting for M-Pesa confirmation. If you approved the prompt, wait a moment and press “Check payment status”.",
        );
      }
    },
    [onActivated, refreshState],
  );

  const pay = async (code?: string) => {
    const plan =
      (code ? plans.find((p) => p.code === code) : undefined) ?? selected;
    if (!plan) return;
    if (code) setSelectedCode(code);
    const normalized = normalizeKePhone(phone);
    if (!normalized) {
      setNotice(
        "Enter your M-Pesa number below first, e.g. 0712345678 — then press Subscribe again.",
      );
      setPhase("error");
      document.getElementById("lawhub-mpesa-phone")?.focus();
      return;
    }
    setPhase("sending");
    setNotice("");
    try {
      const res = await startCyberNetCheckout({
        plan_code: plan.code,
        phone: normalized,
        promo_code: promo.trim() || undefined,
      });
      if (res.status === "stk_sent" && res.payment_id) {
        setPaymentId(res.payment_id);
        setNotice(
          `Check your phone ${normalized} and enter your M-Pesa PIN to pay ${formatKes(res.amount_kes ?? plan.price_kes)}.`,
        );
        void watchPayment(res.payment_id);
      } else if (res.status === "already_pending" && res.payment_id) {
        setPaymentId(res.payment_id);
        setNotice(
          "A payment prompt is already in progress for this plan. Approve it on your phone, or check its status below.",
        );
        void watchPayment(res.payment_id);
      } else if (res.status === "dispatch_unknown") {
        setPaymentId(res.payment_id ?? null);
        setPhase("ready");
        setNotice(
          "We could not confirm the prompt was sent. Wait a moment, then press “Check payment status” before paying again — this avoids a duplicate charge.",
        );
      } else {
        throw new Error(
          res.error ?? "Could not start the payment. Please try again.",
        );
      }
    } catch (e) {
      setPhase("error");
      setNotice(
        e instanceof Error
          ? e.message
          : "Could not start the payment. Please try again.",
      );
    }
  };

  const recheck = async () => {
    if (!paymentId) return;
    setPhase("awaiting_approval");
    try {
      const s = await fetchPaymentStatus(paymentId);
      if (s.status === "completed") {
        setPhase("completed");
        setNotice("Payment confirmed. Your subscription is now active.");
        await refreshState();
        onActivated?.();
      } else if (s.status === "failed" || s.status === "cancelled") {
        setPhase("failed");
        setNotice(
          "That payment attempt did not complete. You can start a new one below.",
        );
      } else {
        setPhase("awaiting_approval");
        setNotice(
          "Still awaiting M-Pesa confirmation. Approve the prompt on your phone if you have not already.",
        );
        void watchPayment(paymentId);
      }
    } catch (e) {
      setPhase("error");
      setNotice(
        e instanceof Error ? e.message : "Could not check the payment status.",
      );
    }
  };

  const reset = () => {
    cancelledRef.current = true;
    setPhase("ready");
    setPaymentId(null);
    setNotice("");
    cancelledRef.current = false;
  };

  const busy = phase === "sending" || phase === "awaiting_approval";

  const [cancelling, setCancelling] = useState(false);
  const [cancelNote, setCancelNote] = useState("");
  const cancelPlan = async () => {
    if (
      !window.confirm(
        "Cancel your plan now? Paid access ends immediately, including any time bought in advance, and there is no automatic refund.",
      )
    )
      return;
    setCancelling(true);
    setCancelNote("");
    try {
      await cancelMyPlan();
      await refreshState();
      setCancelNote("Your plan has been cancelled.");
      onActivated?.();
    } catch (e) {
      setCancelNote(
        e instanceof Error ? e.message : "Could not cancel the plan.",
      );
    } finally {
      setCancelling(false);
    }
  };
  const canCancel =
    (planState?.state === "active" || planState?.state === "expiring") &&
    planState.plan_code !== "free";

  if (phase === "loading") {
    return (
      <div className="card card-pad subscription-checkout">
        <p className="field-hint">
          <Loader2 size={14} className="spin" /> Loading subscription plans…
        </p>
      </div>
    );
  }

  const isActivePaid =
    planState?.state === "active" &&
    planState.plan_code &&
    planState.plan_code !== "free";

  return (
    <div className="subscription-checkout subscription-pricing">
      <div className="subscription-pricing-head">
        <span className="section-label">
          <Crown size={14} /> LAWHUB PREMIUM
        </span>
        {isActivePaid && (
          <span className="subscription-active-badge">
            <CheckCircle2 size={14} />{" "}
            {planState?.plan_name ?? planState?.plan_code} active
            {planState?.ends_at
              ? ` until ${new Date(planState.ends_at).toLocaleDateString("en-KE")}`
              : ""}
          </span>
        )}
      </div>

      {planState && (
        <p className="field-hint subscription-current-plan">
          Current plan:{" "}
          <strong>
            {planState.plan_name ?? planState.plan_code ?? "Free"}
          </strong>
          {planState.has_pending_payment ? " · a payment is in progress" : ""}
        </p>
      )}

      {canCancel && (
        <button
          type="button"
          className="secondary-button"
          disabled={cancelling || busy}
          onClick={() => void cancelPlan()}
        >
          {cancelling ? "Cancelling…" : "Cancel my plan"}
        </button>
      )}
      {cancelNote && (
        <p className="field-hint" role="status">
          {cancelNote}
        </p>
      )}

      <div
        className="subscription-pricing-grid"
        role="radiogroup"
        aria-label="Choose a plan"
      >
        {displayPlans.map((plan) => {
          const popular = isPopular(plan);
          const isFree = plan.price_kes === 0;
          const isSelected = selectedCode === plan.code;
          const isCurrentPlan = planState?.plan_code === plan.code;
          return (
            <article
              key={plan.code}
              role="radio"
              aria-checked={isSelected}
              tabIndex={0}
              className={`subscription-price-card${popular ? " popular" : ""}${isFree ? " free" : ""}${isSelected ? " selected" : ""}`}
              onClick={() => setSelectedCode(plan.code)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedCode(plan.code);
                }
              }}
            >
              <div className="subscription-price-card-top">
                <span className="subscription-price-plan-name">
                  {plan.name} plan
                </span>
                {popular && (
                  <span className="subscription-popular-badge">
                    Most popular
                  </span>
                )}
                {isCurrentPlan && !popular && (
                  <span className="subscription-current-badge">
                    Current plan
                  </span>
                )}
              </div>
              <div className="subscription-price-amount">
                {formatKes(plan.price_kes)}
                <span className="subscription-price-duration">
                  {" "}
                  /{" "}
                  {isFree
                    ? "forever"
                    : describeDuration(plan)
                        .replace(" of full access", "")
                        .replace("Free forever", "forever")}
                </span>
              </div>
              <p className="subscription-price-tagline">{planTagline(plan)}</p>
              <ul className="subscription-price-features">
                {isFree ? (
                  <>
                    {Object.entries(plan.limits ?? {})
                      .filter(([, v]) => v.limit > 0)
                      .map(([key, value]) => (
                        <li key={key}>
                          <Check size={14} /> {limitLine(key, value)}
                        </li>
                      ))}
                    {Object.entries(plan.limits ?? {})
                      .filter(([, v]) => v.limit === 0)
                      .map(([key, value]) => (
                        <li key={key} className="locked">
                          <X size={14} />{" "}
                          {LIMIT_LABELS[key] ?? key.replace(/_/g, " ")}: Premium
                          only
                        </li>
                      ))}
                    <li className="locked">
                      <X size={14} /> Limited Library access (not full)
                    </li>
                  </>
                ) : (
                  <>
                    {plan.library_full_access && (
                      <li>
                        <Check size={14} /> Full LawHub Library access
                      </li>
                    )}
                    {Object.entries(plan.limits ?? {}).map(([key, value]) => (
                      <li key={key}>
                        <Check size={14} /> {limitLine(key, value)}
                      </li>
                    ))}
                  </>
                )}
              </ul>
              {isFree ? (
                <button
                  type="button"
                  className="subscription-subscribe-btn"
                  onClick={(e) => e.stopPropagation()}
                  disabled
                >
                  {isCurrentPlan ? "Your current plan" : "Free forever"}
                </button>
              ) : (
                <button
                  type="button"
                  className={`subscription-subscribe-btn${popular ? " dark" : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    void pay(plan.code);
                  }}
                  disabled={busy || phase === "completed"}
                >
                  {busy && isSelected ? (
                    <>
                      <Loader2 size={15} className="spin" /> Sending prompt…
                    </>
                  ) : (
                    <>
                      <Sparkles size={15} /> Subscribe
                    </>
                  )}
                </button>
              )}
              {isSelected && !isFree && (
                <p className="subscription-price-selected-note">
                  Selected — enter your M-Pesa number below
                </p>
              )}
            </article>
          );
        })}
      </div>

      <div className="subscription-pay-form">
        <div className="subscription-pay-form-grid">
          <label>
            M-Pesa phone number
            <input
              id="lawhub-mpesa-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              autoComplete="tel"
              placeholder="0712345678"
              disabled={busy}
            />
          </label>
          <label>
            Promo code <span className="field-hint">(optional)</span>
            <input
              value={promo}
              onChange={(e) => setPromo(e.target.value.toUpperCase())}
              placeholder="e.g. STUDENT10"
              disabled={busy}
            />
          </label>
        </div>

        {phase === "awaiting_approval" && (
          <p className="subscription-status pending" role="status">
            <Clock3 size={16} /> Waiting for M-Pesa approval on{" "}
            {normalizeKePhone(phone) ?? phone}… enter your PIN on the prompt we
            just sent.
          </p>
        )}
        {phase === "completed" && (
          <p className="subscription-status success" role="status">
            <CheckCircle2 size={16} /> Payment confirmed — your subscription is
            active.
          </p>
        )}
        {(phase === "failed" || phase === "error") && (
          <p className="subscription-status danger" role="alert">
            <XCircle size={16} /> {notice || "Payment failed."}
          </p>
        )}
        {notice &&
          phase !== "failed" &&
          phase !== "error" &&
          phase !== "completed" && (
            <p className="field-hint" role="status">
              {notice}
            </p>
          )}

        <div className="subscription-actions">
          {phase === "completed" ? (
            <button type="button" className="primary-button" onClick={reset}>
              Done
            </button>
          ) : (
            <>
              <button
                type="button"
                className="primary-button"
                onClick={() => void pay()}
                disabled={!selected || busy}
              >
                {phase === "sending" ? (
                  <>
                    <Loader2 size={16} className="spin" /> Sending prompt…
                  </>
                ) : selected ? (
                  <>Pay {formatKes(selected.price_kes)} with M-Pesa</>
                ) : (
                  "Choose a plan"
                )}
              </button>
              {paymentId && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => void recheck()}
                  disabled={phase === "sending"}
                >
                  Check payment status
                </button>
              )}
            </>
          )}
        </div>

        <p className="field-hint subscription-secure-note">
          <ShieldCheck size={14} /> Secure M-Pesa payment via CyberNet Payments.
          You approve every payment with your M-Pesa PIN on your phone — LawHub
          never sees your PIN.
        </p>
      </div>

      <div className="subscription-faq">
        <h3>Frequently asked questions</h3>
        {FAQS.map((faq, i) => (
          <div key={faq.q} className="subscription-faq-item">
            <button
              type="button"
              className="subscription-faq-q"
              aria-expanded={openFaq === i}
              onClick={() => setOpenFaq(openFaq === i ? -1 : i)}
            >
              <span>{faq.q}</span>
              <ChevronDown size={16} className={openFaq === i ? "open" : ""} />
            </button>
            {openFaq === i && <p className="subscription-faq-a">{faq.a}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
