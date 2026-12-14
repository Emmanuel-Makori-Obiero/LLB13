import assert from "node:assert/strict";
import test from "node:test";
import {
  GLOBAL_MAINTENANCE_END_AT,
  PUBLIC_ACCESS_END_AT,
  getEffectiveMaintenanceMode,
  isTelegramInMaintenance,
  isWebsiteInMaintenance,
} from "../src/lib/lawhubMaintenanceRules.ts";

const control = (mode, override_until = null) => ({
  id: 1,
  mode,
  override_until,
  updated_at: "2026-12-14T00:00:00.000Z",
});

const beforeSiteClose = Date.parse("2026-12-14T20:00:00+03:00");
const scheduledSiteClosure = Date.parse("2026-12-15T12:00:00+03:00");
const afterMaintenance = Date.parse("2026-12-16T00:01:00+03:00");
const overrideExpiry = "2026-12-16T00:00:00+03:00";

test("automatic schedule keeps the website open until Dec 15 and reopens after Dec 16", () => {
  assert.equal(isWebsiteInMaintenance(control("auto"), beforeSiteClose), false);
  assert.equal(isWebsiteInMaintenance(control("auto"), scheduledSiteClosure), true);
  assert.equal(isWebsiteInMaintenance(control("auto"), afterMaintenance), false);
  assert.equal(PUBLIC_ACCESS_END_AT, Date.parse("2026-12-15T00:00:00+03:00"));
  assert.equal(GLOBAL_MAINTENANCE_END_AT, Date.parse("2026-12-16T00:00:00+03:00"));
});

test("automatic schedule keeps Telegram notice-only until Dec 16", () => {
  assert.equal(isTelegramInMaintenance(control("auto"), beforeSiteClose), true);
  assert.equal(isTelegramInMaintenance(control("auto"), afterMaintenance), false);
});

test("temporary open override reopens both services through the maintenance window", () => {
  const open = control("open", overrideExpiry);
  assert.equal(getEffectiveMaintenanceMode(open, scheduledSiteClosure), "open");
  assert.equal(isWebsiteInMaintenance(open, scheduledSiteClosure), false);
  assert.equal(isTelegramInMaintenance(open, scheduledSiteClosure), false);
});

test("temporary closed override closes both services and expires back to schedule", () => {
  const closed = control("closed", overrideExpiry);
  assert.equal(getEffectiveMaintenanceMode(closed, beforeSiteClose), "closed");
  assert.equal(isWebsiteInMaintenance(closed, beforeSiteClose), true);
  assert.equal(isTelegramInMaintenance(closed, beforeSiteClose), true);
  assert.equal(getEffectiveMaintenanceMode(closed, afterMaintenance), "auto");
  assert.equal(isWebsiteInMaintenance(closed, afterMaintenance), false);
  assert.equal(isTelegramInMaintenance(closed, afterMaintenance), false);
});

test("expired or invalid override timestamps safely fall back to the automatic schedule", () => {
  const expired = control("closed", "2026-12-14T12:00:00+03:00");
  const invalid = control("open", "not-a-date");
  assert.equal(getEffectiveMaintenanceMode(expired, beforeSiteClose), "auto");
  assert.equal(getEffectiveMaintenanceMode(invalid, beforeSiteClose), "auto");
  assert.equal(isWebsiteInMaintenance(invalid, scheduledSiteClosure), true);
});
