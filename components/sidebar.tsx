import { Suspense } from "react";
import Link from "next/link";
import { FlaskConical, GraduationCap } from "lucide-react";
import { getBadgeCount } from "@/lib/data";
import { getIdentity, getLabId, getRole } from "@/lib/role";
import { AutoRefresh } from "@/components/auto-refresh";
import { SidebarNav } from "@/components/sidebar-nav";

const promo = {
  company: {
    icon: GraduationCap,
    title: "Access world-class research talent",
    body: "Turn real-world problems into research collaborations with top universities.",
  },
  researcher: {
    icon: FlaskConical,
    title: "Fund your lab's research",
    body: "Work on real-world problems with industry partners and bring in sponsored funding.",
  },
};

// The role comes from a cookie and the badge from the database, so this part renders per request.
async function RoleSidebarContent() {
  const role = await getRole();
  const { icon: PromoIcon, title, body } = promo[role];

  return (
    <>
      <SidebarNav role={role} badge={await getBadgeCount(role)} labId={await getLabId()} />
      <AutoRefresh identity={await getIdentity()} />

      <div className="mt-auto rounded-xl bg-brand-50 p-4">
        <PromoIcon className="mb-2 size-5 text-brand" />
        <p className="text-sm font-semibold text-zinc-900">{title}</p>
        <p className="mt-1 text-xs text-zinc-600">{body}</p>
      </div>
    </>
  );
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col gap-8 border-r border-zinc-200 bg-white px-4 py-6">
      <Link href="/" className="px-3 text-lg font-bold leading-tight text-zinc-900">
        Research
        <br />
        <span className="text-brand">Exchange</span>
      </Link>

      <Suspense>
        <RoleSidebarContent />
      </Suspense>
    </aside>
  );
}
