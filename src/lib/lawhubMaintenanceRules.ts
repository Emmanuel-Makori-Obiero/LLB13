export type GlobalMaintenanceMode = "auto" | "open" | "closed";

export type GlobalMaintenanceControl = {
  id: number;
  mode: GlobalMaintenanceMode;
  override_until: string | null;
  updated_at: string;
};

export const PUBLIC_ACCESS_END_AT = Date.parse("2026-12-15T00:00:00+03:00");
export const GLOBAL_MAINTENANCE_END_AT = Date.parse("2026-12-16T00:00:00+03:00");

export function getEffectiveMaintenanceMode(
  control: GlobalMaintenanceControl | null,
  now = Date.now(),
): GlobalMaintenanceMode {
  if (!control || control.mode === "auto" || !control.override_until) return "auto";
  const until = Date.parse(control.override_until);
  return Number.isFinite(until) && until > now ? control.mode : "auto";
}

export function isWebsiteInMaintenance(
  control: GlobalMaintenanceControl | null,
  now = Date.now(),
): boolean {
  const mode = getEffectiveMaintenanceMode(control, now);
  if (mode === "closed") return true;
  if (mode === "open") return false;
  return now >= PUBLIC_ACCESS_END_AT && now < GLOBAL_MAINTENANCE_END_AT;
}

export function isTelegramInMaintenance(
  control: GlobalMaintenanceControl | null,
  now = Date.now(),
): boolean {
  const mode = getEffectiveMaintenanceMode(control, now);
  if (mode === "closed") return true;
  if (mode === "open") return false;
  return now < GLOBAL_MAINTENANCE_END_AT;
}

export function getWebsiteAccessLabel(
  control: GlobalMaintenanceControl | null,
  now = Date.now(),
): string {
  if (!control) return "Status unavailable";
  const mode = getEffectiveMaintenanceMode(control, now);
  if (mode === "open") return "Open to everyone (temporary override)";
  if (mode === "closed") return "Maintenance page for everyone (temporary override)";
  return isWebsiteInMaintenance(control, now)
    ? "Maintenance page for everyone (scheduled)"
    : "Open to everyone (scheduled)";
}

export function getTelegramAccessLabel(
  control: GlobalMaintenanceControl | null,
  now = Date.now(),
): string {
  if (!control) return "Status unavailable";
  const mode = getEffectiveMaintenanceMode(control, now);
  if (mode === "open") return "Normal bot features enabled (temporary override)";
  if (mode === "closed") return "Maintenance notice only (temporary override)";
  return isTelegramInMaintenance(control, now)
    ? "Maintenance notice only (scheduled)"
    : "Normal bot features enabled (scheduled)";
}
