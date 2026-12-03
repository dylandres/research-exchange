"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Presentation } from "lucide-react";
import { setAccount, setDemoMode } from "@/app/actions";

export type Account = { id: string; name: string; subtitle: string; initials: string };

// The avatar in the header. Clicking it lists the other demo accounts on the same side
// (companies, or labs) and signs in as the one you pick.
export function AccountMenu({
  current,
  accounts,
  side,
  demo,
}: {
  current: Account;
  accounts: Account[];
  side: string;
  demo: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Signed in as ${current.name}. Switch account`}
        onClick={() => setOpen(!open)}
        className="flex items-center gap-3 rounded-lg px-2 py-1 text-left hover:bg-zinc-100"
      >
        <Avatar initials={current.initials} />
        <span className="whitespace-nowrap text-sm leading-tight max-sm:sr-only">
          <span className="block font-medium text-zinc-900">{current.name}</span>
          <span className="block text-xs text-zinc-500">{current.subtitle}</span>
        </span>
        <ChevronDown className="size-4 text-zinc-400" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={`Sign in as another ${side}`}
          className="absolute right-0 z-40 mt-2 max-h-[75vh] w-72 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-2 shadow-lg"
        >
          <p className="px-2 pb-2 pt-1 text-xs font-medium uppercase tracking-wide text-zinc-400">
            Sign in as another {side}
          </p>
          <form action={setAccount} onSubmit={() => setOpen(false)} className="flex flex-col gap-0.5">
            {accounts.map((a) => {
              const on = a.id === current.id;
              return (
                <button
                  key={a.id}
                  type="submit"
                  name="account"
                  value={a.id}
                  role="menuitemradio"
                  aria-checked={on}
                  className={`flex items-center gap-3 rounded-lg px-2 py-2 text-left text-sm ${
                    on ? "bg-brand-50" : "hover:bg-zinc-50"
                  }`}
                >
                  <Avatar initials={a.initials} small />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block font-medium text-zinc-900">{a.name}</span>
                    <span className="block truncate text-xs text-zinc-500">{a.subtitle}</span>
                  </span>
                  {on && <Check className="size-4 text-brand" />}
                </button>
              );
            })}
          </form>
          {!demo && (
            <form action={setDemoMode} onSubmit={() => setOpen(false)} className="mt-2 border-t border-zinc-100 pt-2">
              <input type="hidden" name="demo" value="on" />
              <button
                type="submit"
                role="menuitem"
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-50"
              >
                <Presentation className="size-4 text-zinc-500" />
                <span className="leading-tight">
                  <span className="block font-medium text-zinc-900">Start demo mode</span>
                  <span className="block text-xs text-zinc-500">Presenting? Everything can be reset after.</span>
                </span>
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

function Avatar({ initials, small }: { initials: string; small?: boolean }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-brand font-semibold text-white ${
        small ? "size-8 text-xs" : "size-9 text-sm"
      }`}
    >
      {initials}
    </span>
  );
}
