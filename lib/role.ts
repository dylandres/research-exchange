import { cookies } from "next/headers";
import type { Role } from "@/lib/demo-data";

// The demo signs in by cookie: which side (role), and which company and which lab you are
// on each side. Only the setRole and setAccount server actions set them.
export const ROLE_COOKIE = "rx-role";
export const COMPANY_COOKIE = "rx-company";
export const LAB_COOKIE = "rx-lab";
// Set while presenting: writes are tagged so "Reset demo" can undo them (lib/demo-mode.ts).
export const DEMO_COOKIE = "rx-demo";

// Who you are until you pick someone else: Meridian Health and Dr. Morgan's lab.
export const DEFAULT_COMPANY_ID = "meridian";
export const DEFAULT_LAB_ID = "ct-applied-ai";

export const roleHome: Record<Role, string> = {
  company: "/challenges/new",
  researcher: "/challenges",
};

const validId = (value: string | undefined) => (value && /^[a-z0-9-]{1,64}$/.test(value) ? value : undefined);

export async function getRole(): Promise<Role> {
  const value = (await cookies()).get(ROLE_COOKIE)?.value;
  return value === "researcher" ? "researcher" : "company";
}

export async function getCompanyId() {
  return validId((await cookies()).get(COMPANY_COOKIE)?.value) ?? DEFAULT_COMPANY_ID;
}

export async function getLabId() {
  return validId((await cookies()).get(LAB_COOKIE)?.value) ?? DEFAULT_LAB_ID;
}

// "company:meridian" or "researcher:ct-applied-ai": who the page is shown as. Tabs compare
// it with the cookies to notice a switch made in another tab (components/auto-refresh.tsx).
export async function getIdentity() {
  const role = await getRole();
  return `${role}:${role === "company" ? await getCompanyId() : await getLabId()}`;
}

export async function isDemo() {
  return (await cookies()).get(DEMO_COOKIE)?.value === "1";
}
