import { useEffect, useState } from "react";
import { Check, Copy, KeyRound, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { supabase } from "./data/repository";

const SCOPES = [
  { id: "materials:read", label: "Read permitted materials", description: "List and retrieve material metadata that your account can access." },
  { id: "ai:generate", label: "Generate AI responses", description: "Use LawHub AI endpoints with permitted source material." },
  { id: "notes:write", label: "Create notes and summaries", description: "Create source-grounded notes, summaries, and study outputs." },
  { id: "usage:read", label: "Read usage", description: "View requests and quota information for this key." },
] as const;

type ApiKeyRow = { id: string; name: string; key_prefix: string; scopes: string[]; created_at: string; last_used_at: string | null; expires_at: string | null; revoked_at: string | null };
type CreatedKey = { api_key: string; name: string; scopes: string[]; expires_at: string | null };

const dateLabel = (value: string | null) => value ? new Date(value).toLocaleDateString("en-GB", { dateStyle: "medium" }) : "Never";

export default function ApiKeysPage() {
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [name, setName] = useState("");
  const [selectedScopes, setSelectedScopes] = useState<string[]>(["materials:read", "ai:generate"]);
  const [expires, setExpires] = useState("never");
  const [created, setCreated] = useState<CreatedKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const load = async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from("api_keys").select("id,name,key_prefix,scopes,created_at,last_used_at,expires_at,revoked_at").order("created_at", { ascending: false });
    if (error) setNotice(error.message); else setKeys((data ?? []) as ApiKeyRow[]);
  };
  useEffect(() => { void load(); }, []);

  const create = async () => {
    if (!supabase) return;
    setBusy(true); setNotice(""); setCreated(null);
    const expiresAt = expires === "never" ? null : new Date(Date.now() + Number(expires) * 86400000).toISOString();
    const { data, error } = await supabase.rpc("create_api_key", { p_name: name.trim() || "LawHub API key", p_scopes: selectedScopes, p_expires_at: expiresAt });
    if (error) setNotice(error.message);
    else { setCreated(data as CreatedKey); setName(""); await load(); }
    setBusy(false);
  };
  const revoke = async (id: string) => {
    if (!supabase || !window.confirm("Revoke this API key? Applications using it will stop working.")) return;
    setBusy(true);
    const { error } = await supabase.rpc("revoke_api_key", { p_key_id: id });
    if (error) setNotice(error.message); else await load();
    setBusy(false);
  };
  const copy = async () => { if (created) { await navigator.clipboard.writeText(created.api_key); setNotice("API key copied. Store it somewhere safe."); } };

  return <section className="developer-page">
    <div className="page-heading"><div><div className="eyebrow">Developer access</div><h1>API keys.</h1><p>Create keys for your own scripts and applications. LawHub stores only a hash, so the complete key is shown once.</p></div><KeyRound size={32} /></div>
    {created && <div className="card card-pad developer-secret-card"><div className="developer-secret-heading"><Check size={18} /><div><strong>Copy this key now</strong><span>For security, it will not be shown again.</span></div></div><code>{created.api_key}</code><button type="button" className="primary-button" onClick={() => void copy()}><Copy size={14} /> Copy API key</button></div>}
    <div className="developer-grid"><div className="card card-pad"><div className="section-label"><Plus size={14} /> Create a key</div><h2>Give your application access</h2><label>Key name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="My study app" maxLength={80} /></label><label>Expires<select value={expires} onChange={(event) => setExpires(event.target.value)}><option value="never">Never</option><option value="30">In 30 days</option><option value="90">In 90 days</option><option value="365">In 1 year</option></select></label><fieldset className="developer-scopes"><legend>Permissions</legend>{SCOPES.map((scope) => <label key={scope.id}><input type="checkbox" checked={selectedScopes.includes(scope.id)} onChange={(event) => setSelectedScopes((current) => event.target.checked ? [...current, scope.id] : current.filter((item) => item !== scope.id))} /><span><strong>{scope.label}</strong><small>{scope.description}</small></span></label>)}</fieldset><button type="button" className="primary-button" disabled={busy || selectedScopes.length === 0} onClick={() => void create()}>{busy ? "Creating…" : "Create API key"}</button></div><div className="card card-pad developer-security-card"><ShieldCheck size={22} /><h2>Keep keys private</h2><p>Do not paste an API key into a browser app, public GitHub repository, screenshot, or prompt. Use server-side environment variables such as <code>LAWHUB_API_KEY</code>.</p><p>Revoke a key immediately if it is exposed. Each key belongs only to your account and cannot grant access to another learner’s private documents.</p></div></div>
    <div className="card card-pad"><div className="section-label">Your keys</div><h2>Active and revoked keys</h2>{notice && <p className="connection-error">{notice}</p>}{keys.length === 0 ? <p className="field-hint">You have not created an API key yet.</p> : <div className="developer-key-list">{keys.map((key) => <article className={`developer-key-row ${key.revoked_at ? "revoked" : ""}`} key={key.id}><div><strong>{key.name}</strong><code>{key.key_prefix}••••••••</code><span>{key.scopes.join(" · ")} · Created {dateLabel(key.created_at)} · Expires {dateLabel(key.expires_at)}</span></div>{key.revoked_at ? <em>Revoked {dateLabel(key.revoked_at)}</em> : <button type="button" className="secondary-button" onClick={() => void revoke(key.id)} disabled={busy}><Trash2 size={14} /> Revoke</button>}</article>)}</div>}</div>
  </section>;
}
