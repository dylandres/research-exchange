import Link from "next/link";

// Shown for unknown URLs and for matches, labs or companies that don't exist or aren't yours.
export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="max-w-sm text-center">
        <p className="text-sm font-semibold text-brand">404</p>
        <h1 className="mt-2 text-xl font-semibold text-zinc-900">Page not found</h1>
        <p className="mt-2 text-sm text-zinc-500">
          This page doesn&apos;t exist, or it belongs to another account. Try switching accounts from your avatar.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand/90"
        >
          Go to your home screen
        </Link>
      </div>
    </main>
  );
}
