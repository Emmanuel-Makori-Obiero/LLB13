import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "./data/repository";

type Promo = {
  id: string;
  code: string;
  percent_off: number;
  plan_code: string | null;
  max_redemptions: number | null;
  expires_at: string | null;
  is_active: boolean;
  used: number;
};
type Overview = {
  total: number;
  today: number;
  month: number;
  count: number;
  subscribers: number;
  monthly: { month: string; amount: number; payments: number }[];
  recent: {
    at: string;
    amount: number;
    plan: string;
    email: string | null;
    receipt: string | null;
  }[];
  promos: Promo[];
};
const PLANS: Record<string, string> = {
  "2w": "2 weeks",
  "1m": "1 month",
  "4m": "4 months",
  "1y": "1 year",
};
const kes = (value: number) => `KES ${Number(value).toLocaleString("en-KE")}`;

export default function AdminBilling({
  setNotice,
  summary,
}: {
  setNotice: (notice: string) => void;
  summary?: boolean;
}) {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [percent, setPercent] = useState("20");
  const [plan, setPlan] = useState("");
  const [max, setMax] = useState("");
  const [expires, setExpires] = useState("");

  const load = useCallback(async () => {
    if (!supabase) return;
    const { data: result, error: failed } = await supabase.rpc(
      "admin_billing_overview",
    );
    if (failed) setError(failed.message);
    else {
      setData(result as Overview);
      setError("");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    if (Number(percent) === 100 && !plan)
      return setNotice("A 100% code must be for one specific plan.");
    setBusy(true);
    const { error: failed } = await supabase.rpc("admin_create_promo", {
      p_code: code,
      p_percent: Number(percent),
      p_plan: plan || null,
      p_max: max ? Number(max) : null,
      p_expires: expires
        ? new Date(`${expires}T23:59:59+03:00`).toISOString()
        : null,
    });
    setBusy(false);
    if (failed)
      return setNotice(
        failed.code === "23505"
          ? "That code already exists."
          : "Could not create the code. Use 4 to 32 characters.",
      );
    setNotice(`Promo code ${code.trim().toUpperCase()} created.`);
    setCode("");
    setMax("");
    setExpires("");
    await load();
  };
  const toggle = async (promo: Promo) => {
    if (!supabase) return;
    const { error: failed } = await supabase.rpc("admin_set_promo_active", {
      p_id: promo.id,
      p_active: !promo.is_active,
    });
    if (failed) setNotice(failed.message);
    else await load();
  };

  if (summary) {
    return (
      <div className="card card-pad">
        <div className="card-header">
          <span className="section-label">Cashflow summary</span>
        </div>
        {error && <p className="field-hint">Could not load billing: {error}</p>}
        <div className="admin-summary">
          {data &&
            [
              ["Today", kes(data.today)],
              ["This month", kes(data.month)],
              ["Subscribers", data.subscribers],
              ["Payments", data.count],
            ].map(([label, value]) => (
              <div key={label}>
                <small>{label}</small>
                <strong>{value}</strong>
              </div>
            ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="card card-pad">
        <div className="card-header">
          <span className="section-label">Cashflow</span>
          <button
            type="button"
            className="secondary-button"
            onClick={() => void load()}
          >
            Refresh
          </button>
        </div>
        {error && <p className="field-hint">Could not load billing: {error}</p>}
        {data && (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                gap: 10,
              }}
            >
              {[
                ["Today", kes(data.today)],
                ["This month", kes(data.month)],
                ["All time", kes(data.total)],
                ["Payments", data.count],
                ["Active subscribers", data.subscribers],
              ].map(([label, value]) => (
                <div
                  key={label}
                  style={{
                    border: "1px solid var(--line)",
                    borderRadius: 10,
                    padding: 12,
                  }}
                >
                  <small className="quiet">{label}</small>
                  <div style={{ fontSize: 19, fontWeight: 800 }}>{value}</div>
                </div>
              ))}
            </div>
            <p className="field-hint">
              Money received from students, before gateway fees. Running costs
              are not included.
            </p>
            <h4>By month</h4>
            {data.monthly.map((row) => (
              <div className="row" key={row.month}>
                <span>
                  {row.month} · {row.payments} payments
                </span>
                <strong>{kes(row.amount)}</strong>
              </div>
            ))}
            <details>
              <summary>Recent payments ({data.recent.length})</summary>
              {data.recent.map((row, index) => (
                <div
                  className="row"
                  key={index}
                  style={{ flexWrap: "wrap", gap: 6 }}
                >
                  <span style={{ overflowWrap: "anywhere" }}>
                    {row.email ?? "Deleted account"} ·{" "}
                    {PLANS[row.plan] ?? row.plan} ·{" "}
                    {new Date(`${row.at}+03:00`).toLocaleDateString("en-KE")}
                    {row.receipt ? ` · ${row.receipt}` : ""}
                  </span>
                  <strong>{kes(row.amount)}</strong>
                </div>
              ))}
            </details>
          </>
        )}
      </div>

      <div className="card card-pad">
        <div className="card-header">
          <span className="section-label">Promo codes</span>
        </div>
        <form className="data-form" onSubmit={create}>
          <label>
            Code
            <input
              required
              minLength={4}
              maxLength={32}
              value={code}
              onChange={(event) =>
                setCode(event.target.value.toUpperCase().replace(/\s/g, ""))
              }
              placeholder="STUDENT20"
            />
          </label>
          <label>
            Percent off
            <input
              required
              type="number"
              min={1}
              max={100}
              value={percent}
              onChange={(event) => setPercent(event.target.value)}
            />
          </label>
          <label>
            Plan
            <select
              value={plan}
              onChange={(event) => setPlan(event.target.value)}
            >
              <option value="">Any paid plan</option>
              {Object.entries(PLANS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Maximum uses (blank for no limit)
            <input
              type="number"
              min={1}
              value={max}
              onChange={(event) => setMax(event.target.value)}
            />
          </label>
          <label>
            Last day (optional)
            <input
              type="date"
              value={expires}
              onChange={(event) => setExpires(event.target.value)}
            />
          </label>
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? "Creating…" : "Create code"}
          </button>
        </form>
        {data?.promos.map((promo) => (
          <div
            className="row"
            key={promo.id}
            style={{ flexWrap: "wrap", gap: 8 }}
          >
            <span>
              <strong>{promo.code}</strong> · {promo.percent_off}% off ·{" "}
              {promo.plan_code
                ? (PLANS[promo.plan_code] ?? promo.plan_code)
                : "any plan"}{" "}
              · used {promo.used}
              {promo.max_redemptions ? ` of ${promo.max_redemptions}` : ""}
              {promo.expires_at
                ? ` · ends ${new Date(promo.expires_at).toLocaleDateString("en-KE")}`
                : ""}
            </span>
            <button
              type="button"
              className="secondary-button"
              onClick={() => void toggle(promo)}
            >
              {promo.is_active ? "Turn off" : "Turn on"}
            </button>
          </div>
        ))}
        {data && !data.promos.length && (
          <p className="field-hint">No promo codes yet.</p>
        )}
      </div>
    </>
  );
}
