"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";

// How often a visible page re-reads its data, so each side sees the other's changes
// (messages, a lab saying yes, new matches, badges) without reloading.
const POLL_MS = 3000;

// Who this browser is signed in as now, built the same way as getIdentity() in lib/role.ts.
const cookie = (name: string) => document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))?.[1];
const cookieIdentity = () => {
  const role = cookie("rx-role") === "researcher" ? "researcher" : "company";
  const id = role === "company" ? (cookie("rx-company") ?? "meridian") : (cookie("rx-lab") ?? "ct-applied-ai");
  return `${role}:${id}`;
};

// Re-reads the current page every few seconds while the tab is visible. router.refresh()
// keeps client state, so anything being typed survives. Tabs in one browser share the demo
// cookies: if another tab switched role or account, stop and ask for a reload instead of
// quietly turning this tab into someone else.
export function AutoRefresh({ identity }: { identity: string }) {
  const router = useRouter();
  const [roleChanged, setRoleChanged] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      if (cookieIdentity() !== identity) {
        setRoleChanged(true);
        clearInterval(id);
        return;
      }
      if (document.visibilityState === "visible") router.refresh();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [router, identity]);

  return roleChanged ? <RoleChangedNotice /> : null;
}

export function RoleChangedNotice() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-6">
      <div role="alert" className="flex max-w-md gap-3 rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-lg">
        <AlertTriangle className="size-5 shrink-0" />
        <div>
          <p className="font-semibold">You switched roles or accounts in another tab.</p>
          <p className="mt-1">
            Tabs in the same browser share who you&apos;re signed in as, so this tab stopped to avoid
            acting as the wrong person. Reload to continue as the current one. To show both sides at once, use a
            normal window for one role and an incognito window for the other.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-3 rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-medium hover:bg-amber-100"
          >
            Reload
          </button>
        </div>
      </div>
    </div>
  );
}
