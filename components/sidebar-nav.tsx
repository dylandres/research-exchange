"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  FilePlus2,
  FlaskConical,
  FolderKanban,
  Inbox,
  ListChecks,
  MessagesSquare,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/demo-data";

type NavItem = { label: string; icon: LucideIcon; href: string; badge?: number };

type Badges = { main: number; conversations: number };

// Only built screens are listed. Badges count what needs the user (see getBadgeCounts).
function navItems(role: Role, { main, conversations }: Badges, accountId: string): NavItem[] {
  return role === "company"
    ? [
        { label: "New Challenge", icon: FilePlus2, href: "/challenges/new" },
        { label: "My Challenges", icon: ListChecks, href: "/matches", badge: main },
        { label: "Projects", icon: FolderKanban, href: "/projects" },
        { label: "Company Profile", icon: Building2, href: `/companies/${accountId}` },
      ]
    : [
        { label: "New Matches", icon: Inbox, href: "/challenges", badge: main },
        { label: "Conversations", icon: MessagesSquare, href: "/matches", badge: conversations },
        { label: "Projects", icon: FolderKanban, href: "/projects" },
        { label: "Lab Profile", icon: FlaskConical, href: `/labs/${accountId}` },
      ];
}

export function SidebarNav({ role, badges, accountId }: { role: Role; badges: Badges; accountId: string }) {
  const pathname = usePathname();
  const items = navItems(role, badges, accountId);
  // The most specific matching link is active (so /challenges/new isn't also /challenges).
  const active = items
    .filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav className="-mx-1 flex w-full gap-1 overflow-x-auto max-md:pb-1 md:mx-0 md:flex-col md:overflow-visible">
      {items.map(({ label, icon: Icon, href, badge }) => (
        <Link
          key={label}
          href={href}
          aria-current={href === active ? "page" : undefined}
          className={`flex shrink-0 items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-sm ${
            href === active ? "bg-brand-50 font-medium text-brand" : "text-zinc-700 hover:bg-zinc-100"
          }`}
        >
          <Icon className="size-4 shrink-0" />
          <span className="flex-1">{label}</span>
          {badge ? <span className="rounded-full bg-brand px-1.5 text-xs font-medium text-white">{badge}</span> : null}
        </Link>
      ))}
    </nav>
  );
}
