import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { Play, ShieldCheck, ShieldOff, Trash2, UserPlus } from "lucide-react";
import { repository, supabase } from "./data/repository";
import type { AdminAccount, Member, Unit } from "./data/types";
import { unitReps } from "./data/types";
import type { Lesson } from "./data/types";
import AdminTimetablePlanner from "./AdminTimetablePlanner";
import AdminOversight from "./AdminOversight";
import AdminEngagement from "./AdminEngagement";
import GroupLeadersAdmin from "./GroupLeadersAdmin";
import AdminKahootRooms from "./AdminKahootRooms";
import AdminClubPosters from "./AdminClubPosters";
import PlatformAppearanceAdmin from "./PlatformAppearanceAdmin";
import { extractText } from "./lib/ai";
import {
  getTelegramAccessLabel,
  getWebsiteAccessLabel,
  readGlobalMaintenanceControl,
  setGlobalMaintenanceMode,
  type GlobalMaintenanceControl,
  type GlobalMaintenanceMode,
} from "./lib/lawhubMaintenance";
import AdminBilling from "./AdminBilling";
import "./admin.css";

type Props = {
  units: Unit[];
  members: Member[];
  currentEmail: string;
  canManageAdmins: boolean;
  setNotice: (notice: string) => void;
  onUnitAdded?: (unit: Unit) => void;
  onUnitRemoved?: (id: string) => void;
  lessons: Lesson[];
  onTimetableApplied: (lessons: Lesson[]) => void;
  onOpenTestApp: () => void;
};
type OrganizerJob = {
  id: string;
  status: string;
  total: number;
  processed: number;
  succeeded: number;
  failed: number;
  last_error?: string | null;
  next_retry_at?: string | null;
};
type OrganizerRequest = Record<string, unknown>;

const TONES = [
  "#8F3E32",
  "#163A34",
  "#6E7D63",
  "#C96E52",
  "#536C75",
  "#9E7C46",
];
const splitUnits = (value: string) =>
  value
    .split("·")
    .map((part) => part.trim())
    .filter(Boolean);
const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "?";
const formatDate = (value: string | null) =>
  value
    ? new Date(value).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "never";

function GlobalServiceControls({
  setNotice,
}: {
  setNotice: (notice: string) => void;
}) {
  const [control, setControl] = useState<GlobalMaintenanceControl | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const current = await readGlobalMaintenanceControl();
        if (active) {
          setControl(current);
          setError("");
        }
      } catch (caught) {
        if (active)
          setError(
            caught instanceof Error
              ? caught.message
              : "Could not read service status.",
          );
      } finally {
        if (active) setLoading(false);
      }
    };
    void refresh();
    const client = supabase;
    if (!client)
      return () => {
        active = false;
      };
    const channel = client
      .channel("admin-lawhub-global-maintenance")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "lawhub_maintenance_control",
          filter: "id=eq.1",
        },
        () => void refresh(),
      )
      .subscribe();
    return () => {
      active = false;
      void client.removeChannel(channel);
    };
  }, []);

  const changeMode = async (mode: GlobalMaintenanceMode) => {
    if (busy) return;
    const confirmation =
      mode === "closed"
        ? "Close the LawHub website for everyone and make Telegram reply only with the maintenance notice?"
        : mode === "open"
          ? "Open the LawHub website and restore normal Telegram features for everyone?"
          : "Return to the scheduled access plan? Telegram will remain on its scheduled maintenance notice until Dec 16.";
    if (!window.confirm(confirmation)) return;
    setBusy(true);
    setError("");
    try {
      const next = await setGlobalMaintenanceMode(mode);
      setControl(next);
      setNotice(
        mode === "closed"
          ? "LawHub is now closed to everyone. The site and Telegram show the maintenance notice."
          : mode === "open"
            ? "LawHub and normal Telegram features are open to everyone."
            : "LawHub has returned to its scheduled access plan.",
      );
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : "Could not change service mode.";
      setError(message);
      setNotice(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      className="card card-pad"
      aria-labelledby="global-service-controls-title"
    >
      <div className="card-header">
        <span className="section-label" id="global-service-controls-title">
          Global service access
        </span>
        <span className="quiet">Super-admin control</span>
      </div>
      {loading ? (
        <p className="field-hint">Checking the shared service setting…</p>
      ) : control ? (
        <div className="field-hint" aria-live="polite">
          <div>
            <strong>Website:</strong> {getWebsiteAccessLabel(control)}
          </div>
          <div style={{ marginTop: 5 }}>
            <strong>Telegram:</strong> {getTelegramAccessLabel(control)}
          </div>
          {control.mode !== "auto" && control.override_until && (
            <div style={{ marginTop: 5 }}>
              This override expires{" "}
              {new Date(control.override_until).toLocaleString("en-KE", {
                timeZone: "Africa/Nairobi",
                dateStyle: "medium",
                timeStyle: "short",
              })}{" "}
              EAT, then the scheduled plan resumes.
            </div>
          )}
        </div>
      ) : null}
      {(error || (!loading && !control)) && (
        <div
          className="connection-error"
          role="alert"
          style={{ marginTop: 10 }}
        >
          <strong>Service setting unavailable</strong>
          <span>
            {error ||
              "Could not read the saved setting. No change has been made."}
          </span>
        </div>
      )}
      <p className="field-hint" style={{ marginTop: 12 }}>
        The shared switch is saved in Supabase. Closing stops public site access
        and puts Telegram in notice-only mode; opening restores normal access.
        Existing LawHub records remain stored. Temporary open/closed choices
        expire at 00:00 EAT on Dec 16, 2026.
      </p>
      <div className="admin-inline" style={{ marginTop: 12 }}>
        <button
          className="primary-button"
          type="button"
          disabled={busy || loading || !control}
          onClick={() => void changeMode("open")}
        >
          {busy ? "Saving…" : "Open all services"}
        </button>
        <button
          className="small-danger"
          type="button"
          disabled={busy || loading || !control}
          onClick={() => void changeMode("closed")}
        >
          Close for everyone
        </button>
        <button
          className="small-admin-action"
          type="button"
          disabled={busy || loading || !control}
          onClick={() => void changeMode("auto")}
        >
          Resume scheduled access
        </button>
      </div>
    </section>
  );
}

export default function AdminPage({
  units,
  members,
  currentEmail,
  canManageAdmins,
  setNotice,
  onUnitAdded,
  onUnitRemoved,
  lessons,
  onTimetableApplied,
  onOpenTestApp,
}: Props) {
  const [tab, setTab] = useState("overview");
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("Member");
  const [newSection, setNewSection] = useState<"A" | "B">("A");
  const [accountSearch, setAccountSearch] = useState("");
  const [accountUniversity, setAccountUniversity] = useState("all");
  const [unitName, setUnitName] = useState("");
  const [unitCode, setUnitCode] = useState("");
  const [organizerJob, setOrganizerJob] = useState<OrganizerJob | null>(null);
  const [organizerBusy, setOrganizerBusy] = useState(false);
  const [organizerMessage, setOrganizerMessage] = useState("");
  const invokeOrganizer = async (body: OrganizerRequest) => {
    if (!supabase)
      throw new Error("The organizer is not available in this environment.");
    let result = await supabase.functions.invoke("organize-library", { body });
    const status = Number(
      (result.error as { context?: { status?: number } } | null)?.context
        ?.status ?? 0,
    );
    if (
      status === 401 ||
      /non-2xx|unauthorized|session/i.test(result.error?.message ?? "")
    ) {
      const refreshed = await supabase.auth.refreshSession();
      if (!refreshed.error && refreshed.data.session) {
        result = await supabase.functions.invoke("organize-library", { body });
      } else {
        throw new Error(
          "Your admin session expired. Sign in again to resume the saved organizer job.",
        );
      }
    }
    return result;
  };
  useEffect(() => {
    let active = true;
    if (supabase)
      void invokeOrganizer({ action: "latest" })
        .then(({ data }) => {
          if (active && data?.job) {
            setOrganizerJob(data.job as OrganizerJob);
            setOrganizerMessage(
              data.job.status === "completed"
                ? "The last organization run is complete."
                : "Saved progress loaded. Press Organize Library to resume.",
            );
          }
        })
        .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  const extractOrganizerSample = async (): Promise<string | undefined> => {
    if (!supabase) return undefined;
    const { data: target } = await supabase
      .from("materials")
      .select("title,storage_path,mime_type,archive_path,organization_status")
      .not("archive_path", "is", null)
      .not("storage_path", "is", null)
      .eq("organization_status", "pending")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (!target?.storage_path) return undefined;
    const stored = await supabase.storage
      .from("materials")
      .download(target.storage_path);
    if (stored.error || !stored.data) return undefined;
    const filename =
      target.title.replace(/[^a-zA-Z0-9._-]/g, "-") || "past-paper.pdf";
    const file = new File([stored.data], filename, {
      type: target.mime_type || stored.data.type || "application/pdf",
    });
    const text = (await extractText(file)).trim();
    return text ? text.slice(0, 12000) : undefined;
  };
  const runOrganizer = async () => {
    if (!supabase || organizerBusy) return;
    setOrganizerBusy(true);
    setOrganizerMessage("Finding unfinished past papers…");
    try {
      const started = await invokeOrganizer({ action: "start" });
      if (started.error) throw started.error;
      let job = started.data.job as OrganizerJob;
      setOrganizerJob(job);
      while (
        job.status === "running" ||
        job.status === "queued" ||
        job.status === "paused"
      ) {
        const wait = Number(started.data.retry_after_seconds ?? 0);
        if (job.status === "paused" && wait > 0) {
          setOrganizerMessage(
            `Some AI models are temporarily unavailable. Waiting ${wait}s, then trying another eligible model…`,
          );
          await new Promise((resolve) =>
            window.setTimeout(resolve, wait * 1000),
          );
        }
        let textSample: string | undefined;
        try {
          textSample = await extractOrganizerSample();
        } catch {
          /* Fall back to the original file if local extraction fails. */
        }
        const step = await invokeOrganizer({
          action: "step",
          job_id: job.id,
          ...(textSample ? { text_sample: textSample } : {}),
        });
        if (step.error) throw step.error;
        job = step.data.job as OrganizerJob;
        setOrganizerJob(job);
        if (step.data.paused && step.data.retry_after_seconds) {
          setOrganizerMessage(
            `Some AI models are temporarily unavailable. Waiting ${step.data.retry_after_seconds}s, then trying another eligible model…`,
          );
          await new Promise((resolve) =>
            window.setTimeout(
              resolve,
              Number(step.data.retry_after_seconds) * 1000,
            ),
          );
        } else
          setOrganizerMessage(
            job.status === "completed"
              ? "Organization complete."
              : `Checking paper ${Math.min(job.processed + 1, job.total)} of ${job.total}…`,
          );
        if (job.status === "failed") break;
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "";
      setOrganizerMessage(
        /non-2xx|503|429|provider|model|gemini/i.test(message)
          ? "AI providers are temporarily unavailable. Your saved progress is safe; press Resume later."
          : message ||
              "The organizer stopped. Press Resume to continue from the saved checkpoint.",
      );
    } finally {
      setOrganizerBusy(false);
    }
  };
  const addUnit = async () => {
    if (!unitName.trim() || !unitCode.trim()) {
      setNotice("Enter the unit name and code.");
      return;
    }
    try {
      const created = await repository.adminCreateUnit({
        name: unitName.trim(),
        code: unitCode.trim(),
        lead: "To be assigned",
      });
      onUnitAdded?.(created);
      setUnitName("");
      setUnitCode("");
      setNotice(`${created.name} added.`);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not add unit.");
    }
  };
  const removeUnit = async (unit: Unit) => {
    if (
      !window.confirm(
        `Remove ${unit.name}? Materials and assignments keep their text but lose this unit.`,
      )
    )
      return;
    try {
      await repository.adminDeleteUnit(unit.id);
      onUnitRemoved?.(unit.id);
      setNotice(`${unit.name} removed.`);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not remove unit.");
    }
  };

  const run = useCallback(
    async (action: () => Promise<void>, success: string) => {
      try {
        await action();
        setNotice(success);
      } catch (caught) {
        setNotice(
          caught instanceof Error ? caught.message : "Something went wrong.",
        );
      }
    },
    [setNotice],
  );

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      setAccounts(await repository.adminListAccounts());
      setError("");
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not load accounts.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const accountUniversities = useMemo(
    () =>
      Array.from(
        new Set(
          accounts
            .map((account) => account.university)
            .filter((value): value is string => Boolean(value)),
        ),
      ).sort(),
    [accounts],
  );
  const visibleAccounts = useMemo(() => {
    const query = accountSearch.trim().toLowerCase();
    return accounts.filter((account) => {
      const haystack =
        `${account.display_name} ${account.email} ${account.university ?? ""}`.toLowerCase();
      return (
        (!query || haystack.includes(query)) &&
        (accountUniversity === "all" ||
          account.university === accountUniversity)
      );
    });
  }, [accounts, accountSearch, accountUniversity]);

  const removeAccount = (account: AdminAccount) => {
    if (account.is_primary_admin || (account.is_admin && !canManageAdmins)) {
      setNotice("Only the primary admin can remove another admin account.");
      return;
    }
    if (
      !window.confirm(
        `Remove ${account.display_name || account.email}? Their login, to-dos, media and uploaded files will be deleted permanently.`,
      )
    )
      return;
    void run(async () => {
      await repository.adminRemoveAccount(account.id);
      setAccounts((current) =>
        current.filter((item) => item.id !== account.id),
      );
    }, "Account removed.");
  };

  const toggleAccountAdmin = (account: AdminAccount) => {
    if (!canManageAdmins || account.is_primary_admin) return;
    const enabled = !account.is_admin;
    const label = account.display_name || account.email;
    const action = enabled
      ? "grant admin access to"
      : "remove admin access from";
    if (!window.confirm(`Are you sure you want to ${action} ${label}?`)) return;
    void run(
      async () => {
        await repository.adminSetAccountAdmin(account.id, enabled);
        setAccounts((current) =>
          current.map((item) =>
            item.id === account.id ? { ...item, is_admin: enabled } : item,
          ),
        );
      },
      enabled
        ? `Admin access granted to ${account.email}. It takes effect after they refresh or sign in again.`
        : `Admin access removed from ${account.email}.`,
    );
  };

  const toggleUnit = (member: Member, unitName: string) => {
    const current = splitUnits(member.units);
    const next = current.includes(unitName)
      ? current.filter((name) => name !== unitName)
      : [...current, unitName];
    void run(
      () =>
        repository.adminUpdateMember(member.name, { units: next.join(" · ") }),
      `${member.name}: units updated.`,
    );
  };

  const addMember = (event: FormEvent) => {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    void run(async () => {
      await repository.adminCreateMember({
        name,
        initials: initialsOf(name),
        role: newRole.trim() || "Member",
        units: "",
        progress: 0,
        tone: TONES[members.length % TONES.length],
        section: newSection,
      });
      setNewName("");
    }, `${name} added to the roster.`);
  };

  const removeMember = (member: Member) => {
    if (!window.confirm(`Remove ${member.name} from the roster?`)) return;
    void run(
      () => repository.adminDeleteMember(member.name),
      `${member.name} removed from the roster.`,
    );
  };

  const addableMembers = (unit: Unit) => {
    const current = unitReps(unit);
    return members
      .map((member) => member.name)
      .filter((name) => !current.includes(name));
  };
  const addRepresentative = (unit: Unit, name: string) => {
    if (!name) return;
    void run(
      () =>
        repository.adminUpdateUnitRepresentatives(unit.id, [
          ...unitReps(unit),
          name,
        ]),
      `${name} is now a representative for ${unit.name}.`,
    );
  };
  const removeRepresentative = (unit: Unit, name: string) => {
    void run(
      () =>
        repository.adminUpdateUnitRepresentatives(
          unit.id,
          unitReps(unit).filter((rep) => rep !== name),
        ),
      `${name} removed from ${unit.name}.`,
    );
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">Administration</div>
          <h1>Oversight.</h1>
          <p className="subheading">
            Manage accounts, timetables, units and the roster. Signed in as{" "}
            {currentEmail}.
          </p>
        </div>
        <button
          className="primary-button"
          type="button"
          onClick={onOpenTestApp}
        >
          <Play size={14} /> Open Admin Test App
        </button>
      </div>

      <nav className="admin-tabs" aria-label="Admin sections">
        {[
          ["overview", "Overview"],
          ...(canManageAdmins ? [["cashflow", "Cashflow"]] : []),
          ["students", "Students"],
          ["roster", "Roster"],
          ["timetables", "Timetables"],
          ["tools", "Tools"],
        ].map(([id, name]) => (
          <button
            type="button"
            key={id}
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
          >
            {name}
          </button>
        ))}
      </nav>
      <div className="admin-stack admin-tabbed">
        {tab === "overview" && canManageAdmins && (
          <div className="admin-panel">
            <AdminBilling setNotice={setNotice} summary />
          </div>
        )}
        <div className="admin-panel" hidden={tab !== "overview"}>
          <AdminEngagement />
        </div>
        {(tab === "overview" || tab === "students") && (
          <div className="admin-panel">
            <details className="card card-pad admin-collapsible" open>
              <summary className="admin-collapsible-summary">
                <span className="section-label">Registered students</span>
                <span className="quiet">
                  {loading ? "Loading…" : `${accounts.length} accounts`}
                </span>
              </summary>
              <div className="admin-collapsible-body">
                {error && (
                  <div className="connection-error">
                    <strong>Could not load accounts</strong>
                    <span>{error}</span>
                  </div>
                )}
                <p className="field-hint">
                  {canManageAdmins
                    ? "Only you, as the primary admin, can grant or revoke admin access. To promote someone, they need an existing verified account."
                    : "Admin access is managed by the primary admin."}
                </p>
                <div className="admin-account-filters">
                  <input
                    value={accountSearch}
                    onChange={(event) => setAccountSearch(event.target.value)}
                    placeholder="Search by name, email, or university"
                    aria-label="Search registered accounts"
                  />
                  <div
                    className="admin-chips"
                    role="group"
                    aria-label="Filter by university"
                  >
                    {["all", ...accountUniversities].map((university) => (
                      <button
                        type="button"
                        key={university}
                        aria-pressed={accountUniversity === university}
                        onClick={() => setAccountUniversity(university)}
                      >
                        {university === "all" ? "All universities" : university}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="row-list">
                  {visibleAccounts
                    .slice(0, tab === "overview" ? 5 : undefined)
                    .map((account) => {
                      const isSelf =
                        account.email.toLowerCase() ===
                        currentEmail.toLowerCase();
                      return (
                        <div className="row" key={account.id}>
                          <div className="type-mark">
                            {initialsOf(account.display_name || account.email)}
                          </div>
                          <div className="row-main">
                            <div className="row-title">
                              {account.display_name ||
                                account.email.split("@")[0]}
                            </div>
                            <div className="row-meta">
                              {account.email} ·{" "}
                              {account.university || "University not set"} ·
                              joined {formatDate(account.created_at)} · last
                              seen {formatDate(account.last_sign_in_at)}
                            </div>
                          </div>
                          <details className="admin-row-more">
                            <summary>View details</summary>
                            <div className="row-end">
                              {isSelf && (
                                <span className="chip green">You</span>
                              )}
                              {account.is_primary_admin && (
                                <span className="chip green">
                                  Primary admin
                                </span>
                              )}
                              {account.is_admin &&
                                !account.is_primary_admin && (
                                  <span className="chip green">Admin</span>
                                )}
                              {!account.is_admin &&
                                !account.is_primary_admin && (
                                  <span className="chip">Member</span>
                                )}
                              {canManageAdmins && !account.is_primary_admin && (
                                <button
                                  className={
                                    account.is_admin
                                      ? "small-danger"
                                      : "small-admin-action"
                                  }
                                  onClick={() => toggleAccountAdmin(account)}
                                  aria-label={`${account.is_admin ? "Remove admin access from" : "Make"} ${account.email}`}
                                >
                                  {account.is_admin ? (
                                    <ShieldOff size={12} />
                                  ) : (
                                    <ShieldCheck size={12} />
                                  )}
                                  {account.is_admin
                                    ? "Remove admin"
                                    : "Make admin"}
                                </button>
                              )}
                              {!isSelf &&
                              !account.is_primary_admin &&
                              (canManageAdmins || !account.is_admin) ? (
                                <button
                                  className="small-danger"
                                  onClick={() => removeAccount(account)}
                                >
                                  <Trash2 size={12} /> Remove
                                </button>
                              ) : null}
                            </div>
                          </details>
                        </div>
                      );
                    })}
                </div>
                {tab === "overview" && visibleAccounts.length > 5 && (
                  <button
                    type="button"
                    className="admin-view-all"
                    onClick={() => setTab("students")}
                  >
                    View all {visibleAccounts.length} students →
                  </button>
                )}
                {!loading && !accounts.length && !error && (
                  <div className="empty">No accounts yet.</div>
                )}
              </div>
            </details>
          </div>
        )}
        {tab === "cashflow" && canManageAdmins && (
          <div className="admin-panel">
            <AdminBilling setNotice={setNotice} />
          </div>
        )}
        {tab === "roster" && (
          <div className="admin-panel">
            <details className="card card-pad admin-collapsible">
              <summary className="admin-collapsible-summary">
                <span className="section-label">
                  Roster and unit assignments
                </span>
                <span className="quiet">{members.length} members</span>
              </summary>
              <div className="admin-collapsible-body">
                {members.map((member) => {
                  const assigned = splitUnits(member.units);
                  return (
                    <div className="admin-member" key={member.name}>
                      <div className="admin-member-head">
                        <div>
                          <div className="member-name">{member.name}</div>
                          <div className="member-role">
                            Section {member.section ?? "A"} · {member.role}
                          </div>
                        </div>
                        <div className="admin-inline">
                          <select
                            value={member.section ?? "A"}
                            onChange={(event) =>
                              void run(
                                () =>
                                  repository.adminUpdateMember(member.name, {
                                    section: event.target.value as "A" | "B",
                                  }),
                                `${member.name}: section updated.`,
                              )
                            }
                          >
                            <option value="A">Section A</option>
                            <option value="B">Section B</option>
                          </select>
                          <input
                            defaultValue={member.role}
                            aria-label={`Role for ${member.name}`}
                            onBlur={(event) => {
                              const role = event.target.value.trim();
                              if (role && role !== member.role)
                                void run(
                                  () =>
                                    repository.adminUpdateMember(member.name, {
                                      role,
                                    }),
                                  `${member.name}: role updated.`,
                                );
                            }}
                          />
                          <button
                            className="small-danger"
                            onClick={() => removeMember(member)}
                          >
                            <Trash2 size={12} /> Remove
                          </button>
                        </div>
                      </div>
                      <div className="unit-toggle-row">
                        {units.map((unit) => (
                          <button
                            key={unit.id}
                            className={`unit-toggle ${assigned.includes(unit.name) ? "on" : ""}`}
                            onClick={() => toggleUnit(member, unit.name)}
                          >
                            {unit.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {!members.length && (
                  <div className="empty">No one is on the roster yet.</div>
                )}

                <form
                  className="admin-inline"
                  style={{ marginTop: 18 }}
                  onSubmit={addMember}
                >
                  <input
                    required
                    value={newName}
                    onChange={(event) => setNewName(event.target.value)}
                    placeholder="New member name, e.g. Amina M."
                  />
                  <input
                    value={newRole}
                    onChange={(event) => setNewRole(event.target.value)}
                    placeholder="Role"
                  />
                  <select
                    value={newSection}
                    onChange={(event) =>
                      setNewSection(event.target.value as "A" | "B")
                    }
                  >
                    <option value="A">Section A</option>
                    <option value="B">Section B</option>
                  </select>
                  <button className="primary-button" type="submit">
                    <UserPlus size={13} style={{ verticalAlign: "middle" }} />{" "}
                    Add to roster
                  </button>
                </form>
              </div>
            </details>
            <details className="card card-pad admin-collapsible">
              <summary className="admin-collapsible-summary">
                <span className="section-label">
                  Units and unit representatives
                </span>
                <span className="quiet">{units.length} units</span>
              </summary>
              <div className="admin-collapsible-body">
                <div className="unit-add">
                  <input
                    placeholder="Unit name, e.g. Constitutional Law"
                    value={unitName}
                    onChange={(e) => setUnitName(e.target.value)}
                  />
                  <input
                    placeholder="Code, e.g. LAW 101"
                    value={unitCode}
                    onChange={(e) => setUnitCode(e.target.value)}
                  />
                  <button
                    className="primary-button"
                    onClick={() => void addUnit()}
                  >
                    Add unit
                  </button>
                </div>
                {units.length === 0 && (
                  <p className="field-hint">
                    No units yet. Add the first one above, then assign members
                    to it.
                  </p>
                )}
                <div className="row-list">
                  {units.map((unit) => (
                    <div className="row" key={unit.id}>
                      <div
                        className="type-mark"
                        style={{ borderTop: `3px solid ${unit.color}` }}
                      >
                        ↗
                      </div>
                      <div className="row-main">
                        <div className="row-title">{unit.name}</div>
                        <div className="row-meta">{unit.code}</div>
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 6,
                            marginTop: 8,
                          }}
                        >
                          {unitReps(unit).length === 0 && (
                            <span className="field-hint">
                              No representatives yet
                            </span>
                          )}
                          {unitReps(unit).map((name) => (
                            <span
                              className="chip"
                              key={name}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                              }}
                            >
                              {name}
                              <button
                                type="button"
                                aria-label={`Remove ${name} from ${unit.name}`}
                                onClick={() => removeRepresentative(unit, name)}
                                style={{
                                  border: 0,
                                  background: "transparent",
                                  cursor: "pointer",
                                  padding: 0,
                                  lineHeight: 1,
                                  fontSize: 14,
                                }}
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="row-end">
                        <select
                          className="admin-inline"
                          value=""
                          onChange={(event) =>
                            addRepresentative(unit, event.target.value)
                          }
                        >
                          <option value="">+ Add representative</option>
                          {addableMembers(unit).map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                        <button
                          className="icon-button"
                          aria-label={`Remove ${unit.name}`}
                          onClick={() => void removeUnit(unit)}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </details>
            {<GroupLeadersAdmin />}
          </div>
        )}
        <div className="admin-panel" hidden={tab !== "timetables"}>
          <AdminTimetablePlanner
            lessons={lessons}
            units={units}
            onApplied={onTimetableApplied}
            setNotice={setNotice}
          />
        </div>
        <div className="admin-panel" hidden={tab !== "tools"}>
          <GlobalServiceControls setNotice={setNotice} />
          <AdminKahootRooms setNotice={setNotice} />
          {canManageAdmins && <PlatformAppearanceAdmin setNotice={setNotice} />}
          <div className="card card-pad">
            <div className="card-header">
              <span className="section-label">Library organization</span>
              <span className="quiet">Admin only</span>
            </div>
            <p className="field-hint">
              Read each imported past paper itself and correct titles, units,
              course codes, exam sessions, years, and variants. Completed papers
              are skipped automatically; reloads and rate limits resume from the
              saved checkpoint.
            </p>
            <button
              className="primary-button"
              type="button"
              disabled={organizerBusy}
              onClick={() => void runOrganizer()}
            >
              <Play size={14} />{" "}
              {organizerBusy
                ? "Organizing…"
                : organizerJob?.status === "paused"
                  ? "Resume organization"
                  : "Organize Library"}
            </button>
            {organizerJob && (
              <div className="field-hint" style={{ marginTop: 12 }}>
                {organizerJob.processed} of {organizerJob.total} papers checked
                · {organizerJob.succeeded} corrected · {organizerJob.failed}{" "}
                failed ·{" "}
                {organizerJob.total
                  ? Math.round(
                      (organizerJob.processed / organizerJob.total) * 100,
                    )
                  : 100}
                %
              </div>
            )}
            {organizerMessage && (
              <div className="field-hint" style={{ marginTop: 6 }}>
                {organizerMessage}
              </div>
            )}
            {organizerJob?.status === "paused" && (
              <div className="field-hint" style={{ marginTop: 10 }}>
                The unavailable model was skipped. Saved progress will continue
                automatically after the retry delay.
              </div>
            )}
          </div>
          <AdminOversight />
          {canManageAdmins && <AdminClubPosters setNotice={setNotice} />}
        </div>
      </div>
    </>
  );
}
