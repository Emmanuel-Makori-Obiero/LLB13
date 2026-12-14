import { supabase } from "../data/repository";
import {
  getEffectiveMaintenanceMode as getRuleEffectiveMaintenanceMode,
  getTelegramAccessLabel as getRuleTelegramAccessLabel,
  getWebsiteAccessLabel as getRuleWebsiteAccessLabel,
  isTelegramInMaintenance as isRuleTelegramInMaintenance,
  isWebsiteInMaintenance as isRuleWebsiteInMaintenance,
} from "./lawhubMaintenanceRules";

export type GlobalMaintenanceMode = "auto" | "open" | "closed";

export type GlobalMaintenanceControl = {
  id: number;
  mode: GlobalMaintenanceMode;
  override_until: string | null;
  updated_at: string;
};

export const PUBLIC_ACCESS_END_AT = Date.parse("2026-12-15T00:00:00+03:00");
export const GLOBAL_MAINTENANCE_END_AT = Date.parse("2026-12-16T00:00:00+03:00");

export async function readGlobalMaintenanceControl(): Promise<GlobalMaintenanceControl> {
  if (!supabase) throw new Error("LawHub service status is unavailable.");
  const { data, error } = await supabase
    .from("lawhub_maintenance_control")
    .select("id,mode,override_until,updated_at")
    .eq("id", 1)
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message || "Could not read LawHub service status.");
  if (!data) throw new Error("LawHub service status has not been initialized.");
  return data as unknown as GlobalMaintenanceControl;
}

export async function setGlobalMaintenanceMode(
  mode: GlobalMaintenanceMode,
): Promise<GlobalMaintenanceControl> {
  if (!supabase) throw new Error("LawHub service controls are unavailable.");
  const { data, error } = await supabase.rpc("set_lawhub_maintenance_mode", {
    p_mode: mode,
  });
  if (error) throw new Error(error.message || "Could not change LawHub service mode.");
  if (!data || typeof data !== "object") {
    throw new Error("The server did not confirm the service-mode change.");
  }
  return data as unknown as GlobalMaintenanceControl;
}

export function getEffectiveMaintenanceMode(
  control: GlobalMaintenanceControl | null,
  now = Date.now(),
): GlobalMaintenanceMode {
  return getRuleEffectiveMaintenanceMode(control, now);
}

export function isWebsiteInMaintenance(
  control: GlobalMaintenanceControl | null,
  now = Date.now(),
): boolean {
  return isRuleWebsiteInMaintenance(control, now);
}

export function isTelegramInMaintenance(
  control: GlobalMaintenanceControl | null,
  now = Date.now(),
): boolean {
  return isRuleTelegramInMaintenance(control, now);
}

export function getWebsiteAccessLabel(
  control: GlobalMaintenanceControl | null,
  now = Date.now(),
): string {
  return getRuleWebsiteAccessLabel(control, now);
}

export function getTelegramAccessLabel(
  control: GlobalMaintenanceControl | null,
  now = Date.now(),
): string {
  return getRuleTelegramAccessLabel(control, now);
}
