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
        className="self-center rounded-full md:-mt-4 md:self-start bg-brand-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand"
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
    // Below md (phones) the sidebar is a top bar: logo and side on one row, the nav scrolling under them.
    <aside className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-zinc-200 bg-white px-4 py-3 md:sticky md:top-0 md:h-screen md:w-64 md:flex-col md:flex-nowrap md:items-stretch md:gap-8 md:border-r md:border-b-0 md:py-6">
      <Link href="/" className="text-lg font-bold leading-tight text-zinc-900 md:px-3">
        Research <br className="max-md:hidden" />
        <span className="text-logo">Exchange</span>
      </Link>

      <Suspense>
        <RoleSidebarContent />
      </Suspense>
    </aside>
  );
}
