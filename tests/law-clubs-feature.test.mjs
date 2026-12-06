import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const landing = readFileSync(new URL("../src/LandingPage.tsx", import.meta.url), "utf8");
const clubPage = readFileSync(new URL("../src/ClubsFeature.tsx", import.meta.url), "utf8");
const routes = JSON.parse(readFileSync(new URL("../public/manus-routes.json", import.meta.url), "utf8"));
const migration = readFileSync(new URL("../supabase/migrations/20261206204654_law_clubs.sql", import.meta.url), "utf8");
const repository = readFileSync(new URL("../src/data/repository.ts", import.meta.url), "utf8");

test("Law Clubs management and public slug routes are registered and directly routed", () => {
  assert.ok(routes.routes.some((route) => route.path === "/clubs"));
  assert.ok(routes.routes.some((route) => route.path === "/clubs/:slug"));
  assert.match(app, /path\.startsWith\("clubs\/"\)\) return "club-public"/);
  assert.match(app, /view === "clubs"[^\n]*ClubsFeature mode="manage"/);
  assert.match(app, /view === "club-public"/);
});

test("Featured club activities are loaded on the public Law Hub landing page", () => {
  assert.match(landing, /import FeaturedClubActivities from "\.\/FeaturedClubActivities"/);
  assert.match(landing, /<FeaturedClubActivities\s*\/>/);
  assert.match(repository, /getFeaturedLawClubActivities: async/);
});

test("Public club pages lead with student actions and upcoming activities", () => {
  assert.match(clubPage, /href="#lc-join"/);
  assert.match(clubPage, /href="#lc-activities"/);
  assert.match(clubPage, /id="lc-join"/);
  assert.match(clubPage, /id="lc-activities"/);
});

test("Public registrations are insert-only while club owners have private read access", () => {
  assert.match(migration, /grant insert \(club_id, activity_id, kind, name, email, phone, message\)\s+on public\.law_club_registrations to anon, authenticated;/);
  assert.match(migration, /grant select \(id, club_id, activity_id, kind, name, email, phone, message, created_at\)\s+on public\.law_club_registrations to authenticated;/);
  assert.match(migration, /for insert to anon, authenticated[\s\S]*?member_registration_open/);
  assert.match(migration, /for select to authenticated\s+using \(public\.is_law_club_owner\(club_id::text\)\)/);
  assert.doesNotMatch(migration, /grant select[^;]*on public\.law_club_registrations to anon/i);
});

test("Club owners are checked through scoped functions without granting owner IDs broadly", () => {
  assert.doesNotMatch(migration, /grant select\s*\(owner_id\)/i);
  assert.match(migration, /function public\.get_my_law_clubs\(\)[\s\S]*?where c\.owner_id = auth\.uid\(\)/);
  assert.match(migration, /function public\.is_law_club_owner\(p_club_id text\)[\s\S]*?c\.owner_id = auth\.uid\(\)/);
  assert.match(repository, /rpc\("get_my_law_clubs"\)/);
  assert.match(repository, /rpc\("is_law_club_owner"/);
});
