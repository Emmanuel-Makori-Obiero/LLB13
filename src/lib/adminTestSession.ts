export type AdminTestPlan = "free" | "student-monthly-demo" | "student-annual-demo";
export type AdminTestSession = {
  active: boolean;
  plan: AdminTestPlan;
  usage: number;
  freeLimit: number;
  lastPaymentMessage: string;
};

const initial: AdminTestSession = { active: false, plan: "free", usage: 0, freeLimit: 3, lastPaymentMessage: "" };
let state: AdminTestSession = { ...initial };
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

export const readAdminTestSession = () => state;
export const subscribeAdminTestSession = (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); };
export const startAdminTestSession = () => { state = { ...state, active: true }; notify(); };
export const resetAdminTestSession = () => { state = { ...initial }; notify(); };
export const recordAdminTestAction = () => { if (state.active && state.plan === "free") { state = { ...state, usage: state.usage + 1 }; notify(); } };
export const activateAdminTestPlan = (plan: Exclude<AdminTestPlan, "free">, mpesaNumber: string) => {
  const normalized = mpesaNumber.replace(/\s+/g, "");
  if (!/^07\d{8}$/.test(normalized) && !/^2547\d{8}$/.test(normalized)) throw new Error("Enter a demo M-Pesa number such as 0712345678.");
  state = { ...state, plan, lastPaymentMessage: "Demo subscription activated. Payment simulation completed. No money was charged." };
  notify();
};
export const continueWithAdminTestFreePlan = () => { state = { ...state, plan: "free", lastPaymentMessage: "Free test access selected. The demo limit is active." }; notify(); };
export const adminTestIsPaywalled = () => state.active && state.plan === "free" && state.usage >= state.freeLimit;
