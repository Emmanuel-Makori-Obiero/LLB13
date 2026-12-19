import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, CircleAlert, RotateCcw, ShieldCheck, X } from "lucide-react";
import "./admin-test-app.css";

type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7;
type Intent = "library" | "case" | "quiz" | "";
type EventName =
  | "signup_started"
  | "signup_completed"
  | "onboarding_intent_selected"
  | "onboarding_subject_selected"
  | "onboarding_material_type_selected"
  | "first_result_shown"
  | "library_material_opened"
  | "profile_year_skipped"
  | "profile_subjects_skipped"
  | "subscription_checkout_started"
  | "demo_subscription_activated";
type TestEvent = { id: number; name: EventName; time: string };

const subjects = ["Constitutional Law", "Contract Law", "Tort Law", "Criminal Law", "Legal Systems", "Evidence", "Land Law"];
const materialTypes = ["Notes", "Past papers", "Cases", "Textbooks", "Lecture materials", "Show everything"];
const stages = ["Welcome", "Account", "Goal", "Subject", "First result", "Study action", "Demo subscription"];
const eventLabels: Record<EventName, string> = {
  signup_started: "signup_started", signup_completed: "signup_completed", onboarding_intent_selected: "onboarding_intent_selected",
  onboarding_subject_selected: "onboarding_subject_selected", onboarding_material_type_selected: "onboarding_material_type_selected",
  first_result_shown: "first_result_shown", library_material_opened: "library_material_opened", profile_year_skipped: "profile_year_skipped",
  profile_subjects_skipped: "profile_subjects_skipped", subscription_checkout_started: "subscription_checkout_started", demo_subscription_activated: "demo_subscription_activated",
};

export default function AdminTestApp({ onExit }: { onExit: () => void }) {
  const [step, setStep] = useState<Step>(1);
  const [intent, setIntent] = useState<Intent>("");
  const [subject, setSubject] = useState("Tort Law");
  const [materialType, setMaterialType] = useState("Show everything");
  const [accountStarted, setAccountStarted] = useState(false);
  const [email, setEmail] = useState("test.student@lawhub.local");
  const [password, setPassword] = useState("test-only-password");
  const [year, setYear] = useState("");
  const [preferredSubjects, setPreferredSubjects] = useState<string[]>([]);
  const [caseOption, setCaseOption] = useState("Search a legal topic");
  const [quizStarted, setQuizStarted] = useState(false);
  const [quizAnswer, setQuizAnswer] = useState("");
  const [quizDone, setQuizDone] = useState(false);
  const [materialOpened, setMaterialOpened] = useState(false);
  const [profilePrompt, setProfilePrompt] = useState<"year" | "subjects" | null>(null);
  const [subscription, setSubscription] = useState("Free plan");
  const [events, setEvents] = useState<TestEvent[]>([]);
  const [firstResultAt, setFirstResultAt] = useState<number | null>(null);
  const [journeyStartedAt] = useState(() => Date.now());
  const [review, setReview] = useState<"needs changes" | "ready" | "">("");
  const [notice, setNotice] = useState("");

  const addEvent = (name: EventName) => {
    setEvents((current) => current.some((event) => event.name === name) ? current : [...current, { id: Date.now() + current.length, name, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) }]);
  };
  const showFirstResult = () => {
    if (!firstResultAt) setFirstResultAt(Date.now());
    addEvent("first_result_shown");
    setStep(5);
  };
  const reset = () => {
    setStep(1); setIntent(""); setSubject("Tort Law"); setMaterialType("Show everything"); setAccountStarted(false); setYear(""); setPreferredSubjects([]);
    setCaseOption("Search a legal topic"); setQuizStarted(false); setQuizAnswer(""); setQuizDone(false); setMaterialOpened(false); setProfilePrompt(null); setSubscription("Free plan"); setEvents([]); setFirstResultAt(null); setReview(""); setNotice("");
  };
  const selectIntent = (next: Intent) => {
    setIntent(next);
    addEvent("onboarding_intent_selected");
    if (next !== "library") {
      if (!firstResultAt) setFirstResultAt(Date.now());
      addEvent("first_result_shown");
    }
    setStep(next === "library" ? 4 : 5);
  };
  const selectSubject = (next: string) => { setSubject(next); addEvent("onboarding_subject_selected"); };
  const firstResultLabel = intent === "case" ? "Donoghue v Stevenson — duty of care" : intent === "quiz" ? "Tort Law quick practice" : `${subject} ${materialType === "Show everything" ? "study notes" : materialType.toLowerCase()}`;
  const profileCollected = [year, preferredSubjects.length ? preferredSubjects.join(", ") : ""].filter(Boolean).join(" · ") || "None yet";
  const timeToResult = firstResultAt ? `${Math.max(1, Math.round((firstResultAt - journeyStartedAt) / 1000))} seconds` : "Not reached";

  const skipProfile = (kind: "year" | "subjects") => { addEvent(kind === "year" ? "profile_year_skipped" : "profile_subjects_skipped"); setProfilePrompt(null); setNotice("Optional profile step skipped. The test journey continues."); };
  const activate = (plan: string) => { addEvent("subscription_checkout_started"); setSubscription(plan); addEvent("demo_subscription_activated"); setNotice("Demo subscription activated. Payment simulation completed. No money was charged."); };
  const continueFromResult = () => { setStep(6); setProfilePrompt("year"); };

  return <main className="admin-test-shell">
    <header className="admin-test-header">
      <div><div className="admin-test-kicker"><ShieldCheck size={15} /> ADMIN TEST APP <span>TEST MODE</span></div><h1>Preview a shortened LawHub journey</h1><p>Everything here is simulated in memory. No real account, payment, subscription, analytics event, or production record is created.</p></div>
      <div className="admin-test-actions"><button className="secondary-button" type="button" onClick={reset}><RotateCcw size={15} /> Reset test</button><button className="secondary-button admin-test-return" type="button" onClick={onExit}><X size={15} /> Return to normal workspace</button></div>
    </header>
    <section className="admin-test-warning"><CircleAlert size={17} /><div><strong>TEST MODE — admin review only</strong><span>Do not enter real credentials or payment details. This playground never contacts a payment provider.</span></div></section>
    <section className="admin-test-controls">
      <div className="admin-test-control-grid"><strong>TEST MODE</strong><span>Simulated user: test.student@lawhub.local</span><span>Current step: {step}. {stages[step - 1]}</span><span>Intent: {intent || "Not selected"}</span><span>Subject: {subject || "Not selected"}</span><span>Material type: {materialType || "Not selected"}</span><span>Profile: {profileCollected}</span><span>Subscription: {subscription}</span></div>
      <div className="admin-test-progress">{stages.map((label, index) => <button type="button" key={label} className={step === index + 1 ? "active" : step > index + 1 ? "complete" : ""} onClick={() => setStep((index + 1) as Step)}>{step > index + 1 ? <Check size={13} /> : index + 1}. {label}</button>)}</div>
    </section>
    <div className="admin-test-layout"><section className="admin-test-main">
      {step === 1 && <div className="test-screen"><div className="test-mark">LawHub · TEST MODE</div><h2>Study law with less searching.</h2><p>Find notes, cases, past papers and practice tools in one place.</p><section className="test-quick-start"><h3>How to test this journey</h3><p>You do not need technical knowledge. Follow these steps:</p><ol><li>Press <strong>Start learning</strong>.</li><li>Use the pre-filled test account and press <strong>Continue</strong>.</li><li>Choose what you want to test: Library, Case reading, or Quiz.</li><li>Follow the buttons until you reach the demo subscription screen.</li><li>Use <strong>Back</strong> or the numbered steps at any time to review a screen.</li></ol><p className="test-only-note">Everything is a demonstration. No real learner, payment, or production record is changed.</p></section><div className="test-button-row"><button className="primary-button" type="button" onClick={() => { addEvent("signup_started"); setStep(2); }}>Start learning <ArrowRight size={15} /></button><button className="secondary-button" type="button" onClick={() => setStep(3)}>Explore first</button></div></div>}
      {step === 2 && <div className="test-screen"><div className="test-mark">SIMULATED ACCOUNT</div><h2>Set up your test learner</h2><p>Use any values here. This does not create a LawHub account.</p><label>Email<input value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label><p className="test-only-note">TEST USER — no real account created</p><div className="test-button-row"><button className="primary-button" type="button" onClick={() => { setAccountStarted(true); addEvent("signup_completed"); setStep(3); }}>Continue</button><button className="link-button" type="button" onClick={() => setStep(3)}>Already have an account? Log in</button></div></div>}
      {step === 3 && <div className="test-screen"><div className="test-mark">FIRST-USE INTENT</div><h2>What would you like to do first?</h2><div className="test-choice-grid">{[["library", "Find study materials", "Browse notes, cases and past papers."], ["case", "Understand a case or legal topic", "Open a clear legal explanation."], ["quiz", "Practice with a quiz", "Try a short Tort Law quiz."]].map(([id, title, copy]) => <button type="button" key={id} onClick={() => selectIntent(id as Intent)}><strong>{title}</strong><span>{copy}</span></button>)}</div></div>}
      {step === 4 && <div className="test-screen"><div className="test-mark">LIBRARY BRANCH</div><h2>Choose a subject and material</h2><label>Subject<select value={subject} onChange={(event) => selectSubject(event.target.value)}>{subjects.map((item) => <option key={item}>{item}</option>)}</select></label><div className="test-pills">{materialTypes.map((item) => <button type="button" className={materialType === item ? "selected" : ""} key={item} onClick={() => { setMaterialType(item); addEvent("onboarding_material_type_selected"); }}>{item}</button>)}</div><button className="primary-button" type="button" onClick={showFirstResult}>Show my result <ArrowRight size={15} /></button></div>}
      {step === 5 && <div className="test-screen"><div className="test-mark">FIRST RESULT · DEMO CONTENT</div><h2>{firstResultLabel}</h2>{intent === "library" && <><p>Demo material for <strong>{subject}</strong>. This result is filtered to the selected subject and is not a production Library record.</p><div className="demo-result"><strong>{subject}: core principles and revision guide</strong><span>Test result · Notes · 12 min read</span><button className="secondary-button" type="button" onClick={() => { setMaterialOpened(true); addEvent("library_material_opened"); setStep(6); }}>Open material</button></div></>}{intent === "case" && <><p>Choose a route, then open a clearly labelled demonstration reading.</p><div className="test-pills">{["Search a legal topic", "Find a case", "Browse legal principles"].map((item) => <button type="button" className={caseOption === item ? "selected" : ""} key={item} onClick={() => setCaseOption(item)}>{item}</button>)}</div><div className="demo-result"><strong>DEMO CASE — Donoghue v Stevenson</strong><span>Duty of care · Demonstration reading only</span><button className="secondary-button" type="button" onClick={continueFromResult}>Open demo reading</button></div></>}{intent === "quiz" && <><p>Short practice using simulated content.</p><div className="demo-result"><strong>Tort Law quick practice</strong><span>5 questions · About 3 minutes</span>{!quizStarted ? <button className="secondary-button" type="button" onClick={() => setQuizStarted(true)}>Start quiz</button> : !quizDone ? <><p><strong>Question 1 of 5:</strong> What is the main idea of the neighbour principle?</p><div className="test-pills"><button type="button" className={quizAnswer === "duty" ? "selected" : ""} onClick={() => setQuizAnswer("duty")}>A duty to take reasonable care</button><button type="button" className={quizAnswer === "contract" ? "selected" : ""} onClick={() => setQuizAnswer("contract")}>A contract term only</button></div><button className="primary-button" type="button" disabled={!quizAnswer} onClick={() => setQuizDone(true)}>Submit demo answer</button></> : <><strong className="test-success">Demo result: 1 / 1 correct</strong><button className="secondary-button" type="button" onClick={continueFromResult}>Continue</button></>}</div></>}</div>}
      {step === 6 && <div className="test-screen"><div className="test-mark">STUDY ACTION</div><h2>{materialOpened ? "Demo material opened" : "Your first study action"}</h2><p>{materialOpened ? "The material opened without requiring profile completion." : "You reached a first result. Optional profile questions can be completed, skipped, closed, or revisited."}</p><div className="demo-result"><strong>{firstResultLabel}</strong><span>TEST CONTENT — no progress is saved to production</span></div><button className="primary-button" type="button" onClick={() => { setProfilePrompt("subjects"); setStep(7); }}>Continue to demo subscription</button></div>}
      {step === 7 && <div className="test-screen"><div className="test-mark">DEMO SUBSCRIPTION — TEST ONLY</div><h2>Choose how to continue</h2><p className="test-only-note">No real money will be charged.</p><div className="plan-grid"><div><strong>Free plan</strong><span>Limited Library, basic tools, selected quizzes.</span><button className="secondary-button" type="button" onClick={() => setSubscription("Free plan")}>Continue with Free Plan</button></div><div><strong>Student Monthly — Demo</strong><span>KSh299/month — DEMO ONLY</span><button className="primary-button" type="button" onClick={() => activate("Student Monthly — Demo")}>Activate Demo Subscription</button></div><div><strong>Student Annual — Demo</strong><span>KSh2,999/year — DEMO ONLY</span><button className="primary-button" type="button" onClick={() => activate("Student Annual — Demo")}>Activate Demo Subscription</button></div></div>{notice && <div className="test-success" role="status">{notice}</div>}<div className="test-button-row"><button className="secondary-button" type="button" onClick={() => setStep(6)}>Return to test journey</button><button className="link-button" type="button" onClick={() => { setSubscription("Free plan"); setNotice("Demo subscription reset."); }}>Reset demo subscription</button></div></div>}
    </section><aside className="admin-test-side"><h3>Test event timeline</h3><p>Every item below is a <strong>TEST EVENT — not included in production analytics</strong>.</p>{events.length ? <ol>{events.map((event) => <li key={event.id}><Check size={13} /><span><strong>{eventLabels[event.name]}</strong><small>{event.time} · TEST EVENT — not included in production analytics</small></span></li>)}</ol> : <p className="muted">No test events yet.</p>}<div className="test-review"><h3>Admin review</h3><dl><div><dt>Time to first result</dt><dd>{timeToResult}</dd></div><div><dt>First result opened</dt><dd>{materialOpened ? "Yes" : "No"}</dd></div><div><dt>Profile skipped successfully</dt><dd>{events.some((event) => event.name === "profile_year_skipped") || events.some((event) => event.name === "profile_subjects_skipped") ? "Yes" : "No"}</dd></div><div><dt>Demo subscription activated</dt><dd>{events.some((event) => event.name === "demo_subscription_activated") ? "Yes" : "No"}</dd></div><div><dt>Real payment provider contacted</dt><dd>No</dd></div><div><dt>Production database changed</dt><dd>No</dd></div><div><dt>Production analytics changed</dt><dd>No</dd></div></dl><div className="test-button-row"><button type="button" className={review === "needs changes" ? "selected secondary-button" : "secondary-button"} onClick={() => setReview("needs changes")}>Needs changes</button><button type="button" className={review === "ready" ? "selected primary-button" : "primary-button"} onClick={() => setReview("ready")}>Ready for release</button></div>{review && <p className="test-only-note">Local review status: <strong>{review}</strong>. This does not deploy, merge, commit, or push.</p>}</div></aside></div>
    <footer className="admin-test-footer"><button className="secondary-button" type="button" disabled={step === 1} onClick={() => setStep((Math.max(1, step - 1) as Step))}><ArrowLeft size={15} /> Back</button><span>Use Back, Next, or the numbered steps above. You can reset the test at any time.</span><button className="secondary-button" type="button" disabled={step === 7} onClick={() => setStep((Math.min(7, step + 1) as Step))}>Next <ArrowRight size={15} /></button></footer>
    {profilePrompt && <div className="test-modal-backdrop"><div className="test-modal" role="dialog" aria-modal="true"><button className="test-modal-close" type="button" onClick={() => setProfilePrompt(null)} aria-label="Close"><X size={16} /></button>{profilePrompt === "year" ? <><h2>What year are you in?</h2><p>Optional profile question. You can close or skip it and keep studying.</p><div className="test-pills">{["Year 1", "Year 2", "Year 3", "Year 4", "Postgraduate"].map((item) => <button type="button" key={item} className={year === item ? "selected" : ""} onClick={() => { setYear(item); setProfilePrompt(null); }}>{item}</button>)}</div><button className="link-button" type="button" onClick={() => skipProfile("year")}>Skip</button></> : <><h2>Which subjects interest you?</h2><p>Optional subject preferences. Your first result did not depend on this.</p><div className="test-pills">{subjects.map((item) => <button type="button" key={item} className={preferredSubjects.includes(item) ? "selected" : ""} onClick={() => setPreferredSubjects((current) => current.includes(item) ? current.filter((value) => value !== item) : [...current, item])}>{item}</button>)}</div><button className="primary-button" type="button" onClick={() => setProfilePrompt(null)}>Continue</button><button className="link-button" type="button" onClick={() => skipProfile("subjects")}>Skip</button></>}</div></div>}
  </main>;
}
