import assert from "node:assert/strict";
import test from "node:test";
import { isTelegramMaintenanceActive, TELEGRAM_MAINTENANCE_END_AT } from "../supabase/functions/telegram/maintenance.ts";

const beforeEnd = TELEGRAM_MAINTENANCE_END_AT - 1;
const afterEnd = TELEGRAM_MAINTENANCE_END_AT + 1;

test("Telegram automatic maintenance ends exactly at the scheduled cutoff", () => {
  assert.equal(isTelegramMaintenanceActive({ mode: "auto", override_until: null }, beforeEnd), true);
  assert.equal(isTelegramMaintenanceActive({ mode: "auto", override_until: null }, TELEGRAM_MAINTENANCE_END_AT), false);
  assert.equal(isTelegramMaintenanceActive({ mode: "auto", override_until: null }, afterEnd), false);
});

test("unexpired open and closed overrides take effect; expired overrides return to the schedule", () => {
  const expiry = new Date(TELEGRAM_MAINTENANCE_END_AT).toISOString();
  assert.equal(isTelegramMaintenanceActive({ mode: "open", override_until: new Date(afterEnd).toISOString() }, beforeEnd), false);
  assert.equal(isTelegramMaintenanceActive({ mode: "closed", override_until: new Date(afterEnd).toISOString() }, beforeEnd), true);
  assert.equal(isTelegramMaintenanceActive({ mode: "open", override_until: expiry }, afterEnd), false);
  assert.equal(isTelegramMaintenanceActive({ mode: "closed", override_until: expiry }, afterEnd), false);
});

test("the inspected expired LLB13 open override does not keep Telegram in maintenance", () => {
  const control = { mode: "open", override_until: "2026-12-15T21:00:00Z" };
  const databaseCheckedAt = Date.parse("2026-12-16T21:50:08Z");
  assert.equal(isTelegramMaintenanceActive(control, databaseCheckedAt), false);
});

test("missing or invalid control state fails closed instead of silently opening", () => {
  assert.equal(isTelegramMaintenanceActive(null, afterEnd), true);
  assert.equal(isTelegramMaintenanceActive({ mode: "unknown", override_until: null }, afterEnd), true);
});
