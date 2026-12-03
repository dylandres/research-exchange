"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Link from "next/link";

// Shown when a page fails to load, for example if the database is briefly unreachable.
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div role="alert" className="max-w-sm text-center">
        <h1 className="text-xl font-semibold text-zinc-900">Something went wrong</h1>
        <p className="mt-2 text-sm text-zinc-500">This page didn&apos;t load. Nothing you saved was lost.</p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            onClick={() => retry()}
            className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand/90"
          >
            Try again
          </button>
          <Link href="/" className="rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100">
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
