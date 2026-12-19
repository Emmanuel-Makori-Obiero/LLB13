import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync("src/AdminTestApp.tsx", "utf8");
const routing = fs.readFileSync("src/App.tsx", "utf8");
const admin = fs.readFileSync("src/AdminPage.tsx", "utf8");

test("Admin Test App is mounted behind the existing admin route guard", () => {
  assert.match(routing, /ADMIN_ONLY_VIEWS = new Set\(\["admin", "admin-test-app"/);
  assert.match(routing, /view === "admin-test-app" && isAdmin/);
  assert.match(routing, /adminState === "no"[\s\S]{0,180}admin-test-app/);
  assert.match(admin, /Open Admin Test App/);
});

test("Admin Test App includes the three shortened branches and required result labels", () => {
  for (const text of [
    "Study law with less searching.",
    "Find study materials",
    "Understand a case or legal topic",
    "Practice with a quiz",
    "Constitutional Law",
    "Tort Law quick practice",
    "Donoghue v Stevenson",
    "TEST USER — no real account created",
  ]) assert.match(app, new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("progressive profiling and local-only test event timeline are represented", () => {
  for (const event of [
    "signup_started", "signup_completed", "onboarding_intent_selected", "onboarding_subject_selected",
    "onboarding_material_type_selected", "first_result_shown", "library_material_opened", "profile_year_skipped",
    "profile_subjects_skipped", "subscription_checkout_started", "demo_subscription_activated",
  ]) assert.match(app, new RegExp(event));
  assert.match(app, /TEST EVENT — not included in production analytics/);
  assert.match(app, /Optional profile question/);
  assert.match(app, /Skip/);
});

test("demo subscription is explicitly isolated from payment providers and production records", () => {
  assert.match(app, /DEMO SUBSCRIPTION — TEST ONLY/);
  assert.match(app, /No real money will be charged\./);
  assert.match(app, /Payment simulation completed\. No money was charged\./);
  assert.match(app, /Production database changed.*No/);
  assert.match(app, /Production analytics changed.*No/);
  assert.doesNotMatch(app, /Daraja|IntaSend|Pesapal|Stripe|M-Pesa|supabase|repository|functions\.invoke/);
});
