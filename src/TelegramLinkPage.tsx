import { useEffect, useState } from "react";
import { Bot, Copy, Link2, ShieldCheck, Unlink } from "lucide-react";
import { supabase } from "./data/repository";

const TELEGRAM_BOT_URL = "https://t.me/lawhub_ke_bot";

export default function TelegramLinkPage() {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [linked, setLinked] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      if (!supabase) return;
      try {
        const { data, error } = await supabase.rpc("get_telegram_link_status");
        if (!active) return;
        if (error) setNotice("Could not check Telegram link status. You can still try unlinking below.");
        else setLinked(data === true);
      } catch {
        if (active) setNotice("Could not check Telegram link status. You can still try unlinking below.");
      }
    };
    void loadStatus();
    return () => { active = false; };
  }, []);

  const createCode = async () => {
    if (!supabase) return;
    setBusy(true);
    setNotice("");
    try {
      const { data, error } = await supabase.rpc("create_telegram_link_code");
      const payload = data as { code?: unknown } | null;
      if (error) setNotice(error.message);
      else if (!payload?.code || typeof payload.code !== "string") setNotice("LawHub did not return a linking code. Refresh the page and try again.");
      else setCode(payload.code);
    } catch {
      setNotice("Could not reach LawHub to generate a code. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const unlink = async () => {
    if (!supabase || !window.confirm("Unlink Telegram from your LawHub account and clear the bot’s saved conversation log for linked chats? Your LawHub account and other data will stay unchanged. You can link again later.")) return;
    setBusy(true);
    setNotice("");
    try {
      const { data, error } = await supabase.rpc("unlink_telegram_account");
      if (error) setNotice(error.message);
      else {
        setLinked(false);
        setCode("");
        setNotice(Number(data) > 0
          ? "Telegram is unlinked and its saved LawHub chat log is cleared. Generate a new code whenever you want to connect again."
          : "No linked Telegram chat was found. You can generate a fresh code below.");
      }
    } catch {
      setNotice("Could not reach LawHub to unlink Telegram. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (code) {
      try {
        await navigator.clipboard.writeText(`/link ${code}`);
        setNotice("Copied. Send the command to the LawHub Telegram bot.");
      } catch {
        setNotice("Copy was blocked by your browser. You can copy the /link command shown above.");
      }
    }
  };

  return <section className="developer-page">
    <div className="page-heading">
      <div>
        <div className="eyebrow">Personal assistant</div>
        <h1>Connect Telegram.</h1>
        <p>Link Telegram to your LawHub account so the assistant can answer account-specific questions and save the conversation securely.</p>
      </div>
      <Bot size={32} />
    </div>
    <div className="developer-grid">
      <div className="card card-pad">
        <div className="section-label"><ShieldCheck size={14} /> Secure account linking</div>
        <p role="status" aria-live="polite">Connection status: {linked === null ? "checking…" : linked ? "linked" : "not linked"}</p>
        <h2>Generate a one-time code</h2>
        <p>The code expires after 10 minutes and can be used once. Never share it publicly.</p>
        <div className="telegram-link-actions" style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <button type="button" className="primary-button" disabled={busy} onClick={() => void createCode()}>{busy ? "Working…" : "Generate Telegram code"}</button>
          <button type="button" className="danger-button" disabled={busy} onClick={() => void unlink()}><Unlink size={14} /> Unlink Telegram account</button>
        </div>
        {code && <div className="developer-secret-card" style={{ marginTop: 16 }}>
          <strong>{code}</strong>
          <code>/link {code}</code>
          <button type="button" className="secondary-button" onClick={() => void copy()}><Copy size={14} /> Copy command</button>
        </div>}
        {notice && <p className="field-hint" role="status" aria-live="polite">{notice}</p>}
      </div>
      <div className="card card-pad developer-security-card">
        <h2>After generating the code</h2>
        <p>Open the LawHub Telegram bot and send the copied command. The bot will confirm the account name and then use your existing LawHub permissions.</p>
        <p>To start over, unlink here and then generate a fresh code. Unlinking removes the connection and the bot’s saved conversation log for the linked chat.</p>
        <a className="secondary-button" href="https://t.me/lawhub_ke_bot" target="_blank" rel="noreferrer"><Link2 size={14} /> Open LawHub Telegram bot</a>
      </div>
    </div>
  </section>;
}
