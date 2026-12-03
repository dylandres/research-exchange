import { Suspense } from "react";
import Link from "next/link";
import { getBadgeCounts } from "@/lib/data";
import { getCompanyId, getIdentity, getLabId, getRole } from "@/lib/role";
import { AutoRefresh } from "@/components/auto-refresh";
import { SidebarNav } from "@/components/sidebar-nav";

// The side label, nav and live refresh. The role comes from a cookie and the badge from the database, so this part renders per request.
async function RoleSidebarContent() {
  const role = await getRole();

  return (
    <>
      {/* data-side switches the accent color for the whole page (app/globals.css). */}
      <p
        data-side={role}
        className="-mt-4 self-start rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand"
      >
        {role === "company" ? "Company" : "Researcher"}
      </p>
      <SidebarNav
        role={role}
        badges={await getBadgeCounts(role)}
        accountId={role === "company" ? await getCompanyId() : await getLabId()}
      />
      <AutoRefresh identity={await getIdentity()} />
    </>
  );
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col gap-8 border-r border-zinc-200 bg-white px-4 py-6">
      <Link href="/" className="px-3 text-lg font-bold leading-tight text-zinc-900">
        Research
        <br />
        <span className="text-logo">Exchange</span>
      </Link>

      <Suspense>
        <RoleSidebarContent />
      </Suspense>
    </aside>
  );
}
