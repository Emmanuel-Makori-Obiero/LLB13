import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { repository, supabase } from "./data/repository";
import {
  GLOBAL_MAINTENANCE_END_AT,
  PUBLIC_ACCESS_END_AT,
  isWebsiteInMaintenance,
  readGlobalMaintenanceControl,
  type GlobalMaintenanceControl,
} from "./lib/lawhubMaintenance";

type Props = { children: ReactNode };

function MaintenanceAdminSignIn({ onAuthorized }: { onAuthorized: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) throw signInError;
      const authorized = await repository.isSuperAdmin();
      if (!authorized) {
        await supabase.auth.signOut();
        throw new Error("This account does not have super-admin access.");
      }
      onAuthorized();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="maintenance-admin-form" onSubmit={(event) => void signIn(event)}>
      <label>
        Administrator email
        <input
          autoComplete="username"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label>
        Password
        <input
          autoComplete="current-password"
          type="password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      {error && <p className="maintenance-admin-error" role="alert">{error}</p>}
      <button className="maintenance-admin-submit" type="submit" disabled={busy}>
        {busy ? "Checking access…" : "Sign in as administrator"}
      </button>
    </form>
  );
}

export default function GlobalMaintenanceGate({ children }: Props) {
  const [control, setControl] = useState<GlobalMaintenanceControl | null>(null);
  const [statusReady, setStatusReady] = useState(false);
  const [statusUnavailable, setStatusUnavailable] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [showAdminSignIn, setShowAdminSignIn] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    const refreshStatus = async () => {
      if (!supabase) {
        if (active) {
          setStatusUnavailable(false);
          setStatusReady(true);
        }
        return;
      }
      try {
        const current = await readGlobalMaintenanceControl();
        if (!active) return;
        setControl(current);
        setStatusUnavailable(false);
      } catch (caught) {
        if (!active) return;
        console.error("Could not load LawHub service status:", caught);
        setStatusUnavailable(true);
      } finally {
        if (active) setStatusReady(true);
      }
    };

    const refreshAdminStatus = async (hasSession: boolean) => {
      if (!active) return;
      if (!hasSession) {
        setIsSuperAdmin(false);
        return;
      }
      try {
        setIsSuperAdmin(await repository.isSuperAdmin());
      } catch {
        setIsSuperAdmin(false);
      }
    };

    void refreshStatus();
    const client = supabase;
    if (!client) return () => { active = false; };

    void client.auth.getSession().then(({ data, error }) => {
      if (error) throw error;
      return refreshAdminStatus(Boolean(data.session?.user));
    }).catch(() => {
      if (active) setIsSuperAdmin(false);
    });

    const { data: authListener } = client.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => void refreshAdminStatus(Boolean(session?.user)), 0);
    });
    const channel = client
      .channel("lawhub-global-maintenance")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "lawhub_maintenance_control", filter: "id=eq.1" },
        () => void refreshStatus(),
      )
      .subscribe();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void refreshStatus();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      void client.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    const nextBoundaries = [
      PUBLIC_ACCESS_END_AT,
      GLOBAL_MAINTENANCE_END_AT,
      control?.override_until ? Date.parse(control.override_until) : NaN,
    ].filter((time) => Number.isFinite(time) && time > now);
    if (!nextBoundaries.length) return;
    const nextBoundary = Math.min(...nextBoundaries);
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.max(0, nextBoundary - now + 50),
    );
    return () => window.clearTimeout(timer);
  }, [control?.override_until, now]);

  const isClosed = !statusReady
    || (Boolean(supabase) && statusUnavailable)
    || (control
      ? isWebsiteInMaintenance(control, now)
      : !supabase && isWebsiteInMaintenance(null, now));

  if (!isClosed || isSuperAdmin) return <>{children}</>;

  return (
    <main className="maintenance-page" aria-labelledby="maintenance-title">
      <header className="maintenance-header">
        <div className="maintenance-brand">
          <img src="/brand/llb13-law-hub-logo.png" alt="LawHub logo" />
          <span className="maintenance-brand-copy">
            <strong>LAW STUDENT</strong>
            <small>COMMUNITY HUB</small>
          </span>
        </div>
      </header>
      <section className="maintenance-content">
        <p className="maintenance-kicker">Service update</p>
        <h1 id="maintenance-title">Maintenance in progress.</h1>
        <p className="maintenance-copy">
          LawHub is temporarily inactive for maintenance and is expected to return on Wednesday, December 16, 2026. We’re sorry for the interruption. Please check here for updates.
        </p>
        {Boolean(supabase) && (statusUnavailable || !control) && (
          <p className="maintenance-admin-error" role="status">
            We can’t verify the service status right now. Please try again shortly.
          </p>
        )}
      </section>
      <footer className="maintenance-footer">
        <span>LawHub · Kenya legal learning</span>
        {supabase && (
          <div className="maintenance-admin-recovery">
            {showAdminSignIn ? (
              <>
                <button
                  className="maintenance-admin-link"
                  type="button"
                  onClick={() => setShowAdminSignIn(false)}
                >
                  Close administrator sign-in
                </button>
                <MaintenanceAdminSignIn onAuthorized={() => setIsSuperAdmin(true)} />
              </>
            ) : (
              <button
                className="maintenance-admin-link"
                type="button"
                onClick={() => setShowAdminSignIn(true)}
              >
                Administrator sign-in
              </button>
            )}
          </div>
        )}
      </footer>
    </main>
  );
}
