export type TelegramMaintenanceControl = {
  mode?: unknown;
  override_until?: unknown;
};

export const TELEGRAM_MAINTENANCE_END_AT = Date.parse("2026-12-16T00:00:00+03:00");

export function isTelegramMaintenanceActive(
  control: TelegramMaintenanceControl | null,
  now = Date.now(),
  scheduledEndAt = TELEGRAM_MAINTENANCE_END_AT,
): boolean {
  if (!control || !["auto", "open", "closed"].includes(String(control.mode))) return true;

  const mode = String(control.mode);
  const overrideUntil = typeof control.override_until === "string"
    ? Date.parse(control.override_until)
    : NaN;
  const activeOverride = mode !== "auto" && Number.isFinite(overrideUntil) && overrideUntil > now;
  if (activeOverride) return mode === "closed";

  return now < scheduledEndAt;
}
