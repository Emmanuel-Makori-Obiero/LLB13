import { useState } from "react";
import { Bot, Copy, ShieldCheck } from "lucide-react";
import { supabase } from "./data/repository";

export default function TelegramLinkPage() {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const createCode = async () => {
    if (!supabase) return;
    setBusy(true); setNotice("");
    const { data, error } = await supabase.rpc("create_telegram_link_code");
    const payload = data as { code?: unknown } | null;
    if (error) setNotice(error.message);
    else if (!payload?.code || typeof payload.code !== "string") setNotice("LawHub did not return a linking code. Refresh the page and try again.");
    else setCode(payload.code);
    setBusy(false);
  };
  const copy = async () => { if (code) { await navigator.clipboard.writeText(`/link ${code}`); setNotice("Copied. Send the command to the LawHub Telegram bot."); } };
  return <section className="developer-page"><div className="page-heading"><div><div className="eyebrow">Personal assistant</div><h1>Connect Telegram.</h1><p>Link Telegram to your LawHub account so the assistant can answer account-specific questions and save the conversation securely.</p></div><Bot size={32} /></div><div className="developer-grid"><div className="card card-pad"><div className="section-label"><ShieldCheck size={14} /> Secure account linking</div><h2>Generate a one-time code</h2><p>The code expires after 10 minutes and can be used once. Never share it publicly.</p><button type="button" className="primary-button" disabled={busy} onClick={() => void createCode()}>{busy ? "Generating…" : "Generate Telegram code"}</button>{code && <div className="developer-secret-card" style={{ marginTop: 16 }}><strong>{code}</strong><code>/link {code}</code><button type="button" className="secondary-button" onClick={() => void copy()}><Copy size={14} /> Copy command</button></div>}{notice && <p className="field-hint">{notice}</p>}</div><div className="card card-pad developer-security-card"><h2>After generating the code</h2><p>Open the LawHub Telegram bot and send the copied command. The bot will confirm the account name and then use your existing LawHub permissions.</p><p>It can later check your groups, shared materials, saved work, schedules, and personal AI conversation without exposing them to other Telegram users.</p></div></div></section>;
}
