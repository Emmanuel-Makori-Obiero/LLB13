import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowUpRight, CalendarDays, Check, ChevronDown, Copy, ExternalLink, FileImage,
  Instagram, Link2, LoaderCircle, MapPin, Plus, Save, ShieldCheck, Trash2, Users, X,
} from "lucide-react";
import { repository } from "./data/repository";
import type {
  LawClub, LawClubActivity, LawClubCommitteeMember, LawClubPublicPageData, LawClubRegistration,
} from "./data/types";
import "./clubs-feature.css";

type ClubsFeatureProps = { mode: "manage" | "public"; slug?: string; userId?: string | null };
type ClubForm = {
  name: string; university: string; tagline: string; description: string;
  website_url: string; instagram_url: string; logo_url: string; cover_url: string;
  member_registration_open: boolean; is_published: boolean;
};
type CommitteeDraft = { name: string; role: string; photo_url: string };
type ActivityDraft = {
  id?: string; title: string; summary: string; description: string; cover_url: string;
  starts_at: string; venue: string; is_published: boolean; is_featured: boolean; registration_open: boolean;
};
type RegistrationDraft = { name: string; email: string; phone: string; message: string };

const blankClub: ClubForm = {
  name: "", university: "", tagline: "", description: "", website_url: "", instagram_url: "",
  logo_url: "", cover_url: "", member_registration_open: false, is_published: false,
};
const blankActivity: ActivityDraft = {
  title: "", summary: "", description: "", cover_url: "", starts_at: "", venue: "",
  is_published: false, is_featured: false, registration_open: false,
};
const blankRegistration: RegistrationDraft = { name: "", email: "", phone: "", message: "" };
const text = (value: string | null | undefined) => value ?? "";
const toDateInput = (value: string | null) => {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  const local = new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};
const safeExternalUrl = (value: string | null | undefined): string | null => {
  if (!value?.trim()) return null;
  try {
    const parsed = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : null;
  } catch { return null; }
};
const formatDate = (value: string | null) => {
  if (!value) return "Date to be announced";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium", timeStyle: "short",
  }).format(date);
};
const asClubForm = (club: LawClub): ClubForm => ({
  name: club.name, university: club.university, tagline: text(club.tagline), description: text(club.description),
  website_url: text(club.website_url), instagram_url: text(club.instagram_url), logo_url: text(club.logo_url),
  cover_url: text(club.cover_url), member_registration_open: club.member_registration_open,
  is_published: club.is_published,
});
const committeeDrafts = (rows: LawClubCommitteeMember[]): CommitteeDraft[] => rows.map((person) => ({
  name: person.name, role: person.role, photo_url: text(person.photo_url),
}));
const errorMessage = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback;

export default function ClubsFeature({ mode, slug, userId: _userId }: ClubsFeatureProps) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [clubs, setClubs] = useState<LawClub[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [clubForm, setClubForm] = useState<ClubForm>(blankClub);
  const [committee, setCommittee] = useState<CommitteeDraft[]>([]);
  const [activities, setActivities] = useState<LawClubActivity[]>([]);
  const [registrations, setRegistrations] = useState<LawClubRegistration[]>([]);
  const [publicData, setPublicData] = useState<LawClubPublicPageData | null>(null);
  const [createDraft, setCreateDraft] = useState({ name: "", university: "", tagline: "", description: "", website_url: "", instagram_url: "" });
  const [savedLink, setSavedLink] = useState("");
  const [activityDraft, setActivityDraft] = useState<ActivityDraft | null>(null);
  const [joinDraft, setJoinDraft] = useState<RegistrationDraft>(blankRegistration);
  const [activityForms, setActivityForms] = useState<Record<string, RegistrationDraft>>({});

  const selectedClub = useMemo(() => clubs.find((club) => club.id === selectedId) ?? null, [clubs, selectedId]);
  const getShareLink = useCallback((club: LawClub) => `${window.location.origin}/clubs/${encodeURIComponent(club.slug)}`, []);

  const loadManageClub = useCallback(async (club: LawClub | null) => {
    if (!club) {
      setClubForm(blankClub); setCommittee([]); setActivities([]); setRegistrations([]); return;
    }
    setClubForm(asClubForm(club));
    const [nextActivities, nextRegistrations, nextCommittee] = await Promise.all([
      repository.getLawClubActivities(club.id), repository.getLawClubRegistrations(club.id),
      repository.getLawClubCommittee(club.id),
    ]);
    setActivities(nextActivities);
    setRegistrations(nextRegistrations);
    setCommittee(committeeDrafts(nextCommittee));
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setNotice(""); setSavedLink("");
    if (mode === "public") {
      if (!slug) { setPublicData(null); setError("This club link is missing its slug."); setLoading(false); return; }
      void repository.getPublicLawClubBySlug(slug).then((data) => {
        if (active) setPublicData(data);
      }).catch((caught: unknown) => {
        if (active) setError(errorMessage(caught, "Could not load this club page."));
      }).finally(() => { if (active) setLoading(false); });
    } else {
      void repository.getMyLawClubs().then(async (owned) => {
        if (!active) return;
        setClubs(owned);
        const initial = owned.find((club) => club.id === selectedId) ?? owned[0] ?? null;
        setSelectedId(initial?.id ?? "");
        if (initial) await loadManageClub(initial);
        else await loadManageClub(null);
      }).catch((caught: unknown) => {
        if (active) setError(errorMessage(caught, "Could not load your clubs."));
      }).finally(() => { if (active) setLoading(false); });
    }
    return () => { active = false; };
  // selectedId intentionally resolved from freshly loaded owned clubs here.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, slug, loadManageClub]);

  const refreshClubDetails = async (club: LawClub) => {
    await loadManageClub(club);
  };
  const createClub = async (event: FormEvent) => {
    event.preventDefault(); setBusy("create"); setError(""); setNotice("");
    try {
      const club = await repository.createLawClub({
        name: createDraft.name.trim(), university: createDraft.university.trim(), tagline: createDraft.tagline.trim(),
        description: createDraft.description.trim(), website_url: createDraft.website_url.trim(), instagram_url: createDraft.instagram_url.trim(),
      });
      setClubs((current) => [...current, club]); setSelectedId(club.id); setClubForm(asClubForm(club));
      setCommittee([]); setActivities([]); setRegistrations([]); setCreateDraft({ name: "", university: "", tagline: "", description: "", website_url: "", instagram_url: "" });
      const link = getShareLink(club); setSavedLink(link); setNotice("Club created and published. Your shareable page is ready—add images, leadership and activities any time.");
    } catch (caught) { setError(errorMessage(caught, "Could not create the club.")); }
    finally { setBusy(""); }
  };
  const selectClub = async (id: string) => {
    const next = clubs.find((club) => club.id === id) ?? null;
    setSelectedId(id); setError(""); setNotice(""); setBusy("select");
    try { await loadManageClub(next); } catch (caught) { setError(errorMessage(caught, "Could not load this club.")); }
    finally { setBusy(""); }
  };
  const updateClubField = <K extends keyof ClubForm>(key: K, value: ClubForm[K]) => setClubForm((current) => ({ ...current, [key]: value }));
  const saveProfile = async (event: FormEvent) => {
    event.preventDefault(); if (!selectedClub) return;
    setBusy("profile"); setError(""); setNotice("");
    try {
      const updated = await repository.updateLawClub(selectedClub.id, { ...clubForm,
        name: clubForm.name.trim(), university: clubForm.university.trim(), tagline: clubForm.tagline.trim(),
        description: clubForm.description.trim(), website_url: clubForm.website_url.trim(), instagram_url: clubForm.instagram_url.trim(),
        logo_url: clubForm.logo_url.trim(), cover_url: clubForm.cover_url.trim(),
      });
      setClubs((current) => current.map((club) => club.id === updated.id ? updated : club));
      setClubForm(asClubForm(updated)); setNotice("Club profile saved.");
    } catch (caught) { setError(errorMessage(caught, "Could not save the club profile.")); }
    finally { setBusy(""); }
  };
  const uploadAsset = async (file: File | undefined, apply: (url: string) => void, key: string) => {
    if (!file || !selectedClub) return;
    setBusy(key); setError(""); setNotice("");
    try { apply(await repository.uploadLawClubAsset(selectedClub.id, file)); setNotice("Image uploaded. Save your changes to apply it."); }
    catch (caught) { setError(errorMessage(caught, "Could not upload the image.")); }
    finally { setBusy(""); }
  };
  const saveCommittee = async () => {
    if (!selectedClub) return;
    setBusy("committee"); setError(""); setNotice("");
    try {
      const saved = await repository.saveLawClubCommittee(selectedClub.id, committee.map((person, index) => ({
        name: person.name.trim(), role: person.role.trim(), photo_url: person.photo_url.trim(), sort_order: index,
      })).filter((person) => person.name));
      setCommittee(saved.map((person) => ({ name: person.name, role: person.role, photo_url: text(person.photo_url) })));
      setNotice("Leadership team saved.");
    } catch (caught) { setError(errorMessage(caught, "Could not save the leadership team.")); }
    finally { setBusy(""); }
  };
  const saveActivity = async (event: FormEvent) => {
    event.preventDefault(); if (!selectedClub || !activityDraft) return;
    setBusy("activity"); setError(""); setNotice("");
    try {
      const saved = await repository.saveLawClubActivity({
        ...(activityDraft.id ? { id: activityDraft.id } : {}), club_id: selectedClub.id,
        title: activityDraft.title.trim(), summary: activityDraft.summary.trim(), description: activityDraft.description.trim(),
        cover_url: activityDraft.cover_url.trim(), starts_at: activityDraft.starts_at ? new Date(activityDraft.starts_at).toISOString() : "",
        venue: activityDraft.venue.trim(), is_published: activityDraft.is_published, is_featured: activityDraft.is_featured,
        registration_open: activityDraft.registration_open,
      });
      setActivities((current) => current.some((item) => item.id === saved.id) ? current.map((item) => item.id === saved.id ? saved : item) : [saved, ...current]);
      setActivityDraft(null); setNotice("Activity saved.");
    } catch (caught) { setError(errorMessage(caught, "Could not save the activity.")); }
    finally { setBusy(""); }
  };
  const deleteActivity = async (activity: LawClubActivity) => {
    if (!selectedClub || !window.confirm(`Delete “${activity.title}”? This cannot be undone.`)) return;
    setBusy(`delete-${activity.id}`); setError(""); setNotice("");
    try { await repository.deleteLawClubActivity(selectedClub.id, activity.id); setActivities((current) => current.filter((item) => item.id !== activity.id)); setNotice("Activity deleted."); }
    catch (caught) { setError(errorMessage(caught, "Could not delete the activity.")); }
    finally { setBusy(""); }
  };
  const copyLink = async (club: LawClub) => {
    const link = getShareLink(club); setSavedLink(link);
    try { await navigator.clipboard.writeText(link); setNotice("Public link copied to clipboard."); }
    catch { setNotice("Select and copy the public link shown below."); }
  };
  const submitRegistration = async (event: FormEvent, kind: "member" | "activity", activityId: string | null, form: RegistrationDraft, reset: () => void) => {
    event.preventDefault();
    if (!publicData) return;
    const key = activityId ?? "member"; setBusy(`register-${key}`); setError(""); setNotice("");
    try {
      await repository.submitLawClubRegistration({ club_id: publicData.club.id, activity_id: activityId, kind,
        name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), message: form.message.trim() });
      reset(); setNotice(kind === "member" ? "Your membership request has been sent to the club." : "Your activity registration has been sent to the club.");
    } catch (caught) { setError(errorMessage(caught, "Could not send your request. Please try again.")); }
    finally { setBusy(""); }
  };

  if (mode === "public") {
    const data = publicData;
    if (loading) return <div className="lc-shell"><div className="lc-state" role="status"><LoaderCircle className="lc-spin" size={20} /> Loading club page…</div></div>;
    if (error && !data) return <div className="lc-shell"><div className="lc-state lc-state-error" role="alert">{error}</div></div>;
    if (!data) return <div className="lc-shell"><div className="lc-state"><Users size={22} /><h1>Club not found</h1><p>This club page may have moved or is not available publicly.</p></div></div>;
    const { club } = data;
    const publicActivities = data.activities.filter((activity) => activity.is_published && (!activity.starts_at || new Date(activity.starts_at).getTime() >= Date.now())).sort((a, b) => (a.starts_at ?? "").localeCompare(b.starts_at ?? ""));
    const website = safeExternalUrl(club.website_url);
    const instagram = safeExternalUrl(club.instagram_url);
    return <main className="lc-shell lc-public">
      <header className="lc-public-hero">
        {safeExternalUrl(club.cover_url) && <img className="lc-cover" src={safeExternalUrl(club.cover_url) ?? ""} alt="" />}
        <div className="lc-hero-shade" />
        <div className="lc-brand-lockup">
          <div className="lc-logo">{safeExternalUrl(club.logo_url) ? <img src={safeExternalUrl(club.logo_url) ?? ""} alt={`${club.name} logo`} /> : <span aria-hidden="true">{club.name.slice(0, 1).toUpperCase()}</span>}</div>
          <div><span className="lc-kicker">LAW HUB · STUDENT COMMUNITY</span><h1>{club.name}</h1><p>{club.university}</p></div>
        </div>
        <nav className="lc-hero-actions" aria-label="Explore this club">
          <a className="lc-hero-join" href="#lc-join">Request to join <ArrowUpRight size={16} /></a>
          <a className="lc-hero-activities" href="#lc-activities">Explore activities</a>
        </nav>
      </header>
      {(error || notice) && <div className={error ? "lc-alert lc-alert-error" : "lc-alert lc-alert-success"} role={error ? "alert" : "status"}>{error || notice}</div>}
      <section className="lc-intro lc-panel">
        <div><span className="lc-kicker">ABOUT THE CLUB</span><h2>{club.tagline || `A community at ${club.university}`}</h2><p className="lc-description">{club.description || "Welcome to our club. Get in touch or request to join to hear about upcoming activities."}</p></div>
        <div className="lc-link-row">{website && <a href={website} target="_blank" rel="noopener noreferrer"><Link2 size={16} /> Website <ArrowUpRight size={14} /></a>}{instagram && <a href={instagram} target="_blank" rel="noopener noreferrer"><Instagram size={16} /> Instagram <ArrowUpRight size={14} /></a>}</div>
      </section>
      <div className="lc-public-grid">
        <div className="lc-main-column">
          <section className="lc-section lc-panel lc-people-section">
            <div className="lc-section-heading"><div><span className="lc-kicker">THE PEOPLE BEHIND IT</span><h2>Leadership team</h2></div><Users size={21} /></div>
            {data.committee.length ? <div className="lc-team-grid">{data.committee.slice().sort((a, b) => a.sort_order - b.sort_order).map((person) => <article className="lc-person" key={person.id}>
              {safeExternalUrl(person.photo_url) ? <img src={safeExternalUrl(person.photo_url) ?? ""} alt={person.name} /> : <div className="lc-avatar" aria-hidden="true">{person.name.slice(0, 1).toUpperCase()}</div>}
              <div><h3>{person.name}</h3><p>{person.role}</p></div>
            </article>)}</div> : <p className="lc-empty">Leadership details will be shared here soon.</p>}
          </section>
          <section className="lc-section lc-panel lc-activity-section" id="lc-activities">
            <div className="lc-section-heading"><div><span className="lc-kicker">WHAT'S HAPPENING</span><h2>Upcoming activities</h2></div><CalendarDays size={21} /></div>
            {publicActivities.length ? <div className="lc-activity-grid">{publicActivities.map((activity) => <article className="lc-activity-card" key={activity.id}>
              {safeExternalUrl(activity.cover_url) && <img className="lc-activity-image" src={safeExternalUrl(activity.cover_url) ?? ""} alt="" />}
              <div className="lc-activity-body"><div className="lc-date"><CalendarDays size={14} />{formatDate(activity.starts_at)}</div><h3>{activity.title}</h3>{activity.summary && <p>{activity.summary}</p>}{activity.description && activity.description !== activity.summary && <p>{activity.description}</p>}{activity.venue && <div className="lc-venue"><MapPin size={14} />{activity.venue}</div>}
                {activity.registration_open && <button className="lc-button lc-button-primary" type="button" onClick={() => { const details = document.getElementById(`lc-form-${activity.id}`) as HTMLDetailsElement | null; if (details) { details.open = true; details.scrollIntoView({ behavior: "smooth", block: "center" }); } }}>Register <ArrowUpRight size={15} /></button>}
                {activity.registration_open && <details className="lc-registration-details" id={`lc-form-${activity.id}`}><summary>Open registration form <ChevronDown size={14} /></summary><form className="lc-form" onSubmit={(event) => void submitRegistration(event, "activity", activity.id, activityForms[activity.id] ?? blankRegistration, () => setActivityForms((current) => ({ ...current, [activity.id]: blankRegistration })))}>
                  <RegistrationFields form={activityForms[activity.id] ?? blankRegistration} onChange={(next) => setActivityForms((current) => ({ ...current, [activity.id]: next }))} />
                  <p className="lc-consent"><ShieldCheck size={14} /> By submitting, you agree that your details will be shared with {club.name} to manage this activity registration.</p>
                  <button className="lc-button lc-button-primary" disabled={busy === `register-${activity.id}`}>{busy === `register-${activity.id}` ? "Sending…" : "Send registration"}</button>
                </form></details>}
              </div>
            </article>)}</div> : <p className="lc-empty">There are no published activities to show right now. Check back soon.</p>}
          </section>
        </div>
        <aside className="lc-join-card lc-panel" id="lc-join">
          <span className="lc-kicker">BECOME A MEMBER</span><h2>Find your people.</h2><p>Connect with fellow law students and stay in the loop with {club.name}.</p>
          {club.member_registration_open ? <form className="lc-form" onSubmit={(event) => void submitRegistration(event, "member", null, joinDraft, () => setJoinDraft(blankRegistration))}>
            <RegistrationFields form={joinDraft} onChange={setJoinDraft} />
            <p className="lc-consent"><ShieldCheck size={14} /> By submitting, you agree that your details will be shared with {club.name} to respond to your membership request.</p>
            <button className="lc-button lc-button-primary" disabled={busy === "register-member"}>{busy === "register-member" ? "Sending…" : "Request to join"}</button>
          </form> : <div className="lc-closed"><Check size={17} /><span>Membership requests are currently closed.</span></div>}
        </aside>
      </div>
      <footer className="lc-footer">A student community on Law Hub</footer>
    </main>;
  }

  return <main className="lc-shell lc-manage">
    <header className="lc-manage-heading"><div><span className="lc-kicker">LAW HUB · CLUBS</span><h1>Clubs <span>workspace</span></h1><p>Create a home for your student community and keep its activities in one place.</p></div><div className="lc-heading-mark"><Users size={24} /><span>COMMUNITY</span></div></header>
    {(error || notice) && <div className={error ? "lc-alert lc-alert-error" : "lc-alert lc-alert-success"} role={error ? "alert" : "status"}>{error || notice}</div>}
    {loading ? <div className="lc-state" role="status"><LoaderCircle className="lc-spin" size={20} /> Loading your clubs…</div> : <>
      <section className="lc-panel lc-create-panel"><div className="lc-section-heading"><div><span className="lc-kicker">START SOMETHING</span><h2>Create a club</h2></div><Plus size={22} /></div>
        <form className="lc-form lc-create-form" onSubmit={(event) => void createClub(event)}>
          <Field label="Club name"><input required maxLength={120} value={createDraft.name} onChange={(event) => setCreateDraft({ ...createDraft, name: event.target.value })} placeholder="e.g. Moot Court Society" /></Field>
          <Field label="University"><input required maxLength={160} value={createDraft.university} onChange={(event) => setCreateDraft({ ...createDraft, university: event.target.value })} placeholder="University or campus" /></Field>
          <Field label="Tagline"><input maxLength={180} value={createDraft.tagline} onChange={(event) => setCreateDraft({ ...createDraft, tagline: event.target.value })} placeholder="A short line about your club" /></Field>
          <Field label="Description" className="lc-span-all"><textarea rows={3} maxLength={4000} value={createDraft.description} onChange={(event) => setCreateDraft({ ...createDraft, description: event.target.value })} placeholder="What does your club do?" /></Field>
          <Field label="Website"><input type="url" value={createDraft.website_url} onChange={(event) => setCreateDraft({ ...createDraft, website_url: event.target.value })} placeholder="https://…" /></Field>
          <Field label="Instagram"><input value={createDraft.instagram_url} onChange={(event) => setCreateDraft({ ...createDraft, instagram_url: event.target.value })} placeholder="@yourclub or instagram.com/…" /></Field>
          <button className="lc-button lc-button-primary lc-span-all" disabled={busy === "create"}><Plus size={16} />{busy === "create" ? "Creating…" : "Create club"}</button>
        </form>
      </section>
      {savedLink && <div className="lc-share-link"><div><span className="lc-kicker">YOUR PUBLIC LINK</span><a href={savedLink}>{savedLink}</a></div><button className="lc-button lc-button-secondary" type="button" onClick={() => selectedClub && void copyLink(selectedClub)}><Copy size={15} /> Copy link</button></div>}
      {!clubs.length ? <div className="lc-state lc-empty-clubs"><Users size={25} /><h2>Your club space starts here</h2><p>Create your first club above. Once created, its profile, team, activities and join requests will be managed here.</p></div> : <>
        <div className="lc-select-row"><label htmlFor="lc-club-select">Manage club</label><select id="lc-club-select" value={selectedId} disabled={busy === "select"} onChange={(event) => void selectClub(event.target.value)}>{clubs.map((club) => <option key={club.id} value={club.id}>{club.name} · {club.university}</option>)}</select>{selectedClub && <button className="lc-button lc-button-secondary" type="button" onClick={() => void copyLink(selectedClub)}><ExternalLink size={14} /> Share page</button>}</div>
        {selectedClub && <>
          <section className="lc-panel lc-edit-panel"><div className="lc-section-heading"><div><span className="lc-kicker">YOUR CLUB IDENTITY</span><h2>Profile</h2></div><span className={clubForm.is_published ? "lc-status lc-status-live" : "lc-status"}>{clubForm.is_published ? "Published" : "Draft"}</span></div>
            <form className="lc-form lc-profile-form" onSubmit={(event) => void saveProfile(event)}>
              <Field label="Club name"><input required maxLength={120} value={clubForm.name} onChange={(event) => updateClubField("name", event.target.value)} /></Field>
              <Field label="University"><input required maxLength={160} value={clubForm.university} onChange={(event) => updateClubField("university", event.target.value)} /></Field>
              <Field label="Tagline"><input maxLength={180} value={clubForm.tagline} onChange={(event) => updateClubField("tagline", event.target.value)} /></Field>
              <Field label="Website"><input value={clubForm.website_url} onChange={(event) => updateClubField("website_url", event.target.value)} placeholder="https://…" /></Field>
              <Field label="Instagram"><input value={clubForm.instagram_url} onChange={(event) => updateClubField("instagram_url", event.target.value)} placeholder="@yourclub or Instagram URL" /></Field>
              <Field label="Description" className="lc-span-all"><textarea rows={5} maxLength={8000} value={clubForm.description} onChange={(event) => updateClubField("description", event.target.value)} /></Field>
              <div className="lc-upload-row"><Field label="Club logo"><input type="file" accept="image/*" onChange={(event) => void uploadAsset(event.target.files?.[0], (url) => updateClubField("logo_url", url), "logo")} />{safeExternalUrl(clubForm.logo_url) && <img className="lc-upload-preview lc-logo-preview" src={safeExternalUrl(clubForm.logo_url) ?? ""} alt="Club logo preview" />}</Field><Field label="Cover image"><input type="file" accept="image/*" onChange={(event) => void uploadAsset(event.target.files?.[0], (url) => updateClubField("cover_url", url), "cover")} />{safeExternalUrl(clubForm.cover_url) && <img className="lc-upload-preview lc-cover-preview" src={safeExternalUrl(clubForm.cover_url) ?? ""} alt="Club cover preview" />}</Field></div>
              <div className="lc-toggle-row"><label className="lc-toggle"><input type="checkbox" checked={clubForm.is_published} onChange={(event) => updateClubField("is_published", event.target.checked)} /><span><strong>Publish public page</strong><small>Published pages are visible to anyone with the link.</small></span></label><label className="lc-toggle"><input type="checkbox" checked={clubForm.member_registration_open} onChange={(event) => updateClubField("member_registration_open", event.target.checked)} /><span><strong>Accept member requests</strong><small>Visitors can send a private join request.</small></span></label></div>
              <div className="lc-form-actions"><button className="lc-button lc-button-primary" disabled={busy === "profile"}><Save size={15} />{busy === "profile" ? "Saving…" : "Save profile"}</button><button className="lc-button lc-button-secondary" type="button" onClick={() => void copyLink(selectedClub)}><Copy size={15} /> Copy public link</button></div>
            </form>
          </section>
          <section className="lc-panel lc-edit-panel"><div className="lc-section-heading"><div><span className="lc-kicker">YOUR PEOPLE</span><h2>Leadership team</h2></div><Users size={21} /></div>
            <p className="lc-help">Introduce the people who lead your club. Photos are optional.</p>
            <div className="lc-committee-list">{committee.map((person, index) => <div className="lc-committee-row" key={`person-${index}`}>
              <Field label="Name"><input value={person.name} onChange={(event) => setCommittee((current) => current.map((item, at) => at === index ? { ...item, name: event.target.value } : item))} placeholder="Full name" /></Field>
              <Field label="Role"><input value={person.role} onChange={(event) => setCommittee((current) => current.map((item, at) => at === index ? { ...item, role: event.target.value } : item))} placeholder="e.g. Chairperson" /></Field>
              <Field label="Photo"><input type="file" accept="image/*" onChange={(event) => void uploadAsset(event.target.files?.[0], (url) => setCommittee((current) => current.map((item, at) => at === index ? { ...item, photo_url: url } : item)), `person-${index}`)} />{person.photo_url && safeExternalUrl(person.photo_url) && <img className="lc-person-preview" src={safeExternalUrl(person.photo_url) ?? ""} alt={`${person.name || "Team member"} preview`} />}</Field>
              <button className="lc-icon-button" type="button" aria-label={`Remove ${person.name || "team member"}`} onClick={() => setCommittee((current) => current.filter((_, at) => at !== index))}><X size={17} /></button>
            </div>)}</div>
            <div className="lc-form-actions"><button className="lc-button lc-button-secondary" type="button" onClick={() => setCommittee((current) => [...current, { name: "", role: "", photo_url: "" }])}><Plus size={15} /> Add person</button><button className="lc-button lc-button-primary" type="button" disabled={busy === "committee"} onClick={() => void saveCommittee()}><Save size={15} />{busy === "committee" ? "Saving…" : "Save team"}</button></div>
          </section>
          <section className="lc-panel lc-edit-panel"><div className="lc-section-heading"><div><span className="lc-kicker">MEET, LEARN, LEAD</span><h2>Activities</h2></div><CalendarDays size={21} /></div>
            <div className="lc-activity-admin-list">{activities.length ? activities.slice().sort((a, b) => (b.starts_at ?? "").localeCompare(a.starts_at ?? "")).map((activity) => <article className="lc-admin-activity" key={activity.id}>
              <div>{safeExternalUrl(activity.cover_url) ? <img src={safeExternalUrl(activity.cover_url) ?? ""} alt="" /> : <div className="lc-admin-activity-placeholder"><FileImage size={19} /></div>}</div><div className="lc-admin-activity-info"><div className="lc-chip-row"><span className={activity.is_published ? "lc-chip lc-chip-live" : "lc-chip"}>{activity.is_published ? "Published" : "Draft"}</span>{activity.is_featured && <span className="lc-chip lc-chip-featured">Law Hub featured</span>}</div><h3>{activity.title}</h3><p>{formatDate(activity.starts_at)}{activity.venue ? ` · ${activity.venue}` : ""}</p></div>
              <div className="lc-admin-actions"><button className="lc-button lc-button-secondary" type="button" onClick={() => setActivityDraft({ id: activity.id, title: activity.title, summary: text(activity.summary), description: text(activity.description), cover_url: text(activity.cover_url), starts_at: toDateInput(activity.starts_at), venue: text(activity.venue), is_published: activity.is_published, is_featured: activity.is_featured, registration_open: activity.registration_open })}>Edit</button><button className="lc-icon-button lc-danger-icon" type="button" aria-label={`Delete ${activity.title}`} disabled={busy === `delete-${activity.id}`} onClick={() => void deleteActivity(activity)}><Trash2 size={16} /></button></div>
            </article>) : <p className="lc-empty">No activities yet. Add one to let members know what is coming up.</p>}</div>
            {!activityDraft && <button className="lc-button lc-button-secondary" type="button" onClick={() => setActivityDraft({ ...blankActivity })}><Plus size={15} /> Add activity</button>}
            {activityDraft && <form className="lc-form lc-activity-editor" onSubmit={(event) => void saveActivity(event)}><div className="lc-section-heading"><h3>{activityDraft.id ? "Edit activity" : "New activity"}</h3><button className="lc-icon-button" type="button" aria-label="Close activity editor" onClick={() => setActivityDraft(null)}><X size={17} /></button></div>
              <Field label="Title"><input required maxLength={180} value={activityDraft.title} onChange={(event) => setActivityDraft({ ...activityDraft, title: event.target.value })} /></Field><Field label="Summary"><input maxLength={500} value={activityDraft.summary} onChange={(event) => setActivityDraft({ ...activityDraft, summary: event.target.value })} /></Field>
              <Field label="Details" className="lc-span-all"><textarea rows={4} maxLength={8000} value={activityDraft.description} onChange={(event) => setActivityDraft({ ...activityDraft, description: event.target.value })} /></Field><Field label="Starts at"><input type="datetime-local" required value={activityDraft.starts_at} onChange={(event) => setActivityDraft({ ...activityDraft, starts_at: event.target.value })} /></Field><Field label="Venue"><input maxLength={240} value={activityDraft.venue} onChange={(event) => setActivityDraft({ ...activityDraft, venue: event.target.value })} /></Field>
              <Field label="Activity image"><input type="file" accept="image/*" onChange={(event) => void uploadAsset(event.target.files?.[0], (url) => setActivityDraft((current) => current ? { ...current, cover_url: url } : current), "activity-cover")} />{activityDraft.cover_url && safeExternalUrl(activityDraft.cover_url) && <img className="lc-upload-preview lc-cover-preview" src={safeExternalUrl(activityDraft.cover_url) ?? ""} alt="Activity cover preview" />}</Field>
              <div className="lc-toggle-row lc-span-all"><label className="lc-toggle"><input type="checkbox" checked={activityDraft.is_published} onChange={(event) => setActivityDraft({ ...activityDraft, is_published: event.target.checked })} /><span><strong>Publish activity</strong><small>Show this activity on your public club page.</small></span></label><label className="lc-toggle"><input type="checkbox" checked={activityDraft.is_featured} onChange={(event) => setActivityDraft({ ...activityDraft, is_featured: event.target.checked })} /><span><strong>Feature on Law Hub homepage</strong><small>Highlight this activity in the Law Hub club showcase.</small></span></label><label className="lc-toggle"><input type="checkbox" checked={activityDraft.registration_open} onChange={(event) => setActivityDraft({ ...activityDraft, registration_open: event.target.checked })} /><span><strong>Open registration</strong><small>Visitors can register for this activity.</small></span></label></div>
              <div className="lc-form-actions lc-span-all"><button className="lc-button lc-button-primary" disabled={busy === "activity"}><Save size={15} />{busy === "activity" ? "Saving…" : "Save activity"}</button><button className="lc-button lc-button-secondary" type="button" onClick={() => setActivityDraft(null)}>Cancel</button></div>
            </form>}
          </section>
          <section className="lc-panel lc-edit-panel"><div className="lc-section-heading"><div><span className="lc-kicker">PRIVATE INBOX</span><h2>Registrations</h2></div><span className="lc-count">{registrations.length}</span></div>
            {registrations.length ? <div className="lc-registration-list">{registrations.slice().sort((a, b) => b.created_at.localeCompare(a.created_at)).map((entry) => <article className="lc-registration" key={entry.id}><div className="lc-registration-top"><span className={entry.kind === "member" ? "lc-chip lc-chip-member" : "lc-chip lc-chip-event"}>{entry.kind === "member" ? "Membership request" : "Activity registration"}</span><time>{formatDate(entry.created_at)}</time></div><h3>{entry.name}</h3><div className="lc-contact-links"><a href={`mailto:${entry.email}`}>{entry.email}</a>{entry.phone && <a href={`tel:${entry.phone}`}>{entry.phone}</a>}</div>{entry.activity_id && <p className="lc-related-activity">Activity: {activities.find((item) => item.id === entry.activity_id)?.title ?? "Activity registration"}</p>}{entry.message && <p className="lc-message">{entry.message}</p>}</article>)}</div> : <p className="lc-empty">No requests have arrived yet. New member and activity registrations will appear here.</p>}
          </section>
        </>}
      </>}
    </>}
  </main>;
}

function Field({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return <label className={`lc-field${className ? ` ${className}` : ""}`}><span>{label}</span>{children}</label>;
}
function RegistrationFields({ form, onChange }: { form: RegistrationDraft; onChange: (draft: RegistrationDraft) => void }) {
  return <>
    <Field label="Your name"><input required autoComplete="name" maxLength={120} value={form.name} onChange={(event) => onChange({ ...form, name: event.target.value })} /></Field>
    <Field label="Email address"><input required type="email" autoComplete="email" maxLength={254} value={form.email} onChange={(event) => onChange({ ...form, email: event.target.value })} /></Field>
    <Field label="Phone (optional)"><input type="tel" autoComplete="tel" maxLength={60} value={form.phone} onChange={(event) => onChange({ ...form, phone: event.target.value })} /></Field>
    <Field label="Message (optional)"><textarea rows={3} maxLength={2000} value={form.message} onChange={(event) => onChange({ ...form, message: event.target.value })} placeholder="Anything you'd like the club to know?" /></Field>
  </>;
}
